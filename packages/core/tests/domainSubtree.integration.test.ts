import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { getCookiesForDomain } from "../src/index.js";
import { getCookiesFromChromeSqliteDb } from "../src/providers/chromeSqlite/shared.js";

const rows = [
	["root-host", "app.example.com"],
	["root-domain", ".app.example.com"],
	["child-host", "auth.app.example.com"],
	["child-domain", ".auth.app.example.com"],
	["parent", ".example.com"],
	["sibling", "other.example.com"],
	["suffix", "notapp.example.com"],
] as const;

it.each(["chrome", "firefox"])(
	"exports a synthetic %s subtree without widening stored scope",
	async (browser) => {
		const directory = mkdtempSync(path.join(tmpdir(), "sweet-cookie-subtree-"));
		const dbPath = path.join(directory, "cookies.sqlite");
		try {
			const db = new DatabaseSync(dbPath);
			if (browser === "chrome") {
				db.exec(
					"CREATE TABLE meta (key TEXT, value INTEGER); INSERT INTO meta VALUES ('version', 24); CREATE TABLE cookies (name TEXT, value TEXT, host_key TEXT, path TEXT, expires_utc INTEGER, samesite INTEGER, encrypted_value BLOB, is_secure INTEGER, is_httponly INTEGER, top_frame_site_key TEXT);",
				);
				const insert = db.prepare(
					"INSERT INTO cookies VALUES (?, 'synthetic', ?, '/private', ?, 1, X'', 1, 1, ?)",
				);
				for (const [name, domain] of rows) {
					insert.run(name, domain, 0, "");
				}
				insert.run("expired", "app.example.com", 1, "");
				insert.run("partitioned", "app.example.com", 0, "https://example.org");
			} else {
				db.exec(
					"PRAGMA user_version = 16; CREATE TABLE moz_cookies (name TEXT, value TEXT, host TEXT, path TEXT, expiry INTEGER, isSecure INTEGER, isHttpOnly INTEGER, sameSite INTEGER, originAttributes TEXT);",
				);
				const insert = db.prepare(
					"INSERT INTO moz_cookies VALUES (?, 'synthetic', ?, '/private', ?, 1, 1, 1, ?)",
				);
				for (const [name, domain] of rows) {
					insert.run(name, domain, 0, "");
				}
				insert.run("expired", "app.example.com", 1, "");
				insert.run("partitioned", "app.example.com", 0, "^userContextId=1");
			}
			db.close();
			const read = async (includeExpired = false, names?: string[]) =>
				browser === "chrome"
					? getCookiesFromChromeSqliteDb(
							{ dbPath, includeExpired },
							{ domain: "app.example.com" },
							names ? new Set(names) : null,
							() => null,
						)
					: getCookiesForDomain({
							domain: "app.example.com",
							browsers: ["firefox"],
							firefoxProfile: dbPath,
							includeExpired,
							...(names ? { names } : {}),
						});
			const result = await read();
			expect(result.cookies.map((cookie) => cookie.name).sort()).toEqual([
				"child-domain",
				"child-host",
				"root-domain",
				"root-host",
			]);
			expect(result.cookies.find((cookie) => cookie.name === "child-host")).toMatchObject({
				domain: "auth.app.example.com",
				hostOnly: true,
				path: "/private",
				secure: true,
				httpOnly: true,
			});
			expect(result.cookies.find((cookie) => cookie.name === "child-domain")).toMatchObject({
				domain: "auth.app.example.com",
				hostOnly: false,
			});
			expect(result.warnings.join(" ")).toMatch(/partition|container/);
			expect((await read(true)).cookies.map((cookie) => cookie.name)).toContain("expired");
			expect((await read(false, ["child-host"])).cookies.map((cookie) => cookie.name)).toEqual([
				"child-host",
			]);
		} finally {
			rmSync(directory, { recursive: true, force: true });
		}
	},
);
