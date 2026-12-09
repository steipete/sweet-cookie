import { domainToASCII } from "node:url";
import { hostMatchesCookieDomain } from "./hostMatch.js";

/** Internal selection: URL origins or an explicitly requested stored-domain subtree. */
export type CookieSelection = string[] | { domain: string };

export function normalizeSubtreeDomain(input: string): string {
	if (!/^[\p{L}\p{N}\p{M}.\u3002\uff0e\uff61-]+$/u.test(input.trim())) {
		throw new TypeError("domain must be a hostname, without a URL, port or wildcard");
	}
	const domain = domainToASCII(input.trim().replace(/^\./, "").replace(/\.$/, "")).toLowerCase();
	if (
		!domain ||
		domain.length > 253 ||
		!domain
			.split(".")
			.every(
				(label) =>
					label.length > 0 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
			)
	) {
		throw new TypeError("domain must be a hostname, without a URL, port or wildcard");
	}
	return domain;
}

export function selectionHosts(selection: CookieSelection): string[] {
	return Array.isArray(selection)
		? selection.map((origin) => new URL(origin).hostname)
		: [selection.domain];
}

export type CookieDomainMatcher = (domain: string, hostOnly: boolean) => boolean;

export function cookieDomainMatcher(selection: CookieSelection): CookieDomainMatcher {
	if (Array.isArray(selection)) {
		const hosts = selectionHosts(selection);
		return (domain, hostOnly) =>
			hosts.some((host) => hostMatchesCookieDomain(host, domain, hostOnly));
	}
	return (domain) => {
		const storedDomain = domain.replace(/^\./, "").toLowerCase();
		return storedDomain === selection.domain || storedDomain.endsWith(`.${selection.domain}`);
	};
}
