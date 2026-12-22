# @steipete/sweet-cookie

Inline-first browser cookie extraction for local tooling (no native addons).

Supports:

- Inline payloads (JSON / base64 / file) — most reliable path.
- Local browser reads (best effort): Chrome, Edge, Firefox, Safari (macOS).
- On macOS, the `chrome` backend checks Chrome and Brave roots by default.
- On Linux, the `chrome` backend checks native and Flatpak Google Chrome roots by default. Set `chromiumBrowser` to target native or container roots for Chromium or Brave.
- Default browser order is `chrome`, `safari`, `firefox` unless `browsers` or env overrides it.

Install:

```bash
npm i @steipete/sweet-cookie
```

## Try it with synthetic data

```bash
npx @steipete/sweet-cookie --help
npx @steipete/sweet-cookie --version
npx @steipete/sweet-cookie example.com --inline-json '[{"name":"theme","value":"blue","domain":"example.com"}]'
```

```ts
import { getCookies } from "@steipete/sweet-cookie";

const { cookies } = await getCookies({
	url: "https://example.com/",
	inlineCookiesJson: '[{"name":"theme","value":"blue","domain":"example.com"}]',
});
console.log(cookies.length); // 1
```

Blank targets, missing or blank option values, and empty filter lists are rejected before source selection. Omit an optional flag to use its default.

An inline source must yield a match to stop the search. An empty or invalid payload can fall through to local browser sources. Only use profiles you own and keep exported values private. The extension masks all values in its preview. Clipboard and file exports contain actual values.

Host-only cookies match exactly one host. Domain cookies remain distinct from host-only cookies during deduplication. Partitioned and container-scoped records are excluded when their isolation cannot be preserved.

See the [usage guide](https://github.com/steipete/sweet-cookie/blob/main/docs/usage.md) for the CLI, library API and platform requirements.
