import type { GetCookiesResult } from "../types.js";
import { type CookieSelection } from "../util/cookieSelection.js";
export declare function getCookiesFromSafari(options: {
    includeExpired?: boolean;
    file?: string;
}, origins: CookieSelection, allowlistNames: Set<string> | null): Promise<GetCookiesResult>;
//# sourceMappingURL=safariBinaryCookies.d.ts.map