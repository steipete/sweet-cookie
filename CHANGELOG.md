# Changelog

## Unreleased

## 0.6.0 - 2026-12-22

**Highlights:** The CLI now rejects blank inputs before they can broaden a cookie search, and `sweet-cookie --version` prints the installed version.

- Reject blank CLI targets, option values and empty lists before they can silently select default sources or drop filters. Add `--version` to report the installed package version.

## 0.5.1 - 2026-12-21

**Highlights:** Fix macOS Chromium and Edge cookie reads in custom data directories, prevent the extension preview from exposing partial cookie values, and preserve application warning handlers.

- Decrypt macOS Chromium and Edge v11 cookies from custom data directories with their pepper-salted key, preserving v10 cookies and host binding verification. Thanks @privatenumber. (#80)
- Mask the entire value of every cookie in the extension preview, including long values.
- Restore the application's warning handler after concurrent SQLite imports and preserve handlers installed during loading.
- Development: refresh compatible Node and Chrome types, Vite, lint, and formatting tooling while preserving runtime floors.

## 0.5.0 - 2026-12-09

**Highlights:** Export stored-domain subtrees with original cookie scopes and supply caller-owned Chromium Safe Storage resolution on macOS and Linux.

- Add explicit stored-domain subtree export with original cookie scopes preserved and parent domains excluded. Thanks @privatenumber. (#73)
- Add caller-owned in-memory Chromium Safe Storage resolution on macOS and Linux, with per-service identities and explicit fallback/error behavior. Thanks @privatenumber. (#64)

## 0.4.6 - 2026-12-05

**Highlights:** Reliable Chromium and Firefox cookie reads with large origin lists, with host-only cookie scope preserved.

- Fix Chromium and Firefox reads with large origin lists by balancing SQLite host filters, preserving host-only cookie scope. Thanks @privatenumber. (#72)
- Tests: bound Windows DPAPI fixture setup and allow cold PowerShell startup on shared CI runners.
- Development: update Vite, Vitest, Node types, and lint/format tooling while retaining the Node 22 runtime floor.
- Development: refresh Vitest, coverage, lint, and formatting tooling and compatible transitive dependencies without changing the Node runtime floor.

## 0.4.5 - 2026-11-15

**Highlights:** Reliable Firefox cookie expiries and profile selection, verified Chromium host hashes, and consistent helper timeouts; includes dependency security fixes.

- Fix Firefox schema 16+ expiry filtering and preserve persistent-cookie expiries; accept renamed Firefox databases and directories named `cookies.sqlite`. Thanks @privatenumber. (#59, #63, #68, #69)
- Verify Chromium schema 24+ host hashes before returning decrypted cookies, rejecting mismatched and truncated values with warnings. Thanks @privatenumber for the report. (#60)
- Preserve Edge source labels and ignore invalid relative Linux XDG configuration roots. Thanks @SebTardif and @privatenumber. (#61, #65, #66)
- Apply caller-provided helper timeouts to Linux keyring and Windows DPAPI operations. Thanks @privatenumber. (#62, #67)
- Development: refresh Vite, lint, and formatting tooling without changing the Node runtime floor.

- Development: patch Vite and Vitest security advisories and refresh compatible Node/Chrome types and lint tooling while preserving the Node 22 runtime floor. Thanks @dependabot. (#58)
- CI: move macOS tests and builds to the macOS 27 `xcode-27` runner while retaining the Node 22 runtime floor.

- Development: update transitive source-map-js to 1.2.2 to fix a high-severity source-map denial of service and restore the dependency-audit gate.

## 0.4.4 - 2026-09-24

**Highlights:** Reliable Chromium cookie reads on early Node 22 and 24 releases without changing runtime requirements.

### Fixed

- Restore Chromium cookie reads on Node 22 before 22.18 and Node 24 before 24.4 by using the overflow-safe expiry query when the SQLite constructor ignores `readBigInts`. (`#52`, thanks `@Sogl`)

## 0.4.3 - 2026-09-05

**Highlights:** Correct cookie scope and isolation, Dia support on macOS, and improved Linux profile discovery and macOS Keychain selection.

### Fixed

- Preserve host-only cookie scope and exclude partitioned or container-scoped cookies, including opaque CDP partitions, whose isolation cannot be replayed. (`#42`, thanks `@0thernet`)
- Discover Linux Chrome, Chromium, Brave, and Firefox profiles across native, Snap, and Flatpak roots, with Chromium-specific keyring identifiers for `v11` cookies. (`#47`, thanks `@LuisUrrutia`)
- Use the explicitly selected macOS Chromium browser's Keychain entry when a custom profile path does not identify its browser. (`#43`, thanks `@0thernet`)

### Added

- Support the Dia browser on macOS through the `chrome` backend via `chromiumBrowser: "dia"` and `--chromium-browser dia`. (`#40`, thanks `@yoyooyooo`)

### Changed

- Refresh pnpm, Vitest, CI setup, Oxfmt, Oxlint, Node/Chrome development types, and transitive source-map tooling while preserving the supported Node runtime floors.

## 0.4.2 - 2026-08-28

### Fixed

- Fix the Chrome extension setup guide: build first, then load `apps/extension/dist` in Chrome without moving source files. (`#45`, fixes `#41`, thanks `@YOSI-COHEN`)

### Changed

- Clarify installation, CLI usage, browser support, and profile selection in the README and full usage guide. (`#39`)
- Refresh development dependencies and CI tooling, including pnpm, TypeScript, and the test, lint, and build tools. (`#44`)

## 0.4.1 - 2026-08-01

### Changed

- Update the pnpm, Vite, Oxfmt, Oxlint, and type-aware linting toolchain to their latest stable releases.
- Update the repository toolchain to pnpm 11.12 and Node 22.13 or newer for current install hardening.

### Fixed

- Preserve macOS Chromium permission-denied warnings during all-profile discovery so inaccessible profiles are distinguishable from missing databases. (`#37`, thanks `@bunizao`)
- Avoid crashes and fail closed for opaque target URLs such as `file://`, preventing unrelated cookies from being returned. (`#32`, thanks `@devYRPauli`)

## 0.4.0 - 2026-06-11

### Added

- Support selecting multiple browser profiles and all discovered profiles for Chromium, Edge, Firefox, and Safari cookie reads. (`#30`, thanks `@jag-k`)
- Add a dependency-free `sweet-cookie` CLI for extracting local browser cookies by domain or URL, with JSON and `Cookie:` header output. (`#7`, thanks `@kuizuo`)

## 0.3.0 - 2026-05-14

### Fixed

- Enable `node:sqlite` `readBigInts` on Node 22+ so current Chromium cookie
  expiry values do not overflow on the active LTS line. (`#25`, thanks
  `@navarch-orion`)
- Support Firefox 147+ Linux XDG profile roots under
  `$XDG_CONFIG_HOME/mozilla/firefox`, with legacy `~/.mozilla/firefox`
  fallback. (`#28`, thanks `@solomonneas`)
- Warn when Chromium `v20` App-Bound encrypted cookies fail to decrypt instead
  of silently dropping them. (`#24`, thanks `@devskale`)

## 0.2.0 - 2026-03-08

### Fixed

- Add explicit macOS `chromiumBrowser` targeting so callers can pick a specific Chromium-family browser without changing default Chrome behavior. (`#2`, thanks `@ainergiz`)
- Support Brave cookie decryption on Linux and macOS by selecting Brave-specific Safe Storage secrets and profile roots. (`#15`, thanks `@LucasAIBuilder`)
- Respect `timeoutMs` for macOS Chrome Keychain access so slow or interactive prompts can use the caller-provided timeout. (`#9`, thanks `@natustx`)
- Fall back to GNOME `application=` keyring lookups for Chrome and Edge when the legacy `service`/`account` lookup is empty. (`#13`, thanks `@Clausinho`)
- Drop Firefox cookie expiries beyond year 9999 instead of emitting invalid downstream timestamps. (`#22`, thanks `@WinnCook`)
- Cast Chromium `expires_utc` to text on runtimes without `readBigInts` support to avoid `node:sqlite` overflow failures. (`#3`, thanks `@Saik0s`)

## 0.1.0 - 2025-12-28

Initial release.

### Added

- `@steipete/sweet-cookie` library
  - `getCookies(options)` API: best-effort cookie extraction from inline payloads and/or local browsers, returning `{ cookies, warnings }`.
  - `toCookieHeader(cookies, options)` helper: builds an HTTP `Cookie` header string with optional sort + `dedupeByName`.
  - Inline-first flow: inline payloads short-circuit browser reads when they produce any cookies.
  - Inline inputs:
    - `inlineCookiesJson`: accepts `Cookie[]` or `{ cookies: Cookie[] }`.
    - `inlineCookiesBase64`: base64-encoded JSON (same shapes as above).
    - `inlineCookiesFile`: file path; also a heuristic for `*.json` / `*.base64` inputs.
  - Origin filtering:
    - `url` defines the default origin scope.
    - `origins` adds extra origins (OAuth/SSO, multi-domain auth).
    - Host matching supports parent-domain cookies (e.g. `.google.com` for `gemini.google.com`).
  - Cookie filtering and shaping:
    - Optional `names` allowlist.
    - `includeExpired` toggle (default: exclude expired).
    - Emits tool-friendly `Cookie` objects (`name`, `value`, `domain`, `path`, optional `expires`, `secure`, `httpOnly`, `sameSite`, plus `source` metadata).
  - Source behavior controls:
    - `browsers` ordered sources (`chrome`, `edge`, `firefox`, `safari`).
    - `mode`: `merge` (default) to merge across backends, or `first` to return the first backend that yields cookies.
    - Profile selectors:
      - Chromium: `profile`, `chromeProfile`, `edgeProfile` accept profile name, profile dir path, or cookie DB path.
      - Firefox: `firefoxProfile` accepts profile name or dir path (resolves `cookies.sqlite`).
      - Safari: `safariCookiesFile` override (tests/debug).
  - Cross-runtime SQLite support: Node `node:sqlite` (Node >= 22) or `bun:sqlite` (Bun).
  - Robust locked-DB behavior: for Chromium + Firefox providers, copies cookie DB (+ `-wal`/`-shm` when present) to a temp snapshot before reading.
  - Warnings model: providers return non-fatal diagnostics and never include raw cookie values.

- Browser providers (library)
  - Chrome (Chromium cookie DB; modern schemas only)
    - macOS: reads “Chrome Safe Storage” from Keychain via `security`; AES-128-CBC cookie decrypt.
    - Linux: supports v10 (“peanuts”) + v11 (keyring “Safe Storage”); keyring probing via `secret-tool` (GNOME) or `kwallet-query` + `dbus-send` (KDE).
    - Windows: reads “Local State” DPAPI-wrapped master key via PowerShell; AES-256-GCM cookie decrypt (v10/v11/v20).
    - Chromium meta-version support: strips the 32-byte hash prefix from decrypted values when present.
  - Edge (Chromium cookie DB; modern schemas only)
    - macOS: reads “Microsoft Edge Safe Storage” from Keychain via `security`; AES-128-CBC cookie decrypt.
    - Linux: supports v10 (“peanuts”) + v11 (keyring “Safe Storage”) via `secret-tool` or `kwallet-query` + `dbus-send`.
    - Windows: reads “Local State” DPAPI-wrapped master key via PowerShell; AES-256-GCM cookie decrypt (v10/v11/v20).
  - Firefox (cookies.sqlite)
    - macOS/Linux/Windows: reads `cookies.sqlite` via Node/Bun SQLite, with profile discovery and `default-release` preference when present.
  - Safari (Cookies.binarycookies)
    - macOS: parses `Cookies.binarycookies` directly (no WebKit DB dependency), including common container locations.

- Env configuration (library)
  - `SWEET_COOKIE_BROWSERS` / `SWEET_COOKIE_SOURCES`: default browser order (comma/space-separated).
  - `SWEET_COOKIE_MODE`: `merge` or `first`.
  - `SWEET_COOKIE_CHROME_PROFILE`, `SWEET_COOKIE_EDGE_PROFILE`, `SWEET_COOKIE_FIREFOX_PROFILE`.
  - Linux keyrings:
    - `SWEET_COOKIE_LINUX_KEYRING=gnome|kwallet|basic` (or auto-detect).
    - `SWEET_COOKIE_CHROME_SAFE_STORAGE_PASSWORD`, `SWEET_COOKIE_EDGE_SAFE_STORAGE_PASSWORD` overrides.

- `apps/extension` (Chrome MV3 inline cookie exporter)
  - Export UI:
    - Target URL (defaults to active tab URL).
    - Extra origins (multi-line) for multi-domain auth.
    - Cookie allowlist (comma-separated names).
    - Live preview (counts + domains + redacted sample values).
  - Permissions model:
    - Requests optional host permissions at export-time for computed origins.
    - Fails closed with a clear error when permissions are denied.
  - Outputs:
    - Copy JSON to clipboard.
    - Copy base64 (clipboard-friendly).
    - Download JSON file.
    - Payload schema `version: 1` with provenance metadata (`generatedAt`, `source`, `browser`, `targetUrl`, `origins`, `cookies`).
  - Cookie collection:
    - Merges cookies across origins and dedupes by `name|domain|path|storeId`.
    - Maps Chrome cookie fields to Sweet Cookie’s CDP-ish cookie shape and normalizes `sameSite`.
