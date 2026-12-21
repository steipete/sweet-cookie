export function normalizeExpiration(expires) {
    if (!expires || expires <= 0) {
        return undefined;
    }
    if (typeof expires === "bigint") {
        if (expires > 10000000000000n) {
            return Number(expires / 1000000n - 11644473600n);
        }
        if (expires > 10000000000n) {
            return Number(expires / 1000n);
        }
        return Number(expires);
    }
    // Chromium microseconds since 1601, Unix milliseconds, or Unix seconds.
    if (expires > 10_000_000_000_000) {
        return Math.round(expires / 1_000_000 - 11_644_473_600);
    }
    return Math.round(expires > 10_000_000_000 ? expires / 1000 : expires);
}
//# sourceMappingURL=expire.js.map