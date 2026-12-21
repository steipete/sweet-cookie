export function normalizeExpiration(expires?: number | bigint): number | undefined {
	if (!expires || expires <= 0) {
		return undefined;
	}
	if (typeof expires === "bigint") {
		if (expires > 10_000_000_000_000n) {
			return Number(expires / 1_000_000n - 11_644_473_600n);
		}
		if (expires > 10_000_000_000n) {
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
