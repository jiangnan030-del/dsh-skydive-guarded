# Security

This is an experimental prototype, not a security boundary against malicious websites or local users. Run only with a disposable browser, non-sensitive data, and a human at the daemon terminal. No security audit has been performed.

The loopback daemon uses a random per-session bearer token in `~/.dsh-skydive/session.json`; possession permits observation requests. Action requests still need a local `YES`, but local processes in the same account can access the token. Read access to page data, prompt injection, platform ACLs, clipboard, DNS rebinding, page-side actions and browser vulnerabilities remain risks. Playwright routes constrain origin requests, not arbitrary operating system access.

To report an issue, use the GitHub repository's private security advisory feature when available. Do not post credentials, browser profiles, screenshots or token values in public issues.
