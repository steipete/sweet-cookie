/** Internal selection: URL origins or an explicitly requested stored-domain subtree. */
export type CookieSelection = string[] | {
    domain: string;
};
export declare function normalizeSubtreeDomain(input: string): string;
export declare function selectionHosts(selection: CookieSelection): string[];
export type CookieDomainMatcher = (domain: string, hostOnly: boolean) => boolean;
export declare function cookieDomainMatcher(selection: CookieSelection): CookieDomainMatcher;
//# sourceMappingURL=cookieSelection.d.ts.map