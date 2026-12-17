# Security

This is an experimental prototype, not a security boundary against malicious websites or local users. Run only with a disposable browser, non-sensitive data, and a human at the daemon terminal. No security audit has been performed.

The loopback daemon uses a random per-session bearer token in `~/.dsh-skydive/session.json`; possession permits observation requests. Action requests still need a local `YES`, but local processes in the same account can access the token. Read access to page data, prompt injection, platform ACLs, clipboard, DNS rebinding, page-side actions and browser vulnerabilities remain risks. Playwright routes constrain origin requests, not arbitrary operating system access.

To report an issue, use the GitHub repository's private security advisory feature when available. Do not post credentials, browser profiles, screenshots or token values in public issues.

The experimental voice client records audio to temporary disk files and displays the transcript and ACP permission details in a local terminal. The transcript is sent only after `YES`, but it may be stored by Harness or sent to a remote model. Normal cleanup does not cover crashes or forced termination. Never use shared terminals for sensitive information. ACP approval is not a universal veto over desktop actions; Harness CUA has separate application/system permissions and is not connected to the browser daemon's per-action gate. Native CUA, actual microphone/Whisper integration, and the overall system have not been security audited.
