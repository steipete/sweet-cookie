/** Memoize only this invocation's default lookup, including an undefined result. */
export async function resolveSafeStoragePassword(target, resolver, lookup) {
    let pending;
    const lookupOnce = () => (pending ??= Promise.resolve().then(lookup));
    let value;
    try {
        value = await resolver(Object.freeze({ ...target }), lookupOnce);
        if (value !== undefined && typeof value !== "string") {
            throw new TypeError();
        }
    }
    catch {
        // Callback errors can contain a password; never surface their message or cause.
        throw new Error(`Safe Storage password resolver failed for ${target.browser} (${target.platform}).`);
    }
    return value === undefined ? await lookupOnce() : value;
}
//# sourceMappingURL=safeStorage.js.map