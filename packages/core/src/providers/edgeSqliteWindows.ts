import path from "node:path";
import type { CookieSelection } from "../util/cookieSelection.js";

import type { Cookie, GetCookiesResult } from "../types.js";
import { decryptChromiumAes256GcmCookieValue } from "./chromeSqlite/crypto.js";
import { getCookiesFromChromeSqliteDb } from "./chromeSqlite/shared.js";
import type { ChromiumProfileSelector } from "./chromium/paths.js";
import { getWindowsChromiumMasterKey } from "./chromium/windowsMasterKey.js";
import { resolveChromiumPathsWindowsAll } from "./chromium/windowsPaths.js";

export async function getCookiesFromEdgeSqliteWindows(
	options: {
		profile?: ChromiumProfileSelector;
		includeExpired?: boolean;
		debug?: boolean;
		timeoutMs?: number;
	},
	origins: CookieSelection,
	allowlistNames: Set<string> | null,
): Promise<GetCookiesResult> {
	const resolveArgs: Parameters<typeof resolveChromiumPathsWindowsAll>[0] = {
		localAppDataVendorPath: path.join("Microsoft", "Edge", "User Data"),
	};
	if (options.profile !== undefined) {
		resolveArgs.profile = options.profile;
	}
	const dbs = resolveChromiumPathsWindowsAll(resolveArgs);
	if (!dbs.length) {
		return { cookies: [], warnings: ["Edge cookies database not found."] };
	}

	const warnings: string[] = [];
	const cookies: Cookie[] = [];
	for (const db of dbs) {
		// On Windows, Edge stores an AES key in `Local State` encrypted with DPAPI (CurrentUser).
		// That master key decrypts classic AES-256-GCM values (`v10`/`v11`); App-Bound `v20`
		// cookies may fail and are reported by the shared collector.
		const masterKey = await getWindowsChromiumMasterKey(db.userDataDir, "Edge", options.timeoutMs);
		if (!masterKey.ok) {
			warnings.push(masterKey.error);
			continue;
		}

		const decrypt = (
			encryptedValue: Uint8Array,
			opts: { stripHashPrefix: boolean; hostKey: string },
		): string | null => {
			return decryptChromiumAes256GcmCookieValue(encryptedValue, masterKey.value, {
				...opts,
			});
		};

		const dbOptions: {
			dbPath: string;
			profile?: string;
			storeId?: string;
			includeExpired?: boolean;
			debug?: boolean;
			browser: "edge";
		} = {
			dbPath: db.dbPath,
			browser: "edge",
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
