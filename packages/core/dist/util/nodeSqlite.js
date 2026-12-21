let cached;
export function supportsReadBigInts() {
    const [majorRaw, minorRaw] = process.versions.node.split(".");
    const major = Number.parseInt(majorRaw ?? "", 10);
    const minor = Number.parseInt(minorRaw ?? "", 10);
    // Earlier releases silently ignore the DatabaseSync constructor option.
    return (major === 22 && minor >= 18) || (major === 24 && minor >= 4) || major > 24;
}
function isSqliteWarning(warning, options) {
    const message = typeof warning === "string" ? warning : warning.message;
    if (typeof message !== "string" || !message.includes("SQLite is an experimental feature")) {
        return false;
    }
    return (options === "ExperimentalWarning" ||
        (typeof options === "object" &&
            options !== null &&
            "type" in options &&
            options.type === "ExperimentalWarning") ||
        (warning instanceof Error && warning.name === "ExperimentalWarning"));
}
export function importNodeSqlite() {
    // Share the in-flight import so concurrent callers never stack warning filters.
    cached ??= loadSqlite().catch((error) => {
        cached = undefined;
        throw error;
    });
    return cached;
}
async function loadSqlite() {
    const original = Reflect.get(process, "emitWarning");
    const filter = (warning, ...args) => {
        if (!isSqliteWarning(warning, args[0])) {
            Reflect.apply(original, process, [warning, ...args]);
        }
    };
    process.emitWarning = filter;
    try {
        return await import("node:sqlite");
    }
    finally {
        if (process.emitWarning === filter) {
            process.emitWarning = original;
        }
    }
}
//# sourceMappingURL=nodeSqlite.js.map