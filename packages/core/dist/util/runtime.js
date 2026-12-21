export function isBunRuntime() {
    return typeof process !== "undefined" && typeof process.versions?.["bun"] === "string";
}
//# sourceMappingURL=runtime.js.map