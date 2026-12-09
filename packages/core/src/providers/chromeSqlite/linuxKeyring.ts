import type { SafeStoragePasswordResolver } from "../../types.js";
import { resolveSafeStoragePassword } from "../chromium/safeStorage.js";
import { execCapture } from "../../util/exec.js";

export type LinuxKeyringBackend = "gnome" | "kwallet" | "basic";
export type LinuxKeyringApp = "chrome" | "chromium" | "edge" | "brave";

const LINUX_KEYRING_IDENTITIES: Record<
	LinuxKeyringApp,
	{
		overrideKey: string;
		service: string;
		account: string;
		application: string;
	}
> = {
	chrome: {
		overrideKey: "SWEET_COOKIE_CHROME_SAFE_STORAGE_PASSWORD",
		service: "Chrome Safe Storage",
		account: "Chrome",
		application: "chrome",
	},
	chromium: {
		overrideKey: "SWEET_COOKIE_CHROMIUM_SAFE_STORAGE_PASSWORD",
		service: "Chromium Safe Storage",
		account: "Chromium",
		application: "chromium",
	},
	edge: {
		overrideKey: "SWEET_COOKIE_EDGE_SAFE_STORAGE_PASSWORD",
		service: "Microsoft Edge Safe Storage",
		account: "Microsoft Edge",
		application: "msedge",
	},
	brave: {
		overrideKey: "SWEET_COOKIE_BRAVE_SAFE_STORAGE_PASSWORD",
		service: "Brave Safe Storage",
		account: "Brave",
		application: "brave",
	},
};

/**
 * Read the "Safe Storage" password from a Linux keyring.
 *
 * Chromium browsers typically store their cookie encryption password under:
 * - service: "<Browser> Safe Storage"
 * - account: "<Browser>"
 *
 * We keep this logic in JS (no native deps) and return an empty password on failure
 * (Chromium may still have v10 cookies, and callers can use inline/export escape hatches).
 */
export async function getLinuxChromiumSafeStoragePassword(options: {
	backend?: LinuxKeyringBackend;
	app: LinuxKeyringApp;
	safeStoragePassword?: SafeStoragePasswordResolver | undefined;
	timeoutMs?: number | undefined;
}): Promise<{ password: string; warnings: string[] }> {
	const warnings: string[] = [];
	const identity = LINUX_KEYRING_IDENTITIES[options.app];
	const timeoutMs = options.timeoutMs ?? 3_000;
	if (options.safeStoragePassword) {
		const { safeStoragePassword, ...lookupOptions } = options;
		let lookupWarnings: string[] = [];
		const password = await resolveSafeStoragePassword(
			{
				browser: options.app,
				platform: "linux",
				service: identity.service,
				account: identity.account,
			},
			safeStoragePassword,
			async () => {
				const result = await getLinuxChromiumSafeStoragePassword(lookupOptions);
				lookupWarnings = result.warnings;
				return result.password;
			},
		);
		return { password: password ?? "", warnings: lookupWarnings };
	}

	// Escape hatch: if callers already know the password (or want deterministic CI behavior),
	// they can bypass keyring probing entirely.
	const override = readEnv(identity.overrideKey);
	if (override !== undefined) {
		return { password: override, warnings };
	}

	const backend = options.backend ?? resolveLinuxKeyringBackend();
	// `basic` means "don't try keyrings" (Chrome will fall back to older/less-secure schemes on some setups).
	if (backend === "basic") {
		return { password: "", warnings };
	}

	const folder = `${identity.account} Keys`;

	if (backend === "gnome") {
		// GNOME keyring: `secret-tool` is the simplest way to read libsecret entries.
		//
		// Chromium-based browsers (e.g. Chrome, Chromium, Edge, Brave) have used multiple libsecret
		// schemas/attribute sets across versions/distros. Common patterns:
		//  - service/account: service="<Browser> Safe Storage", account="<Browser>"
		//  - application: application="chrome", "chromium", "msedge", or "brave"
		//    (e.g. schema chrome_libsecret_os_crypt_password_v2)
		//
		// Try the classic service/account lookup first, then fall back to application
		// (which varies by options.app).
		let res = await execCapture(
			"secret-tool",
			["lookup", "service", identity.service, "account", identity.account],
			{ timeoutMs },
		);
		if (res.code === 0 && res.stdout.trim()) {
			return { password: res.stdout.trim(), warnings };
		}

		// Fallback: try application-based lookup (chrome_libsecret_os_crypt_password_v2 schema)
		res = await execCapture("secret-tool", ["lookup", "application", identity.application], {
			timeoutMs,
		});
		if (res.code === 0 && res.stdout.trim()) {
			return { password: res.stdout.trim(), warnings };
		}
		warnings.push("Failed to read Linux keyring via secret-tool; v11 cookies may be unavailable.");
		return { password: "", warnings };
	}

	// KDE keyring: query KWallet via `kwallet-query`, but the wallet name differs across KDE versions.
	const kdeVersion = (readEnv("KDE_SESSION_VERSION") ?? "").trim();
	const serviceName =
		kdeVersion === "6"
			? "org.kde.kwalletd6"
			: kdeVersion === "5"
				? "org.kde.kwalletd5"
				: "org.kde.kwalletd";
	const walletPath =
		kdeVersion === "6"
			? "/modules/kwalletd6"
			: kdeVersion === "5"
				? "/modules/kwalletd5"
				: "/modules/kwalletd";

	const wallet = await getKWalletNetworkWallet(serviceName, walletPath, timeoutMs);
	const passwordRes = await execCapture(
		"kwallet-query",
		["--read-password", identity.service, "--folder", folder, wallet],
		{ timeoutMs },
	);
	if (passwordRes.code !== 0) {
		warnings.push(
			"Failed to read Linux keyring via kwallet-query; v11 cookies may be unavailable.",
		);
		return { password: "", warnings };
	}
	if (passwordRes.stdout.toLowerCase().startsWith("failed to read")) {
		return { password: "", warnings };
	}
	return { password: passwordRes.stdout.trim(), warnings };
}

