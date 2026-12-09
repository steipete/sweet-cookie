import type { SafeStoragePasswordResolver } from "../types.js";
import type { CookieSelection } from "../util/cookieSelection.js";
import type { GetCookiesResult } from "../types.js";
import type { ChromiumBrowserId } from "./chromeSqliteMac.js";
import type { ChromiumProfileSelector } from "./chromium/paths.js";
export declare function getCookiesFromChrome(options: {
    profile?: ChromiumProfileSelector;
    safeStoragePassword?: SafeStoragePasswordResolver;
    timeoutMs?: number;
    includeExpired?: boolean;
    debug?: boolean;
    chromiumBrowser?: ChromiumBrowserId;
}, origins: CookieSelection, allowlistNames: Set<string> | null): Promise<GetCookiesResult>;
//# sourceMappingURL=chrome.d.ts.map