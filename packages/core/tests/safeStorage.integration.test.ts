import { createCipheriv, pbkdf2Sync } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { SafeStoragePasswordResolver } from "../src/index.js";
import { importNodeSqlite } from "../src/util/nodeSqlite.js";

const itIfSupported = process.platform === "darwin" || process.platform === "linux" ? it : it.skip;

itIfSupported(
	"decrypts synthetic databases through the public resolver without OS lookups",
	async () => {
		const dir = mkdtempSync(path.join(tmpdir(), "sweet-resolver-"));
		const execCapture = vi.fn(() => {
			throw new Error("Unexpected OS lookup");
		});
		vi.doMock("../src/util/exec.js", () => ({ execCapture }));
		try {
			const dbPath = path.join(dir, "Cookies");
			const { DatabaseSync } = await importNodeSqlite();
			const db = new DatabaseSync(dbPath);
			const key = pbkdf2Sync(
				"synthetic-password",
				"saltysalt",
				process.platform === "darwin" ? 1003 : 1,
				16,
				"sha1",
			);
			const cipher = createCipheriv("aes-128-cbc", key, Buffer.alloc(16, 0x20));
			const encrypted = Buffer.concat([
				Buffer.from(process.platform === "darwin" ? "v10" : "v11"),
				cipher.update("synthetic-value"),
				cipher.final(),
			]);
			try {
				db.exec(
					"CREATE TABLE meta (key TEXT PRIMARY KEY, value INTEGER); INSERT INTO meta VALUES ('version', 23)",
				);
				db.exec(
					"CREATE TABLE cookies (host_key TEXT, name TEXT, value TEXT, encrypted_value BLOB, path TEXT, expires_utc INTEGER, is_secure INTEGER, is_httponly INTEGER, samesite INTEGER)",
				);
				db.prepare("INSERT INTO cookies VALUES (?, ?, ?, ?, '/', 0, 1, 1, 2)").run(
					"example.com",
					"session",
					"",
					encrypted,
				);
			} finally {
				db.close();
			}
			const { getCookies } = await import("../src/index.js");
			for (const browser of ["chrome", "brave", "edge"] as const) {
				const safeStoragePassword = vi.fn<SafeStoragePasswordResolver>(() => "synthetic-password");
				for (let call = 0; call < 2; call++) {
					const result = await getCookies({
						url: "https://example.com/",
						browsers: [browser === "edge" ? "edge" : "chrome"],
						profile: dbPath,
						...(browser === "edge" ? {} : { chromiumBrowser: browser }),
						safeStoragePassword,
					});
					expect(result.cookies.map(({ value }) => value)).toEqual(["synthetic-value"]);
					expect(result.warnings).toEqual([]);
				}
				expect(safeStoragePassword).toHaveBeenCalledTimes(2);
				expect(safeStoragePassword.mock.calls[0]?.[0]).toMatchObject({
					browser,
					platform: process.platform,
				});
			}
			expect(execCapture).not.toHaveBeenCalled();
		} finally {
			vi.doUnmock("../src/util/exec.js");
			vi.resetModules();
			rmSync(dir, { recursive: true, force: true });
		}
	},
);
