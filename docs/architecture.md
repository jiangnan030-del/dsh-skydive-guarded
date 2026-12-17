# Architecture and roadmap

## Implemented

- `src/plugin.mjs`: two Cordis tools using `defineTool`, output is an explicit JSON string.
- `src/client.mjs`: only talks to IPv4 loopback using a session token; does not return the token to the model.
- `src/server.mjs`: bearer authentication, browser-origin rejection, request size bound, cancellation on disconnect.
- `src/core.mjs`: exact allow-origin validation, single-use observation, single in-flight action, terminal approval callback and best-effort page-change checks.
- `src/browser.mjs`: ephemeral Playwright context, default-deny origin routing and browser-only action adapter.
- `bin/skydive-guard.mjs`: interactive daemon; no model tool can provide approval.

## Trust boundaries

Page content is untrusted; the model can propose but cannot approve. The user's terminal is the approval channel. The fingerprint is a conservative hash of URL, DOM and form values, not an atomic transaction. An event after the final check may still change a target. A local malicious same-user process is not isolated from observation. No claims of prompt-injection immunity or comprehensive rollback.

## Deferred work, not implemented

1. Real Harness profile integration tests pinned to compatible releases, with a mock LLM and registered tool dispatch.
2. Native macOS/Windows integration through DSH's existing CUA APIs rather than inventing a parallel desktop driver. Validate window identity, permissions, stale targets and concurrent sessions.
3. Accessibility-first targeting and screenshot handling with masking and explicit consent.
4. Real-time speech input, interruption and accessible approval UI.
5. Stronger out-of-process sandboxing, cross-platform permissions, reproducible builds, threat modeling and external audit.

## Experimental voice / ACP path (0.2)

```text
human → fixed-duration ffmpeg capture → private temporary WAV
      → local whisper-cli → human reviews exact transcript → ACP session/prompt
      → Harness agent (configured model/provider) → streamed text in terminal
```

This is a second independent entrypoint, not a connection to the isolated browser by default. The ACP transport is newline-delimited JSON-RPC over a local child process. The client sends protocol v1 initialize, session/new, prompt and close, and shows standard text updates. A permission request is denied unless the human selects `YES` and an `allow_once` option exists; that gate is only for permission requests ACP actually sends. Unknown requests fail closed. Process stdout is protocol-only; stderr is inherited. There is no network listener in the voice client.

The recorded file and Whisper transcript use a fresh temp directory (private by default on supported Node platforms) and are removed in `finally`; process kill or machine crash can leave files. `spawn` uses argument arrays, not a shell. Transcripts with control characters or exceeding 12,000 characters are rejected so displayed text matches sent text. Captured input or output may include sensitive material; avoid sensitive environments. Session content can be retained and transmitted to the configured model provider.

### Real capability boundaries

Harness upstream's Web profile exposes native Computer Use on macOS/Windows, with its own system and application grant policies. Default ACP does not mount CUA and ACP lacks DSH-specific elicitation. This project does not implement native desktop input or map its browser action gate onto CUA. In particular `cua/operation-prepare` is not a reliable veto for actions (key/text need not wait and listener rejection does not block). Integrating CUA into an ACP profile is not a verified or safe replacement for interactive approval. No claim of per-action native approval is made. See [upstream](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/computer-use.md).

### Validation evidence

- Linux: 14 automated tests including a mock ACP server and fake ffmpeg/Whisper programs; one additional real headless Chromium fixture.
- Harness 0.3.0-rc.3, Node 24.24: actual ACP initialize and session/new; actual plugin installation and configuration composition. No model credentials were used, so a model-to-plugin round trip was not tested.
- Voice terminal smoke test with real ffmpeg synthesized audio, fake Whisper output, a real ACP session and transcript discard; no model prompt was sent.
- No physical microphone, real Whisper model, macOS, Windows, native CUA, or complete voice-to-desktop flow tested. Performance, privacy and security are not independently audited.
