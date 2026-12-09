import { ALL_PROFILES, type GetCookiesResult } from "../types.js";
import { type CookieSelection } from "../util/cookieSelection.js";
export declare function getCookiesFromFirefox(options: {
    profile?: string | typeof ALL_PROFILES;
    includeExpired?: boolean;
}, origins: CookieSelection, allowlistNames: Set<string> | null): Promise<GetCookiesResult>;
//# sourceMappingURL=firefoxSqlite.d.ts.map