import type { BrowserName, GetCookiesResult } from "../../types.js";
import { type CookieSelection } from "../../util/cookieSelection.js";
export declare function getCookiesFromChromeSqliteDb(options: {
    dbPath: string;
    profile?: string;
    storeId?: string;
    includeExpired?: boolean;
    debug?: boolean;
    browser?: BrowserName;
}, origins: CookieSelection, allowlistNames: Set<string> | null, decrypt: (encryptedValue: Uint8Array, options: {
    stripHashPrefix: boolean;
    hostKey: string;
}) => string | null): Promise<GetCookiesResult>;
//# sourceMappingURL=shared.d.ts.map