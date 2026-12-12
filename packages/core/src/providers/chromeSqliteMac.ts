import type { SafeStoragePasswordResolver } from "../types.js";
import type { CookieSelection } from "../util/cookieSelection.js";
import { homedir } from "node:os";
import path from "node:path";

import type { Cookie, GetCookiesResult } from "../types.js";
import {
	decryptChromiumAes128CbcCookieValue,
	deriveAes128CbcKeyFromPassword,
	getChromiumEncryptedValuePrefix,
} from "./chromeSqlite/crypto.js";
import { getCookiesFromChromeSqliteDb } from "./chromeSqlite/shared.js";
import { readKeychainGenericPasswordFirst } from "./chromium/macosKeychain.js";
import {
	resolveCookiesDbsFromProfileOrRoots,
	type ChromiumProfileSelector,
	type ResolvedCookiesDb,
} from "./chromium/paths.js";

const DEFAULT_CHROMIUM_KEYCHAIN = {
	account: "Chrome",
	services: ["Chrome Safe Storage"],
	label: "Chrome Safe Storage",
};

const CHROMIUM_BROWSER_TARGETS = [
	{
		id: "chrome" as const,
		root: "Google/Chrome",
		keychain: DEFAULT_CHROMIUM_KEYCHAIN,
	},
	{
		id: "brave" as const,
		root: "BraveSoftware/Brave-Browser",
		keychain: {
			account: "Brave",
			services: ["Brave Safe Storage"],
			label: "Brave Safe Storage",
		},
	},
	{
		id: "arc" as const,
		root: "Arc/User Data",
		keychain: {
			account: "Arc",
			services: ["Arc Safe Storage"],
			label: "Arc Safe Storage",
		},
	},
	{
		id: "chromium" as const,
		root: "Chromium",
		keychain: {
			account: "Chromium",
			services: ["Chromium Safe Storage"],
			label: "Chromium Safe Storage",
		},
	},
	{
		id: "dia" as const,
		root: "Dia/User Data",
		keychain: {
			account: "Dia",
			services: ["Dia Safe Storage"],
			label: "Dia Safe Storage",
		},
	},
];

export type ChromiumBrowserId = "chrome" | "brave" | "arc" | "chromium" | "dia";

export async function getCookiesFromChromeSqliteMac(
	options: {
		profile?: ChromiumProfileSelector;
		safeStoragePassword?: SafeStoragePasswordResolver;
		includeExpired?: boolean;
		debug?: boolean;
		timeoutMs?: number;
		chromiumBrowser?: ChromiumBrowserId;
	},
	origins: CookieSelection,
	allowlistNames: Set<string> | null,
): Promise<GetCookiesResult> {
	const pathWarnings = new Set<string>();
	const dbs = resolveChromeCookiesDbs(options.profile, options.chromiumBrowser, pathWarnings);
	if (!dbs.length) {
		return {
			cookies: [],
			warnings: pathWarnings.size
				? Array.from(pathWarnings)
				: ["Chrome cookies database not found."],
		};
	}

	const warnings = Array.from(pathWarnings);
	const cookies: Cookie[] = [];
	for (const db of dbs) {
		// On macOS, Chromium stores its "Safe Storage" secret in Keychain.
		// `security find-generic-password` is stable and avoids any native Node keychain modules.
		const keychain = resolveKeychainForDb(db.dbPath, options.chromiumBrowser);
		const passwordResult = await readKeychainGenericPasswordFirst({
			browser: keychain.account.toLowerCase() as ChromiumBrowserId,
			resolver: options.safeStoragePassword,
			account: keychain.account,
			services: keychain.services,
			timeoutMs: options.timeoutMs ?? 3_000,
			label: keychain.label,
		});
		if (!passwordResult.ok) {
			warnings.push(passwordResult.error);
			continue;
		}

		const chromePassword = passwordResult.password.trim();
		if (!chromePassword) {
			warnings.push(`macOS Keychain returned an empty ${keychain.label} password.`);
			continue;
		}

		// Chromium on macOS derives the v10 AES-128-CBC key with salt "saltysalt"
		// and the v11 key (non-default user data directories since Chrome 158) with salt "pepper".
		const v10Key = deriveAes128CbcKeyFromPassword(chromePassword, { iterations: 1003 });
		const v11Key = deriveAes128CbcKeyFromPassword(chromePassword, {
			iterations: 1003,
			salt: "pepper",
		});
		const decrypt = (
			encryptedValue: Uint8Array,
			opts: { stripHashPrefix: boolean; hostKey: string },
		): string | null => {
			const keys = getChromiumEncryptedValuePrefix(encryptedValue) === "v11" ? [v11Key] : [v10Key];
			return decryptChromiumAes128CbcCookieValue(encryptedValue, keys, {
				...opts,
				treatUnknownPrefixAsPlaintext: true,
			});
		};

		const dbOptions: {
			dbPath: string;
			profile?: string;
			storeId?: string;
			includeExpired?: boolean;
			debug?: boolean;
		} = {
			dbPath: db.dbPath,
		};
		if (db.profile !== undefined) {
			dbOptions.profile = db.profile;
		}
		if (db.storeId !== undefined) {
			dbOptions.storeId = db.storeId;
		}
		if (options.includeExpired !== undefined) {
			dbOptions.includeExpired = options.includeExpired;
		}
		if (options.debug !== undefined) {
			dbOptions.debug = options.debug;
		}

		const result = await getCookiesFromChromeSqliteDb(dbOptions, origins, allowlistNames, decrypt);
		warnings.push(...result.warnings);
		cookies.push(...result.cookies);
	}
	return { cookies, warnings };
}

export function resolveKeychainForDb(
	dbPath: string,
	chromiumBrowser?: ChromiumBrowserId,
): {
	account: string;
	services: string[];
	label: string;
} {
	if (chromiumBrowser !== undefined) {
		const selected = CHROMIUM_BROWSER_TARGETS.find((target) => target.id === chromiumBrowser);
		if (selected !== undefined) {
			return selected.keychain;
		}
	}
	const lower = dbPath.toLowerCase();
	for (const target of CHROMIUM_BROWSER_TARGETS) {
		if (lower.includes(target.root.toLowerCase())) {
			return target.keychain;
		}
	}
	return DEFAULT_CHROMIUM_KEYCHAIN;
}

function resolveChromeCookiesDbs(
	profile?: ChromiumProfileSelector,
	chromiumBrowser?: ChromiumBrowserId,
	warnings?: Set<string>,
): ResolvedCookiesDb[] {
	const home = homedir();
	const selectedTargets = chromiumBrowser
		? CHROMIUM_BROWSER_TARGETS.filter((target) => target.id === chromiumBrowser)
		: CHROMIUM_BROWSER_TARGETS.filter((target) => target.id === "chrome" || target.id === "brave");
	/* c8 ignore next */
	const roots =
		process.platform === "darwin"
			? selectedTargets.map((target) =>
					path.join(home, "Library", "Application Support", ...target.root.split("/")),
				)
			: [];
	const args: Parameters<typeof resolveCookiesDbsFromProfileOrRoots>[0] = { roots };
	args.onWarning = (warning) => warnings?.add(warning);
	if (profile !== undefined) {
		args.profile = profile;
	}
	return resolveCookiesDbsFromProfileOrRoots(args).map((db) => {
		const target = selectedTargets.find((candidate) =>
			db.dbPath.toLowerCase().includes(candidate.root.toLowerCase()),
		);
		return target ? { ...db, storeId: target.id } : db;
	});
}
