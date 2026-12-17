# DSH Skydive Guarded

A small, safety-first **browser-control prototype** for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). It is inspired by Skydive, not affiliated with OpenAI or DeepSeek. It is **not** a full Skydive replacement: no desktop control, microphone, voice streaming, screen understanding or autonomous operating-system input is implemented.

## What works

- A Cordis plugin exposes `skydive_observe` and `skydive_act` to the Harness tool registry.
- A separate local daemon runs a **new isolated Chromium browser**. It does not attach to your everyday browser, existing cookies, or your desktop applications.
- The agent can propose navigation, clicks, text entry, and scrolling. **Every action requires a human to type `YES` in the daemon's own terminal.** No model-callable approval, countdown, or automatic override is provided.
- An observation identifier is single-use. A page fingerprint is checked before and after approval; changed pages require a fresh observation. This is a best-effort race reduction, not a guarantee against all page changes or malicious code.
- Network requests are limited to explicitly supplied origins by Playwright routing. This reduces scope but is **not an OS/network sandbox** or a complete defense against untrusted websites.
- Human-readable, bounded page text and element summaries return to the model. Treat page content as untrusted; it cannot authorize actions. Filled text and tool results may be retained in Harness session logs or sent to the selected model provider.

## Architecture

```text
Harness model → skydive_observe / skydive_act → authenticated loopback API
                                                  ↓
                       fresh-observation gate → local terminal YES/deny
                                                  ↓
                     recheck page → isolated Playwright browser → observe again
```

The plugin is a thin adapter following the [Harness tool authoring API](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cookbook/adding-a-tool.md). The approval and browser processes are separate from the model. See [architecture](docs/architecture.md) and [security](SECURITY.md).

## Requirements

- Node.js 20+; Harness `0.3.0-rc.3` (developer-preview API; other versions unverified).
- A local interactive graphical desktop, an interactive terminal, and Playwright's Chromium.
- One or more HTTP(S) origins the user explicitly permits. Sites may load resources from additional origins; those requests are blocked unless separately allowed.

## Quick start from a checkout

1. Clone this repository and install its dependencies. Review source and dependency provenance before running any third-party code.

```bash
git clone https://github.com/jiangnan030-del/dsh-skydive-guarded.git
cd dsh-skydive-guarded
npm install
npx playwright install chromium
```

2. In a **local interactive terminal**, start a disposable browser with the origins you intend to use:

```bash
node bin/skydive-guard.mjs --allow-origin https://example.com
```

Keep this terminal open to inspect and approve every proposed action. Ctrl+C stops the daemon. If an abnormal exit leaves `~/.dsh-skydive/session.json`, verify no session is running and remove that file manually. Do not share it: it contains a local bearer token.

3. In another terminal, install the checkout as a Harness bundle (replace the absolute path):

```bash
dsh plugin --profile skydive add /absolute/path/to/dsh-skydive-guarded
dsh --profile skydive --dump-config
dsh --profile skydive web
```

The package declares `dsh.bundle` and uses prewritten JavaScript, so it does not need a build script. It has not yet been end-to-end tested against an assembled Harness profile; inspect the dump and test with a non-sensitive site. If the CLI version uses different arguments, follow the [upstream profile tutorial](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.md).

4. Ask the agent to inspect the browser and navigate to the approved site. It must obtain a fresh observation before each action; approve or deny the exact proposal in the daemon terminal. Afterwards, request another observation to check the outcome.

## Limits and security

- A click may submit, buy, delete or navigate; the agent cannot reliably classify all side effects. Review **every** proposal and site, not just its label. Approval does not mean the action is safe.
- The daemon prints proposed fill text in your terminal; do not use this prototype for passwords, credentials, payment data or private content. Password, file and hidden fields are rejected, but custom controls and deceptive sites can evade type-based detection.
- The local session file is created with mode 0600 on POSIX. Other processes under the same user account can read it and send requests; the terminal approval still gates actions. Windows ACL behavior has not been verified. The service binds IPv4 loopback only.
- The fingerprint covers current DOM and form values, not canvas pixels, timers, server state, other windows or a change immediately after checking. An approved click can trigger multiple website-side effects. There is no emergency stop for an already dispatched action beyond closing the browser/process.
- No screenshots, OCR, speech, desktop automation, platform-native permission integration, multi-session coordination, automatic recovery, or security audit yet. DOM text and selector quality may be poor on complex pages. `click` requires exactly one visible match; `fill` only allows input/textarea except password/file/hidden.
- Browser route interception restricts network by **origin**, not paths or DNS/IP. Allowed sites can still make requests to their own origin. Localhost, private-network and DNS rebinding isolation are not enforced. Never allow origins you do not trust.

## Development

```bash
npm run check
npm test
```

Unit tests use mocks and a loopback HTTP server. A separate real headless Chromium fixture test (`node --test test/browser.integration.mjs`) was also run locally on Linux; its executable path is environment-specific. Neither test validates a real Harness runtime, macOS/Windows, a graphical approval terminal, or cross-platform behavior. See [architecture](docs/architecture.md) for the implementation map and roadmap.

## License

MIT; Playwright and browser binaries have separate licenses.
