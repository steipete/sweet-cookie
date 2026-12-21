type NodeSqliteModule = typeof import("node:sqlite");

let cached: Promise<NodeSqliteModule> | undefined;

export function supportsReadBigInts(): boolean {
	const [majorRaw, minorRaw] = process.versions.node.split(".");
	const major = Number.parseInt(majorRaw ?? "", 10);
	const minor = Number.parseInt(minorRaw ?? "", 10);
	// Earlier releases silently ignore the DatabaseSync constructor option.
	return (major === 22 && minor >= 18) || (major === 24 && minor >= 4) || major > 24;
}

function isSqliteWarning(warning: string | Error, options: unknown): boolean {
	const message = typeof warning === "string" ? warning : warning.message;
	if (typeof message !== "string" || !message.includes("SQLite is an experimental feature")) {
		return false;
	}
	return (
		options === "ExperimentalWarning" ||
		(typeof options === "object" &&
			options !== null &&
			"type" in options &&
			options.type === "ExperimentalWarning") ||
		(warning instanceof Error && warning.name === "ExperimentalWarning")
	);
}

export function importNodeSqlite(): Promise<NodeSqliteModule> {
	// Share the in-flight import so concurrent callers never stack warning filters.
	cached ??= loadSqlite().catch((error: unknown) => {
		cached = undefined;
		throw error;
	});
	return cached;
}

async function loadSqlite(): Promise<NodeSqliteModule> {
	const original = Reflect.get(process, "emitWarning");
	const filter = (warning: string | Error, ...args: unknown[]) => {
		if (!isSqliteWarning(warning, args[0])) {
			Reflect.apply(original, process, [warning, ...args]);
		}
	};
	process.emitWarning = filter;
	try {
		return await import("node:sqlite");
	} finally {
		if (process.emitWarning === filter) {
			process.emitWarning = original;
		}
	}
}
