import { createCipheriv, createHash, pbkdf2Sync, randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { importNodeSqlite } from "../src/util/nodeSqlite.js";

const describeIfDarwin = process.platform === "darwin" ? describe : describe.skip;

function encryptChromeCookieValueMac(options: {
	password: string;
	stripHashPrefix: boolean;
	hostKey?: string;
	value: string;
	prefix?: "v10" | "v11";
	salt?: string;
}): Buffer {
	const key = pbkdf2Sync(options.password, options.salt ?? "saltysalt", 1003, 16, "sha1");
	const iv = Buffer.alloc(16, 0x20);
	const cipher = createCipheriv("aes-128-cbc", key, iv);
	cipher.setAutoPadding(false);

	const payload = options.stripHashPrefix
		? Buffer.concat([
				createHash("sha256")
					.update(options.hostKey ?? ".example.com")
					.digest(),
				Buffer.from(options.value, "utf8"),
			])
		: Buffer.from(options.value, "utf8");
	const padding = 16 - (payload.length % 16);
	const paddingSize = padding === 0 ? 16 : padding;
	const padded = Buffer.concat([payload, Buffer.alloc(paddingSize, paddingSize)]);

	const encrypted = Buffer.concat([cipher.update(padded), cipher.final()]);
	return Buffer.concat([Buffer.from(options.prefix ?? "v10", "utf8"), encrypted]);
}

async function createChromiumCookiesDb(options: {
	dbPath: string;
	metaVersion: number;
	partitionColumns?: boolean;
	rows: Array<{
		host_key: string;
		name: string;
		value: string;
		encrypted_value: Uint8Array;
	}>;
}): Promise<void> {
	const { DatabaseSync } = await importNodeSqlite();
	const db = new DatabaseSync(options.dbPath);
	try {
		db.exec("CREATE TABLE meta (key TEXT PRIMARY KEY, value INTEGER);");
		const partitionColumns =
			options.partitionColumns === false
				? ""
				: ", top_frame_site_key TEXT, has_cross_site_ancestor INTEGER";
		db.exec(
			`CREATE TABLE cookies (host_key TEXT, name TEXT, value TEXT, encrypted_value BLOB, path TEXT, expires_utc INTEGER, is_secure INTEGER, is_httponly INTEGER, samesite INTEGER${partitionColumns});`,
		);
		db.prepare("INSERT INTO meta (key, value) VALUES (?, ?)").run("version", options.metaVersion);

		const insert = db.prepare(
			"INSERT INTO cookies (host_key, name, value, encrypted_value, path, expires_utc, is_secure, is_httponly, samesite) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
		);
		for (const row of options.rows) {
			insert.run(row.host_key, row.name, row.value, row.encrypted_value, "/", 9999999999, 1, 1, 2);
		}
	} finally {
		db.close();
	}
}

function writeShim(
	binDir: string,
	name: string,
	options: { stdout: string; exitCode?: number; requiredArgs?: string[] },
): void {
	mkdirSync(binDir, { recursive: true });
	const shim = path.join(binDir, name);
	const script = [
		"#!/usr/bin/env node",
		`const requiredArgs = ${JSON.stringify(options.requiredArgs ?? [])};`,
		"const missingArgs = requiredArgs.filter((arg) => !process.argv.slice(2).includes(arg));",
		'if (missingArgs.length) { process.stderr.write(`missing args: ${missingArgs.join(",")}\\n`); process.exit(2); }',
		`process.stdout.write(${JSON.stringify(options.stdout)});`,
		`process.exit(${options.exitCode ?? 0});`,
	].join("\n");
	writeFileSync(shim, script, { encoding: "utf8" });
	chmodSync(shim, 0o755);
}

describeIfDarwin("chrome sqlite (mac) integration", () => {
	it("decrypts v10 cookies from a real sqlite DB", async () => {
		vi.resetModules();

		const dir = mkdtempSync(path.join(tmpdir(), "sweet-cookie-mac-it-"));
		const binDir = path.join(dir, "bin");
		const dbPath = path.join(dir, "Cookies");

		const password = `pw-${randomBytes(8).toString("hex")}`;
		writeShim(binDir, "security", { stdout: `${password}\n`, exitCode: 0 });
		vi.stubEnv("PATH", [binDir, process.env.PATH ?? ""].filter(Boolean).join(path.delimiter));

		await createChromiumCookiesDb({
			dbPath,
			metaVersion: 24,
			rows: [
				{
					host_key: ".example.com",
					name: "sid",
					value: "",
					encrypted_value: encryptChromeCookieValueMac({
						password,
						stripHashPrefix: true,
						value: "cookie-value",
					}),
				},
			],
		});

		const { getCookiesFromChromeSqliteMac } = await import("../src/providers/chromeSqliteMac.js");
		const res = await getCookiesFromChromeSqliteMac(
			{ profile: dbPath, includeExpired: true },
			["https://example.com/"],
			null,
		);

		expect(res.warnings).toEqual([]);
		expect(res.cookies).toHaveLength(1);
		expect(res.cookies[0]?.value).toBe("cookie-value");
	});

	it("reads a real sqlite schema without partition-provenance columns", async () => {
		vi.resetModules();

		const dir = mkdtempSync(path.join(tmpdir(), "sweet-cookie-mac-legacy-it-"));
		const binDir = path.join(dir, "bin");
		const dbPath = path.join(dir, "Cookies");

		writeShim(binDir, "security", { stdout: "synthetic-password\n", exitCode: 0 });
		vi.stubEnv("PATH", [binDir, process.env.PATH ?? ""].filter(Boolean).join(path.delimiter));

		await createChromiumCookiesDb({
			dbPath,
			metaVersion: 24,
			partitionColumns: false,
			rows: [
				{
					host_key: "example.com",
					name: "sid",
					value: "cookie-value",
					encrypted_value: new Uint8Array(),
				},
			],
		});

		const { getCookiesFromChromeSqliteMac } = await import("../src/providers/chromeSqliteMac.js");
		const res = await getCookiesFromChromeSqliteMac(
			{ profile: dbPath, includeExpired: true },
			["https://example.com/"],
			null,
		);

		expect(res.warnings).toEqual([]);
		expect(res.cookies).toEqual([
			expect.objectContaining({ name: "sid", value: "cookie-value", hostOnly: true }),
		]);
	});

	it.each([
		{ browser: "chromium", account: "Chromium", service: "Chromium Safe Storage" },
		{ browser: "dia", account: "Dia", service: "Dia Safe Storage" },
	] as const)(
		"decrypts a generic custom profile with its explicit $browser Keychain target",
		async ({ browser, account, service }) => {
			vi.resetModules();

			const dir = mkdtempSync(path.join(tmpdir(), "sweet-cookie-keychain-it-"));
			const binDir = path.join(dir, "bin");
			const dbPath = path.join(dir, "custom-profile", "Network", "Cookies");
			mkdirSync(path.dirname(dbPath), { recursive: true });

			const password = `pw-${randomBytes(8).toString("hex")}`;
			writeShim(binDir, "security", {
				stdout: `${password}\n`,
				requiredArgs: [account, service],
			});
			vi.stubEnv("PATH", [binDir, process.env.PATH ?? ""].filter(Boolean).join(path.delimiter));

			await createChromiumCookiesDb({
				dbPath,
				metaVersion: 24,
				rows: [
					{
						host_key: "example.com",
						name: "sid",
						value: "",
						encrypted_value: encryptChromeCookieValueMac({
							password,
							stripHashPrefix: true,
							hostKey: "example.com",
							value: "cookie-value",
						}),
					},
				],
			});

			const { getCookiesFromChromeSqliteMac } = await import("../src/providers/chromeSqliteMac.js");
			const res = await getCookiesFromChromeSqliteMac(
				{
					profile: dbPath,
					chromiumBrowser: browser,
					includeExpired: true,
				},
				["https://example.com/"],
				null,
			);

			expect(res.warnings).toEqual([]);
			expect(res.cookies).toEqual([
				expect.objectContaining({ name: "sid", value: "cookie-value" }),
			]);
		},
	);

	it("decrypts v11 pepper-salted and v10 saltysalt-salted cookies from a real sqlite DB", async () => {
		vi.resetModules();

		const dir = mkdtempSync(path.join(tmpdir(), "sweet-cookie-mac-v11-pepper-"));
		const binDir = path.join(dir, "bin");
		const dbPath = path.join(dir, "Cookies");

		const password = `pw-${randomBytes(8).toString("hex")}`;
		writeShim(binDir, "security", { stdout: `${password}\n`, exitCode: 0 });
		vi.stubEnv("PATH", [binDir, process.env.PATH ?? ""].filter(Boolean).join(path.delimiter));

		await createChromiumCookiesDb({
			dbPath,
			metaVersion: 24,
			rows: [
				{
					host_key: ".example.com",
					name: "sid_v11",
					value: "",
					encrypted_value: encryptChromeCookieValueMac({
						password,
						stripHashPrefix: true,
						prefix: "v11",
						salt: "pepper",
						value: "custom-dir-value",
					}),
				},
				{
					host_key: ".example.com",
					name: "sid_v10",
					value: "",
					encrypted_value: encryptChromeCookieValueMac({
						password,
						stripHashPrefix: true,
						prefix: "v10",
						salt: "saltysalt",
						value: "default-dir-value",
					}),
				},
				{
					host_key: ".example.com",
					name: "wrong_v11_salt",
					value: "",
					encrypted_value: encryptChromeCookieValueMac({
						password,
						stripHashPrefix: true,
						prefix: "v11",
						salt: "saltysalt",
						value: "must-not-be-returned",
					}),
				},
			],
		});

		const { getCookiesFromChromeSqliteMac } = await import("../src/providers/chromeSqliteMac.js");
		const res = await getCookiesFromChromeSqliteMac(
			{
				profile: dbPath,
				includeExpired: true,
			},
			["https://example.com/"],
			null,
		);

		expect(res.warnings).toEqual([
			"1 Chromium cookie(s) could not be decrypted or failed host binding verification.",
		]);
		expect(res.cookies).toEqual([
			expect.objectContaining({ name: "sid_v11", value: "custom-dir-value" }),
			expect.objectContaining({ name: "sid_v10", value: "default-dir-value" }),
		]);
	});
});
