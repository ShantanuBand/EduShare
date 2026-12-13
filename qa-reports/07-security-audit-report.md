# 07. Security Audit Report (OWASP Top 10 / API Security Top 10 / ASVS)

## 1. Security Controls Verified
- **Broken Access Control (API1 / A01)**: Server-side `requireAuth`, `requireAdmin`, `requireSuperAdmin`, resource ownership checks, conversation isolation (`403`), bookmark folder IDOR prevention (`403`), and unlinked `/api/files/:id` authentication (`401`).
- **Cryptographic Failures & Secret Hygiene (A02)**: `bcryptjs` (cost 10) password hashing, SHA-256 hashed password reset tokens with 15-min expiry and one-time `usedAt`, `passwordHash` omitted from all API responses, AI output secret redaction (`sanitizeAiOutput`).
- **Injection & XSS (A03)**: Parameterized Drizzle ORM queries (verified resilient against `' OR '1'='1` SQLi), Zod request validation, `isSafeFileUrl` / `isSafeActionUrl` blocking `javascript:` / `data:` / `//` protocol-relative URLs, ReactMarkdown rendering without `dangerouslySetInnerHTML`, `Content-Security-Policy: default-src 'none'; sandbox` on served files.
- **Session & Auth Hardening (A07)**: `httpOnly` session cookies (`sameSite: "lax"`, `secure: "auto"`), `req.session.regenerate` on login/register against session fixation, session revocation across devices on password reset/change, exponential slowDown + rate limiting on auth & AI endpoints.
- **Security Headers & CORS (A05)**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `x-powered-by` disabled, CORS restricted to allowlisted `CORS_ORIGINS` (arbitrary untrusted origins not reflected).
- **File Upload Hardening**: Magic-byte validation (`file-type`), `%PDF-` header & `pdf-parse` structure check, active-content scan rejecting `/Launch`, `/JavaScript`, `/JS` PDFs, zero-byte rejection, `path.basename` + character sanitization on filenames.

## 2. Dependency Vulnerability Audit (`pnpm audit`)
- **Production dependencies (`pnpm audit --prod`)**: `0 critical`, `5 high`, `2 moderate`, `0 low` (e.g., `zod` advisory GHSA-mrhx-c7xc-m3w5 `<4.6.6`, transitive `body-parser` advisory).
- **All dependencies incl. dev (`pnpm audit`)**: `4 critical`, `15 high`, `21 moderate`, `6 low` (e.g., devDependency `vitest@3.2.4` GHSA-5xrq-8626-4rwp affecting Vitest UI server if exposed on Windows).

## 3. Limitations & Residual Risk
- External OWASP ZAP scanner was not installed in this environment; checks were executed via automated Vitest OWASP integration/adversarial suites and manual static code audit.
- No software is unhackable; production deployments must enforce HTTPS termination, configure `CORS_ORIGINS`, set `COOKIE_SECURE=true` if behind non-standard proxies, and schedule dependency upgrades (`vitest >= 3.2.6`, `zod`).
