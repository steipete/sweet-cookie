import type { SafeStoragePasswordResolver, SafeStorageTarget } from "../../types.js";
/** Memoize only this invocation's default lookup, including an undefined result. */
export declare function resolveSafeStoragePassword(target: SafeStorageTarget, resolver: SafeStoragePasswordResolver, lookup: () => Promise<string | undefined>): Promise<string | undefined>;
//# sourceMappingURL=safeStorage.d.ts.map