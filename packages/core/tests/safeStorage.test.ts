import { afterEach, describe, expect, it, vi } from "vitest";

import type { SafeStoragePasswordResolver, SafeStorageTarget } from "../src/index.js";
import { resolveSafeStoragePassword } from "../src/providers/chromium/safeStorage.js";

const target: SafeStorageTarget = {
	browser: "chrome",
	platform: "darwin",
	service: "Chrome Safe Storage",
	account: "Chrome",
};

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetModules();
	vi.doUnmock("../src/util/exec.js");
});

describe("caller-owned Safe Storage resolution", () => {
	it("lets the caller retain a password and performs no hidden cross-call caching", async () => {
		const lookup = vi.fn().mockResolvedValue("synthetic");
		const cache = new Map<string, string>();
		const resolver: SafeStoragePasswordResolver = async (identity, read) => {
			expect(Object.isFrozen(identity)).toBe(true);
			const key = JSON.stringify(identity);
			const value = cache.get(key) ?? (await read());
			if (value !== undefined) {
				cache.set(key, value);
			}
			return value;
		};
		expect(await resolveSafeStoragePassword(target, resolver, lookup)).toBe("synthetic");
		expect(await resolveSafeStoragePassword(target, resolver, lookup)).toBe("synthetic");
		expect(lookup).toHaveBeenCalledTimes(1);
		cache.clear();
		await resolveSafeStoragePassword(target, resolver, lookup);
		expect(lookup).toHaveBeenCalledTimes(2);
	});

	it("memoizes an explicit lookup and undefined fallback only within one invocation", async () => {
		const lookup = vi.fn().mockResolvedValue(undefined);
		const resolver: SafeStoragePasswordResolver = async (_, read) => {
			await Promise.all([read(), read()]);
			return undefined;
		};
		await resolveSafeStoragePassword(target, resolver, lookup);
		expect(lookup).toHaveBeenCalledTimes(1);
		await resolveSafeStoragePassword(target, resolver, lookup);
		expect(lookup).toHaveBeenCalledTimes(2);
	});

	it("redacts callback exceptions and fails without default lookup", async () => {
		const lookup = vi.fn();
		await expect(
			resolveSafeStoragePassword(
				target,
				() => {
					throw new Error("synthetic-private-password");
				},
				lookup,
			),
		).rejects.toThrow("Safe Storage password resolver failed for chrome (darwin).");
		expect(lookup).not.toHaveBeenCalled();
	});

	it("identifies each macOS service and falls back to the next one", async () => {
		const execCapture = vi.fn().mockResolvedValue({ code: 1, stdout: "", stderr: "missing" });
		vi.doMock("../src/util/exec.js", () => ({ execCapture }));
		const { readKeychainGenericPasswordFirst } =
			await import("../src/providers/chromium/macosKeychain.js");
		const resolver = vi.fn<SafeStoragePasswordResolver>((identity) =>
			identity.service === "Microsoft Edge" ? "synthetic-edge" : undefined,
		);
		const result = await readKeychainGenericPasswordFirst({
			browser: "edge",
			account: "Microsoft Edge",
			services: ["Microsoft Edge Safe Storage", "Microsoft Edge"],
			timeoutMs: 123,
			label: "Microsoft Edge Safe Storage",
			resolver,
		});
		expect(result).toEqual({ ok: true, password: "synthetic-edge" });
		expect(resolver.mock.calls.map(([identity]) => identity)).toEqual([
			{
				browser: "edge",
				platform: "darwin",
				account: "Microsoft Edge",
				service: "Microsoft Edge Safe Storage",
			},
			{ browser: "edge", platform: "darwin", account: "Microsoft Edge", service: "Microsoft Edge" },
		]);
		expect(execCapture).toHaveBeenCalledTimes(1);
		expect(execCapture.mock.calls[0]?.[2]).toEqual({ timeoutMs: 123 });
	});

	it("runs before Linux environment overrides while lookup preserves their precedence", async () => {
		const execCapture = vi.fn();
		vi.doMock("../src/util/exec.js", () => ({ execCapture }));
		vi.stubEnv("SWEET_COOKIE_BRAVE_SAFE_STORAGE_PASSWORD", "synthetic-env");
		const { getLinuxChromiumSafeStoragePassword } =
			await import("../src/providers/chromeSqlite/linuxKeyring.js");
		const resolver = vi.fn<SafeStoragePasswordResolver>(() => "synthetic-caller");
		expect(
			await getLinuxChromiumSafeStoragePassword({ app: "brave", safeStoragePassword: resolver }),
		).toEqual({ password: "synthetic-caller", warnings: [] });
		expect(resolver.mock.calls[0]?.[0]).toEqual({
			browser: "brave",
			platform: "linux",
			service: "Brave Safe Storage",
			account: "Brave",
		});
		expect(
			await getLinuxChromiumSafeStoragePassword({
				app: "brave",
				safeStoragePassword: () => undefined,
			}),
		).toEqual({ password: "synthetic-env", warnings: [] });
		expect(
			await getLinuxChromiumSafeStoragePassword({
				app: "brave",
				safeStoragePassword: (_, lookup) => lookup(),
			}),
		).toEqual({ password: "synthetic-env", warnings: [] });
		expect(execCapture).not.toHaveBeenCalled();
	});

	it("permits an explicit empty Linux password and preserves default warnings", async () => {
		const execCapture = vi.fn().mockResolvedValue({ code: 1, stdout: "", stderr: "missing" });
		vi.doMock("../src/util/exec.js", () => ({ execCapture }));
		vi.stubEnv("SWEET_COOKIE_CHROME_SAFE_STORAGE_PASSWORD", "");
		const { getLinuxChromiumSafeStoragePassword } =
			await import("../src/providers/chromeSqlite/linuxKeyring.js");
		expect(
			await getLinuxChromiumSafeStoragePassword({ app: "chrome", safeStoragePassword: () => "" }),
		).toEqual({ password: "", warnings: [] });
		expect(execCapture).not.toHaveBeenCalled();
		const result = await getLinuxChromiumSafeStoragePassword({
			app: "chrome",
			backend: "gnome",
			safeStoragePassword: () => undefined,
		});
		expect(result.password).toBe("");
		expect(result.warnings).toHaveLength(1);
		expect(execCapture).toHaveBeenCalledTimes(2);
	});
});
