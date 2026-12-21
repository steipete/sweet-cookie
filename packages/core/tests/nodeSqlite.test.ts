import { afterEach, describe, expect, it, vi } from "vitest";

const originalEmitWarning = Reflect.get(process, "emitWarning");
const originalVersions = process.versions;

function setEmitWarning(fn: typeof process.emitWarning): void {
	Object.defineProperty(process, "emitWarning", {
		configurable: true,
		writable: true,
		value: fn,
	});
}

describe("node sqlite helper", () => {
	afterEach(() => {
		setEmitWarning(originalEmitWarning);
		Object.defineProperty(process, "versions", {
			configurable: true,
			value: originalVersions,
		});
		vi.resetModules();
		vi.doUnmock("node:sqlite");
	});

	it("returns false for malformed node versions", async () => {
		const { supportsReadBigInts } = await import("../src/util/nodeSqlite.js");
		Object.defineProperty(process, "versions", {
			configurable: true,
			value: { ...originalVersions, node: "garbage" },
		});
		expect(supportsReadBigInts()).toBe(false);
	});

	it("restores the original warning handler after overlapping imports", async () => {
		const emit = vi.fn();
		setEmitWarning(emit);
		vi.doMock("node:sqlite", () => ({ DatabaseSync: class DatabaseSync {} }));
		const { importNodeSqlite } = await import("../src/util/nodeSqlite.js");
		const [first, second] = await Promise.all([importNodeSqlite(), importNodeSqlite()]);
		expect(first).toBe(second);
		expect(Reflect.get(process, "emitWarning")).toBe(emit);
		process.emitWarning("SQLite is an experimental feature", "ExperimentalWarning");
		expect(emit).toHaveBeenCalledOnce();
	});

	it("keeps an application handler installed while sqlite loads", async () => {
		const replacement = vi.fn();
		vi.doMock("node:sqlite", () => {
			setEmitWarning(replacement);
			return { DatabaseSync: class DatabaseSync {} };
		});
		const { importNodeSqlite } = await import("../src/util/nodeSqlite.js");
		await importNodeSqlite();
		expect(Reflect.get(process, "emitWarning")).toBe(replacement);
	});

	it("restores the handler on import failure and allows a retry", async () => {
		const emit = vi.fn();
		setEmitWarning(emit);
		vi.doMock("node:sqlite", () => {
			throw new Error("synthetic load failure");
		});
		const { importNodeSqlite } = await import("../src/util/nodeSqlite.js");
		await expect(importNodeSqlite()).rejects.toThrow();
		expect(Reflect.get(process, "emitWarning")).toBe(emit);
		const DatabaseSync = class {};
		vi.doMock("node:sqlite", () => ({ DatabaseSync }));
		expect((await importNodeSqlite()).DatabaseSync).toBe(DatabaseSync);
	});

	it("caches imports and suppresses only sqlite experimental warnings", async () => {
		const emit = vi.fn();
		setEmitWarning(emit);

		const moduleObject = { DatabaseSync: class DatabaseSync {} };
		vi.doMock("node:sqlite", () => {
			process.emitWarning("SQLite is an experimental feature", "ExperimentalWarning");
			process.emitWarning("SQLite is an experimental feature", { type: "ExperimentalWarning" });
			const warning = new Error("SQLite is an experimental feature");
			warning.name = "ExperimentalWarning";
			process.emitWarning(warning);
			process.emitWarning("keep me", "Warning");
			return moduleObject;
		});

		const { importNodeSqlite } = await import("../src/util/nodeSqlite.js");
		const first = await importNodeSqlite();
		const second = await importNodeSqlite();
		expect(first).toBe(second);
		expect(first.DatabaseSync).toBe(moduleObject.DatabaseSync);
		expect(emit.mock.calls).toEqual([["keep me", "Warning"]]);
		process.emitWarning("after import", "Warning");
		expect(emit.mock.calls).toEqual([
			["keep me", "Warning"],
			["after import", "Warning"],
		]);
	});
});
