import type { SafeStoragePasswordResolver } from "../../types.js";
export type LinuxKeyringBackend = "gnome" | "kwallet" | "basic";
export type LinuxKeyringApp = "chrome" | "chromium" | "edge" | "brave";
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
export declare function getLinuxChromiumSafeStoragePassword(options: {
    backend?: LinuxKeyringBackend;
    app: LinuxKeyringApp;
    safeStoragePassword?: SafeStoragePasswordResolver | undefined;
    timeoutMs?: number | undefined;
}): Promise<{
    password: string;
    warnings: string[];
}>;
export declare function getLinuxChromeSafeStoragePassword(options?: {
    backend?: LinuxKeyringBackend;
    timeoutMs?: number;
}): Promise<{
    password: string;
    warnings: string[];
}>;
export declare function getLinuxBraveSafeStoragePassword(options?: {
    backend?: LinuxKeyringBackend;
    timeoutMs?: number;
}): Promise<{
    password: string;
    warnings: string[];
}>;
export declare function resolveLinuxKeyringBackend(): LinuxKeyringBackend;
//# sourceMappingURL=linuxKeyring.d.ts.map