export async function getLinuxChromeSafeStoragePassword(
	options: { backend?: LinuxKeyringBackend; timeoutMs?: number } = {},
): Promise<{ password: string; warnings: string[] }> {
	const args: { app: "chrome"; backend?: LinuxKeyringBackend; timeoutMs?: number } = {
		app: "chrome",
	};
	if (options.backend !== undefined) {
		args.backend = options.backend;
	}
	if (options.timeoutMs !== undefined) {
		args.timeoutMs = options.timeoutMs;
	}
	return await getLinuxChromiumSafeStoragePassword(args);
}

export async function getLinuxBraveSafeStoragePassword(
	options: { backend?: LinuxKeyringBackend; timeoutMs?: number } = {},
): Promise<{ password: string; warnings: string[] }> {
	const args: { app: "brave"; backend?: LinuxKeyringBackend; timeoutMs?: number } = {
		app: "brave",
	};
	if (options.backend !== undefined) {
		args.backend = options.backend;
	}
	if (options.timeoutMs !== undefined) {
		args.timeoutMs = options.timeoutMs;
	}
	return await getLinuxChromiumSafeStoragePassword(args);
}

function parseLinuxKeyringBackend(): LinuxKeyringBackend | undefined {
	const raw = readEnv("SWEET_COOKIE_LINUX_KEYRING");
	if (!raw) {
		return undefined;
	}
	const normalized = raw.toLowerCase();
	if (normalized === "gnome") {
		return "gnome";
	}
	if (normalized === "kwallet") {
		return "kwallet";
	}
	if (normalized === "basic") {
		return "basic";
	}
	return undefined;
}

export function resolveLinuxKeyringBackend(): LinuxKeyringBackend {
	const configuredBackend = parseLinuxKeyringBackend();
	if (configuredBackend !== undefined) {
		return configuredBackend;
	}
	const xdg = readEnv("XDG_CURRENT_DESKTOP") ?? "";
	const isKde =
		xdg.split(":").some((p) => p.trim().toLowerCase() === "kde") || !!readEnv("KDE_FULL_SESSION");
	return isKde ? "kwallet" : "gnome";
}

async function getKWalletNetworkWallet(
	serviceName: string,
	walletPath: string,
	timeoutMs: number,
): Promise<string> {
	const res = await execCapture(
		"dbus-send",
		[
			"--session",
			"--print-reply=literal",
			`--dest=${serviceName}`,
			walletPath,
			"org.kde.KWallet.networkWallet",
		],
		{ timeoutMs },
	);
	const fallback = "kdewallet";
	if (res.code !== 0) {
		return fallback;
	}
	const raw = res.stdout.trim();
	if (!raw) {
		return fallback;
	}
	return raw.replaceAll('"', "").trim() || fallback;
}

function readEnv(key: string): string | undefined {
	const value = process.env[key];
	const trimmed = typeof value === "string" ? value.trim() : "";
	return trimmed.length ? trimmed : undefined;
}
