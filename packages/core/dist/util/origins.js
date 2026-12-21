export function normalizeOrigins(url, extraOrigins) {
    const origins = new Set();
    for (const input of [url, ...(extraOrigins ?? []).map((raw) => raw.trim())]) {
        try {
            const { origin } = new URL(input);
            if (origin !== "null") {
                origins.add(origin.endsWith("/") ? origin : `${origin}/`);
            }
        }
        catch {
            // An invalid entry should not discard the other origins.
            continue;
        }
    }
    return [...origins];
}
//# sourceMappingURL=origins.js.map