import { describe, expect, it } from "vitest";
import { getCookies, getCookiesForDomain, type GetCookiesForDomainOptions } from "../src/index.js";

const cookies = [
	{ name: "root-host", value: "synthetic", domain: "app.example.com", hostOnly: true },
	{ name: "root-domain", value: "synthetic", domain: ".app.example.com", hostOnly: false },
	{
		name: "child-host",
		value: "synthetic",
		domain: "auth.app.example.com",
		hostOnly: true,
		path: "/login",
	},
	{ name: "child-domain", value: "synthetic", domain: ".auth.app.example.com", hostOnly: false },
	{ name: "parent", value: "synthetic", domain: ".example.com", hostOnly: false },
	{ name: "sibling", value: "synthetic", domain: "other.example.com" },
	{ name: "suffix", value: "synthetic", domain: "notapp.example.com" },
	{ name: "no-scope", value: "synthetic" },
	{ name: "url-child", value: "synthetic", url: "https://assets.app.example.com", hostOnly: true },
	{
		name: "partitioned",
		value: "synthetic",
		domain: "app.example.com",
		partitionKey: "https://example.org",
	},
];

describe("explicit domain-subtree export", () => {
	it("preserves original scopes and excludes parents, siblings and unscoped cookies", async () => {
		const result = await getCookiesForDomain({
			domain: ".APP.example.com.",
			inlineCookiesJson: JSON.stringify(cookies),
		});
		expect(result.cookies).toEqual([cookies[0], cookies[1], cookies[2], cookies[3], cookies[8]]);
		expect(result.warnings.join(" ")).toContain("isolation context");
	});
	it("keeps URL selection unchanged", async () => {
		const result = await getCookies({
			url: "https://app.example.com",
			inlineCookiesJson: JSON.stringify(cookies),
		});
		expect(result.cookies.map((cookie) => cookie.name)).toEqual([
			"root-host",
			"root-domain",
			"parent",
			"no-scope",
		]);
	});
	it("keeps name filtering", async () => {
		const result = await getCookiesForDomain({
			domain: "app.example.com",
			names: ["child-host"],
			inlineCookiesJson: JSON.stringify(cookies),
		});
		expect(result.cookies).toEqual([cookies[2]]);
	});
	it.each([
		"",
		"https://example.com",
		"example.com:443",
		"*.example.com",
		"a..example.com",
		"x/example.com",
		"bad_host",
		"a".repeat(64) + ".com",
	])("rejects an invalid selector %s before reading a browser", async (domain) => {
		await expect(getCookiesForDomain({ domain })).rejects.toThrow("hostname");
	});
	it.each([
		{ url: "https://example.com" },
		{ origins: ["https://example.com"] },
		{ origins: undefined },
	])("rejects URL/origins composition %j", async (extra) => {
		await expect(
			getCookiesForDomain({
				domain: "example.com",
				...extra,
			} as unknown as GetCookiesForDomainOptions),
		).rejects.toThrow("cannot be combined");
	});
	it("normalizes Unicode domain names", async () => {
		const result = await getCookiesForDomain({
			domain: "bücher.example",
			inlineCookiesJson: JSON.stringify([
				{ name: "idn", value: "synthetic", domain: "xn--bcher-kva.example" },
			]),
		});
		expect(result.cookies.map((cookie) => cookie.name)).toEqual(["idn"]);
	});
});
