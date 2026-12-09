import { resolveSafeStoragePassword } from "./safeStorage.js";
import { execCapture } from "../../util/exec.js";
export async function readKeychainGenericPassword(options) {
    const res = await execCapture("security", ["find-generic-password", "-w", "-a", options.account, "-s", options.service], { timeoutMs: options.timeoutMs });
    if (res.code === 0) {
        const password = res.stdout.trim();
        return { ok: true, password };
    }
    return {
        ok: false,
        error: res.stderr.trim() || `exit ${res.code}`,
    };
}
export async function readKeychainGenericPasswordFirst(options) {
    let lastError = null;
    for (const service of options.services) {
        let result;
        const lookup = async () => {
            result = await readKeychainGenericPassword({
                account: options.account,
                service,
                timeoutMs: options.timeoutMs,
            });
            return result.ok ? result.password : undefined;
        };
        const password = options.resolver && options.browser
            ? await resolveSafeStoragePassword({
                browser: options.browser,
                platform: "darwin",
                service,
                account: options.account,
            }, options.resolver, lookup)
            : await lookup();
        const r = password !== undefined
            ? { ok: true, password }
            : (result ?? { ok: false, error: "entry missing" });
        if (r.ok) {
            return r;
        }
        lastError = r.error;
    }
    return {
        ok: false,
        error: `Failed to read macOS Keychain (${options.label}): ${lastError ?? "permission denied / keychain locked / entry missing."}`,
    };
}
//# sourceMappingURL=macosKeychain.js.map