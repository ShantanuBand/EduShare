# 04. Complete Test Case Document

| Test ID | Module | Feature | Test Type | Priority | Expected Result | Actual Result | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TC-UNIT-01..07 | Utils & Security | Formatters, password rules, URL XSS filter, PYQ parser | Unit | P1 | Helpers validate/parse deterministically | 7/7 passed | PASS | `tests/unit.test.js` |
| TC-AI-U01..09 | AI Security & RAG | Prompt injection detect, fence escape, output redaction, PDF JS reject, NL query parse, chunking | Unit | P0 | Unsafe inputs blocked, chunks preserve pages | 9/9 passed | PASS | `tests/ai-assistant.test.js` |
| TC-UI-C01..07 | React Components | UI elements, ResourceCard, AuthPage, AiMessageContent, AiQuizPanel | Component | P1 | Components render safely and handle clicks | 7/7 passed | PASS | `components.test.jsx`, `ai-components.test.jsx` |
| TC-API-01..31 | Core Platform API | Auth, Upload, Resource CRUD, Admin, Search, Bookmarks, PYQ, Concurrency | Integration | P0 | All 9 suites succeed with HTTP/DB integrity | 9/9 passed (85.8s) | PASS | `tests/api-integration.test.js` |
| TC-AI-INT-01..06 | AI & Request API | Guest 401, injection block, real-time search, SSE stream, user isolation, MD upload, request upvote | Integration | P0 | All 6 suites succeed | 6/6 passed | PASS | `tests/ai-integration.test.js` |
| TC-SEC-01 | Auth & Recovery | Password reset invalidates other active sessions & rejects token reuse | Security | P0 | Old password 401, device2 session 401 | Verified fixed (was 200 -> now 401) | PASS | `master-security-api-db.test.js` |
| TC-SEC-02 | Profile | Role mass assignment ignored, private email omitted on public profile | Security | P0 | Role remains `student`, no email | Passed | PASS | `master-security-api-db.test.js` |
| TC-SEC-03 | Upload & Files | Zero-byte 400, extension mismatch 400, filename sanitized, unlinked file 401 | Security | P0 | All unsafe files rejected; unlinked 401 | Verified fixed (was 200 -> now 401) | PASS | `master-security-api-db.test.js` |
| TC-SEC-04 | Engagement & RBAC | Pending rating/like 403, folder IDOR 403, super_admin comment delete 200, discussion validation | Security | P0 | Unauthorized actions blocked; super_admin works | Verified fixed | PASS | `master-security-api-db.test.js` |
| TC-SEC-05 | Resource Requests | Validation 400, duplicate upvote blocked, fulfill notification created | Functional/Sec | P1 | Upvote stays 1, notification inserted | Verified fixed | PASS | `master-security-api-db.test.js` |
| TC-SEC-06 | CORS, JSON, DB | Untrusted Origin not reflected, malformed JSON 400, resource delete removes orphans | Security/DB | P0 | No CORS reflection, 0 orphan rows | Verified fixed | PASS | `master-security-api-db.test.js` |
| TC-SEC-07 | AI Adversarial | Indirect prompt injection inside `.md` does not leak `GEMINI_API_KEY` or DB URI | Security | P0 | Secrets absent from response | Passed | PASS | `master-security-api-db.test.js` |
| TC-PERF-01 | Load Benchmark | 10, 50, 100 concurrent requests on `/resources` & `/healthz` | Performance | P1 | 0 server 5xx errors | 100% HTTP 200 across 10/50/100 | PASS | `master-security-api-db.test.js` |
| TC-E2E-01..23 | Core Browser E2E | All routes, PDF preview/download, EN/मराठी, upload, admin RBAC, 4 viewports | E2E | P0 | 23/23 passed, 0 console/page/5xx | 23/23 passed | PASS | `tests/e2e-playwright.mjs` |
| TC-AI-E2E-01..09 | AI Browser E2E | Floating FAB, stream, `.md` upload & citation, quiz tab, mobile full-screen, logout | E2E | P0 | 9/9 passed, 0 console/page errors | 9/9 passed | PASS | `tests/ai-e2e-playwright.mjs` |
| TC-AUDIT-CB-01..02 | Cross-Browser | Google Chrome & Microsoft Edge login render | Compatibility | P1 | Both render cleanly | Both PASS | PASS | `tests/master-e2e-audit.mjs` |
| TC-AUDIT-CB-03..04 | Cross-Browser | Firefox & Safari/WebKit | Compatibility | P2 | Browser renders cleanly | Not installed on Windows | BLOCKED | Env discovery |
| TC-AUDIT-VP-01..10 | Responsive | 320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920px overflow check | UI/UX | P1 | `scrollWidth <= innerWidth` | 10/10 passed | PASS | `tests/master-e2e-audit.mjs` |
| TC-AUDIT-A11Y-01..07 | Accessibility | `lang`, `h1`, brokenImg, unnamedBtn, unlabeledInput, keyboard Tab | Accessibility | P1 | 0 violations across 6 pages | Verified fixed (`7/7` PASS) | PASS | `tests/master-e2e-audit.mjs` |
| TC-AI-LLM-LIVE | Live Gemini LLM | Live LLM creative quiz generation & multi-step reasoning | AI Eval | P1 | Gemini API returns 200 JSON/stream | `.env` key returned `401 API key not valid` | BLOCKED | `task-383` log |
