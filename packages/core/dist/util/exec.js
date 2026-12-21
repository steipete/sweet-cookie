import { spawn } from "node:child_process";
export async function execCapture(file, args, options = {}) {
    const timeoutMs = options.timeoutMs ?? 10_000;
    const runOnce = (executable, argv) => new Promise((resolve) => {
        const child = spawn(executable, argv, { stdio: ["ignore", "pipe", "pipe"] });
        let stdout = "";
        let stderr = "";
        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        child.stdout.on("data", (chunk) => {
            stdout += chunk;
        });
        child.stderr.on("data", (chunk) => {
            stderr += chunk;
        });
        const timer = setTimeout(() => {
            try {
                child.kill("SIGKILL");
            }
            catch {
                // The process may have exited between the deadline and the signal.
            }
            resolve({ code: 124, stdout, stderr: `${stderr}\nTimed out after ${timeoutMs}ms` });
        }, timeoutMs);
        timer.unref?.();
        child.on("error", (error) => {
            clearTimeout(timer);
            resolve({
                code: 127,
                stdout,
                stderr: `${stderr}\n${error instanceof Error ? error.message : String(error)}`,
            });
        });
        child.on("close", (code) => {
            clearTimeout(timer);
            resolve({ code: code ?? 0, stdout, stderr });
        });
    });
    const result = await runOnce(file, args);
    if (process.platform !== "win32") {
        return result;
    }
    /* c8 ignore start */
    // Windows command wrappers need cmd.exe. Retry only when the executable was missing.
    const missing = (attempt) => attempt.code === 127 && attempt.stderr.toLowerCase().includes("enoent");
    if (missing(result)) {
        for (const suffix of [".cmd", ".bat"]) {
            if (file.toLowerCase().endsWith(suffix)) {
                continue;
            }
            const quoted = [file + suffix, ...args.map(cmdQuote)].join(" ");
            const attempt = await runOnce("cmd.exe", ["/d", "/s", "/c", quoted]);
            if (!missing(attempt)) {
                return attempt;
            }
        }
    }
    /* c8 ignore stop */
    return result;
}
function cmdQuote(value) {
    if (!value) {
        return '""';
    }
    if (!/[\t\s"&|<>^]/.test(value)) {
        return value;
    }
    return `"${value.replaceAll('"', '""')}"`;
}
//# sourceMappingURL=exec.js.map