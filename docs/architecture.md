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
