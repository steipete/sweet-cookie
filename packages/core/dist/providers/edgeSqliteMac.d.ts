import type { SafeStoragePasswordResolver } from "../types.js";
import type { CookieSelection } from "../util/cookieSelection.js";
import type { GetCookiesResult } from "../types.js";
import { type ChromiumProfileSelector } from "./chromium/paths.js";
export declare function getCookiesFromEdgeSqliteMac(options: {
    profile?: ChromiumProfileSelector;
    safeStoragePassword?: SafeStoragePasswordResolver;
    includeExpired?: boolean;
    debug?: boolean;
    timeoutMs?: number;
}, origins: CookieSelection, allowlistNames: Set<string> | null): Promise<GetCookiesResult>;
//# sourceMappingURL=edgeSqliteMac.d.ts.map