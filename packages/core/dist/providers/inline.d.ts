import type { GetCookiesResult } from "../types.js";
import { type CookieSelection } from "../util/cookieSelection.js";
type InlineSource = {
    source: string;
    payload: string;
};
type InlineCookiesResult = GetCookiesResult & {
    excludedUnsupportedIsolation: boolean;
};
export declare function getCookiesFromInline(inline: InlineSource, origins: CookieSelection, allowlistNames: Set<string> | null): Promise<InlineCookiesResult>;
export {};
//# sourceMappingURL=inline.d.ts.map