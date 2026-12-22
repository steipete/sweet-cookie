#!/usr/bin/env node
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getCookies, toCookieHeader } from "./public.js";
const USAGE = `Usage: sweet-cookie <domain-or-url> [options]

Options:
  --browser <name>              Browser source: chrome, edge, firefox, safari. Repeat or comma-separate.
  --browsers <list>             Alias for --browser.
  --format <json|header>        Output format. Default: json.
  --name <name>                 Cookie name allowlist. Repeat or comma-separate.
  --origin <url>                Extra origin to include. Repeat or comma-separate.
  --profile <value>             Shared Chromium profile selector.
  --chrome-profile <value>      Chrome profile selector/path.
  --edge-profile <value>        Edge profile selector/path.
  --firefox-profile <value>     Firefox profile selector/path.
  --safari-cookies-file <path>  Safari Cookies.binarycookies override.
  --chromium-browser <name>     macOS/Linux chrome target: chrome, brave, arc, chromium, dia (Arc and Dia are macOS-only).
  --mode <merge|first>          Browser merge mode. Default: merge.
  --include-expired             Include expired cookies.
  --timeout-ms <ms>             OS helper timeout.
  --debug                       Emit provider debug warnings.
  --inline-file <path>          Inline cookie JSON/base64 file.
  --inline-json <json>          Inline cookie JSON payload.
  --inline-base64 <base64>      Inline cookie base64 payload.
  --version                     Show the installed version.
  -h, --help                    Show this help.
`;
export function parseCliArgs(args) {
    let target;
    const options = { url: "", format: "json" };
    const browserTokens = [];
    const names = [];
    const origins = [];
    for (let i = 0; i < args.length; i += 1) {
        const arg = args[i];
        if (!arg?.trim()) {
            return fail("Domain or URL must not be blank");
        }
        if (arg === "-h" || arg === "--help") {
            return { ok: false, exitCode: 0, message: USAGE, usage: true };
        }
        if (arg === "--version") {
            const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
            return { ok: false, exitCode: 0, message: manifest.version };
        }
        if (arg === "--include-expired") {
            options.includeExpired = true;
            continue;
        }
        if (arg === "--debug") {
            options.debug = true;
            continue;
        }
        if (arg.startsWith("--")) {
            const { name, value, consumedNext } = readOptionValue(args, i);
            if (consumedNext) {
                i += 1;
            }
            if (!value?.trim()) {
                return fail(`Missing value for ${name}`);
            }
            if (name === "--browser" ||
                name === "--browsers" ||
                name === "--name" ||
                name === "--origin") {
                const items = splitList(value);
                if (!items.length) {
                    return fail(`Missing value for ${name}`);
                }
                if (name === "--name") {
                    names.push(...items);
                }
                else if (name === "--origin") {
                    origins.push(...items.map(normalizeUrlInput));
                }
                else {
                    browserTokens.push(...items);
                }
            }
            else if (name === "--format") {
                if (value !== "json" && value !== "header") {
                    return fail(`Invalid --format: ${value}`);
                }
                options.format = value;
            }
            else if (name === "--profile") {
                options.profile = value;
            }
            else if (name === "--chrome-profile") {
                options.chromeProfile = value;
            }
            else if (name === "--edge-profile") {
                options.edgeProfile = value;
            }
            else if (name === "--firefox-profile") {
                options.firefoxProfile = value;
            }
            else if (name === "--safari-cookies-file") {
                options.safariCookiesFile = value;
            }
            else if (name === "--chromium-browser") {
                if (value !== "chrome" &&
                    value !== "brave" &&
                    value !== "arc" &&
                    value !== "chromium" &&
                    value !== "dia") {
                    return fail(`Invalid --chromium-browser: ${value}`);
                }
                options.chromiumBrowser = value;
            }
            else if (name === "--mode") {
                if (value !== "merge" && value !== "first") {
                    return fail(`Invalid --mode: ${value}`);
                }
                options.mode = value;
            }
            else if (name === "--timeout-ms") {
                const parsed = Number(value);
                if (!Number.isInteger(parsed) || parsed <= 0) {
                    return fail(`Invalid --timeout-ms: ${value}`);
                }
                options.timeoutMs = parsed;
            }
            else if (name === "--inline-file") {
                options.inlineCookiesFile = value;
            }
            else if (name === "--inline-json") {
                options.inlineCookiesJson = value;
            }
            else if (name === "--inline-base64") {
                options.inlineCookiesBase64 = value;
            }
            else {
                return fail(`Unknown option: ${name}`);
            }
            continue;
        }
        if (target !== undefined) {
            return fail(`Unexpected argument: ${arg}`);
        }
        target = arg;
    }
    if (!target) {
        return { ok: false, exitCode: 1, message: USAGE, usage: true };
    }
    const browsers = normalizeBrowsers(browserTokens);
    if (browsers instanceof Error) {
        return fail(browsers.message);
    }
    options.url = normalizeUrlInput(target);
    if (browsers) {
        options.browsers = browsers;
    }
    if (names.length) {
        options.names = names;
    }
    if (origins.length) {
        options.origins = origins;
    }
    return { ok: true, options };
}
export async function runCli(args, io = { stdout: process.stdout, stderr: process.stderr }) {
    const parsed = parseCliArgs(args);
    if (!parsed.ok) {
        const stream = parsed.exitCode === 0 || parsed.usage ? io.stdout : io.stderr;
        stream.write(parsed.message.endsWith("\n") ? parsed.message : `${parsed.message}\n`);
        return parsed.exitCode;
    }
    const { format, ...cookieOptions } = parsed.options;
    try {
        const result = await getCookies(cookieOptions);
        for (const warning of result.warnings) {
            io.stderr.write(`warning: ${warning}\n`);
        }
        io.stdout.write(`${formatCookies(result.cookies, format)}\n`);
        return 0;
    }
    catch (error) {
        io.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
        return 1;
    }
}
export function formatCookies(cookies, format) {
    if (format === "header") {
        return `Cookie: ${toCookieHeader(cookies, { dedupeByName: true })}`;
    }
    return JSON.stringify({ cookies }, null, 2);
}
function readOptionValue(args, index) {
    const raw = args[index] ?? "";
    const eq = raw.indexOf("=");
    if (eq !== -1) {
        return { name: raw.slice(0, eq), value: raw.slice(eq + 1), consumedNext: false };
    }
    const value = args[index + 1];
    if (value === undefined || value === "-h" || value.startsWith("--")) {
        return { name: raw, consumedNext: false };
    }
    return { name: raw, value, consumedNext: true };
}
function normalizeUrlInput(input) {
    const trimmed = input.trim();
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
        return trimmed;
    }
    return `https://${trimmed}/`;
}
function splitList(value) {
    return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
}
function normalizeBrowsers(tokens) {
    if (!tokens.length) {
        return undefined;
    }
    const browsers = [];
    for (const token of tokens) {
        const normalized = token.toLowerCase();
        if (normalized !== "chrome" &&
            normalized !== "edge" &&
            normalized !== "firefox" &&
            normalized !== "safari") {
            return new Error(`Invalid --browser: ${token}`);
        }
        if (!browsers.includes(normalized)) {
            browsers.push(normalized);
        }
    }
    return browsers;
}
function fail(message) {
    return { ok: false, exitCode: 1, message };
}
function isCliEntrypoint(argvPath) {
    if (!argvPath) {
        return false;
    }
    try {
        return realpathSync(argvPath) === fileURLToPath(import.meta.url);
    }
    catch {
        return false;
    }
}
if (isCliEntrypoint(process.argv[1])) {
    process.exitCode = await runCli(process.argv.slice(2));
}
//# sourceMappingURL=cli.js.map