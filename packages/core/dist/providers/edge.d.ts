import type { SafeStoragePasswordResolver } from "../types.js";
import type { CookieSelection } from "../util/cookieSelection.js";
import type { GetCookiesResult } from "../types.js";
import type { ChromiumProfileSelector } from "./chromium/paths.js";
export declare function getCookiesFromEdge(options: {
    profile?: ChromiumProfileSelector;
    safeStoragePassword?: SafeStoragePasswordResolver;
    timeoutMs?: number;
    includeExpired?: boolean;
    debug?: boolean;
}, origins: CookieSelection, allowlistNames: Set<string> | null): Promise<GetCookiesResult>;
//# sourceMappingURL=edge.d.ts.map