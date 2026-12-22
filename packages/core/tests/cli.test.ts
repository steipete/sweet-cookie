import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { formatCookies, parseCliArgs, runCli } from "../src/cli.js";

describe("CLI", () => {
	it("parses a bare domain and browser/header options", () => {
		const parsed = parseCliArgs([
			"github.com",
			"--browser",
			"chrome,firefox",
			"--browser",
			"chrome",
			"--format",
			"header",
			"--name",
			"user_session,logged_in",
		]);

		expect(parsed).toMatchObject({
			ok: true,
			options: {
				url: "https://github.com/",
				browsers: ["chrome", "firefox"],
				format: "header",
				names: ["user_session", "logged_in"],
			},
		});
	});

	it("parses profile, origin, mode, and inline options", () => {
		const parsed = parseCliArgs([
			"https://app.example.com/path",
			"--origin=https://accounts.example.com",
			"--profile",
			"Default",
			"--chromium-browser",
			"brave",
			"--mode",
			"first",
			"--include-expired",
			"--timeout-ms",
			"5000",
			"--inline-file",
			"/tmp/cookies.json",
		]);

		expect(parsed).toMatchObject({
			ok: true,
			options: {
				url: "https://app.example.com/path",
				origins: ["https://accounts.example.com"],
				profile: "Default",
				chromiumBrowser: "brave",
				mode: "first",
				includeExpired: true,
				timeoutMs: 5000,
				inlineCookiesFile: "/tmp/cookies.json",
			},
		});
	});

	it("parses backend-specific profile and inline variants", () => {
		const parsed = parseCliArgs([
			"example.com",
			"--browsers=edge,safari",
			"--chrome-profile",
			"ChromeProfile",
			"--edge-profile",
			"EdgeProfile",
			"--firefox-profile",
			"FirefoxProfile",
			"--safari-cookies-file",
			"/tmp/Cookies.binarycookies",
			"--inline-json",
			'{"cookies":[]}',
			"--inline-base64",
			"eyJjb29raWVzIjpbXX0=",
			"--debug",
		]);

		expect(parsed).toMatchObject({
			ok: true,
			options: {
				url: "https://example.com/",
				browsers: ["edge", "safari"],
				chromeProfile: "ChromeProfile",
				edgeProfile: "EdgeProfile",
				firefoxProfile: "FirefoxProfile",
				safariCookiesFile: "/tmp/Cookies.binarycookies",
				inlineCookiesJson: '{"cookies":[]}',
				inlineCookiesBase64: "eyJjb29raWVzIjpbXX0=",
				debug: true,
			},
		});
	});

	it("parses dia as a valid --chromium-browser", () => {
		const parsed = parseCliArgs(["example.com", "--chromium-browser", "dia"]);
		expect(parsed).toMatchObject({
			ok: true,
			options: { chromiumBrowser: "dia" },
		});
	});

	it("rejects invalid browsers", () => {
		const parsed = parseCliArgs(["github.com", "--browser", "opera"]);
		expect(parsed).toMatchObject({
			ok: false,
			exitCode: 1,
			message: "Invalid --browser: opera",
		});
	});

	it("omits unspecified options and keeps the last explicit value", () => {
		expect(parseCliArgs(["example.test", "--format", "header", "--format=json"])).toEqual({
			ok: true,
			options: { url: "https://example.test/", format: "json" },
		});
	});

	it.each([
		"browser",
		"browsers",
		"format",
		"name",
		"origin",
		"profile",
		"chrome-profile",
		"edge-profile",
		"firefox-profile",
		"safari-cookies-file",
		"chromium-browser",
		"mode",
		"timeout-ms",
		"inline-file",
		"inline-json",
		"inline-base64",
	])("rejects missing and blank --%s values", (name) => {
		const flag = `--${name}`;
		for (const args of [
			[flag],
			[flag, ""],
			[flag, " \t"],
			[flag + "="],
			[flag + "=  "],
			[flag, "--debug"],
			[flag, "-h"],
		]) {
			expect(parseCliArgs(["example.test", ...args])).toMatchObject({
				ok: false,
				exitCode: 1,
				message: expect.stringContaining(flag),
			});
		}
	});

	it.each(["browser", "browsers", "origin", "name"])("rejects an empty --%s list", (name) => {
		expect(parseCliArgs(["example.test", `--${name}= , `])).toMatchObject({
			ok: false,
			exitCode: 1,
		});
	});

	it("rejects a blank target or a repeated blank filter", () => {
		for (const args of [
			[""],
			["  "],
			["", "example.test"],
			["example.test", "--name=a", "--name="],
		]) {
			expect(parseCliArgs(args)).toMatchObject({
				ok: false,
				exitCode: 1,
				message: expect.stringMatching(/blank|missing/i),
			});
		}
	});

	it("prints the installed version without a target", async () => {
		const manifest = JSON.parse(
			readFileSync(new URL("../package.json", import.meta.url), "utf8"),
		) as { version: string };
		const stdout: string[] = [];
		const stderr: string[] = [];
		expect(
			await runCli(["--version"], {
				stdout: { write: (chunk: string) => stdout.push(chunk) > 0 },
				stderr: { write: (chunk: string) => stderr.push(chunk) > 0 },
			}),
		).toBe(0);
		expect(stdout.join("")).toBe(manifest.version + "\n");
		expect(stderr).toEqual([]);
	});

	it("returns usage without a target or on request", () => {
		expect(parseCliArgs([])).toMatchObject({ ok: false, exitCode: 1, usage: true });
		expect(parseCliArgs(["--help"])).toMatchObject({ ok: false, exitCode: 0, usage: true });
	});

	it.each([
		[["--format", "yaml"], "Invalid --format: yaml"],
		[["--mode", "latest"], "Invalid --mode: latest"],
		[["--chromium-browser", "edge"], "Invalid --chromium-browser: edge"],
		[["--timeout-ms", "0"], "Invalid --timeout-ms: 0"],
		[["--name"], "Missing value for --name"],
		[["--wat"], "Missing value for --wat"],
		[["two.example"], "Unexpected argument: two.example"],
	] as const)("reports invalid arguments %j", (args, message) => {
		expect(parseCliArgs(["example.com", ...args])).toEqual({ ok: false, exitCode: 1, message });
	});

	it("formats cookie header output", () => {
		const text = formatCookies(
			[
				{ name: "b", value: "2", domain: "example.com" },
				{ name: "a", value: "1", domain: "example.com" },
				{ name: "a", value: "newer", domain: "example.com" },
			],
			"header",
		);

		expect(text).toBe("Cookie: a=1; b=2");
	});

	it("runs with inline JSON and writes JSON output", async () => {
		const stdout: string[] = [];
		const stderr: string[] = [];
		const code = await runCli(
			[
				"example.com",
				"--inline-json",
				JSON.stringify({ cookies: [{ name: "sid", value: "1", domain: "example.com" }] }),
			],
			{
				stdout: { write: (chunk: string) => stdout.push(chunk) },
				stderr: { write: (chunk: string) => stderr.push(chunk) },
			},
		);

		expect(code).toBe(0);
		expect(stderr).toEqual([]);
		expect(JSON.parse(stdout.join(""))).toEqual({
			cookies: [{ name: "sid", value: "1", domain: "example.com" }],
		});
	});

	it("routes usage and parse errors to the expected streams", async () => {
		const helpStdout: string[] = [];
		const helpCode = await runCli(["--help"], {
			stdout: { write: (chunk: string) => helpStdout.push(chunk) },
			stderr: { write: () => undefined },
		});
		expect(helpCode).toBe(0);
		expect(helpStdout.join("")).toContain("Usage: sweet-cookie");

		const errorStderr: string[] = [];
		const errorCode = await runCli(["example.com", "--format", "yaml"], {
			stdout: { write: () => undefined },
			stderr: { write: (chunk: string) => errorStderr.push(chunk) },
		});
		expect(errorCode).toBe(1);
		expect(errorStderr.join("")).toBe("Invalid --format: yaml\n");
	});
});
