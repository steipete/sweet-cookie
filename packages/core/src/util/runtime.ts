export function isBunRuntime(): boolean {
	return typeof process !== "undefined" && typeof process.versions?.["bun"] === "string";
}
