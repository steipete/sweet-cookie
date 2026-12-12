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

export async function getCookiesFromEdgeSqliteMac(
	options: {
		profile?: ChromiumProfileSelector;
		safeStoragePassword?: SafeStoragePasswordResolver;
		includeExpired?: boolean;
		debug?: boolean;
		timeoutMs?: number;
	},
	origins: CookieSelection,
	allowlistNames: Set<string> | null,
): Promise<GetCookiesResult> {
	const dbs = resolveEdgeCookiesDbs(options.profile);
	if (!dbs.length) {
		return { cookies: [], warnings: ["Edge cookies database not found."] };
	}

	const warnings: string[] = [];

	// On macOS, Edge stores its "Safe Storage" secret in Keychain (same scheme as Chrome).
	// `security find-generic-password` is stable and avoids any native Node keychain modules.
	const passwordResult = await readKeychainGenericPasswordFirst({
		browser: "edge",
		resolver: options.safeStoragePassword,
		account: "Microsoft Edge",
		services: ["Microsoft Edge Safe Storage", "Microsoft Edge"],
		timeoutMs: options.timeoutMs ?? 3_000,
		label: "Microsoft Edge Safe Storage",
	});
	if (!passwordResult.ok) {
		warnings.push(passwordResult.error);
		return { cookies: [], warnings };
	}

	const edgePassword = passwordResult.password.trim();
	if (!edgePassword) {
		warnings.push("macOS Keychain returned an empty Microsoft Edge Safe Storage password.");
		return { cookies: [], warnings };
	}

	// Chromium on macOS derives the v10 AES-128-CBC key with salt "saltysalt"
	// and the v11 key (non-default user data directories since Chrome 158) with salt "pepper".
	const v10Key = deriveAes128CbcKeyFromPassword(edgePassword, { iterations: 1003 });
	const v11Key = deriveAes128CbcKeyFromPassword(edgePassword, {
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

	const cookies: Cookie[] = [];
	for (const db of dbs) {
		const dbOptions: {
			dbPath: string;
			profile?: string;
			storeId?: string;
			includeExpired?: boolean;
			debug?: boolean;
			browser: "edge";
		} = { dbPath: db.dbPath, browser: "edge" };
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

function resolveEdgeCookiesDbs(profile?: ChromiumProfileSelector): ResolvedCookiesDb[] {
	const home = homedir();
	/* c8 ignore next */
	const roots =
		process.platform === "darwin"
			? [path.join(home, "Library", "Application Support", "Microsoft Edge")]
			: [];
	const args: Parameters<typeof resolveCookiesDbsFromProfileOrRoots>[0] = { roots };
	if (profile !== undefined) {
		args.profile = profile;
	}
	return resolveCookiesDbsFromProfileOrRoots(args);
}
