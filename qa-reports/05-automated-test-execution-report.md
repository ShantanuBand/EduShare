# 05. Automated Test Execution Report

## Summary of Executed Automated Suites

| Suite | Command | Passed | Failed | Scope / Notes |
| --- | --- | --- | --- | --- |
| Unit & Component Tests | `node --env-file=.env ./node_modules/vitest/vitest.mjs run tests/unit.test.js tests/ai-assistant.test.js frontend/src/__tests__/components.test.jsx frontend/src/__tests__/ai-components.test.jsx` | 23 | 0 | Run after final edits |
| Baseline API Integration | `node --env-file=.env ./node_modules/vitest/vitest.mjs run tests/api-integration.test.js` | 9 | 0 | Run against `:5000` (85.83s) |
| Master Security, API, DB & Load | `$env:MASTER_API_BASE="http://localhost:5056/api"; node --env-file=.env ./node_modules/vitest/vitest.mjs run tests/master-security-api-db.test.js` | 8 | 0 | Run against patched `:5056` backend after fixes |
| AI API & RAG Integration | `$env:AI_TEST_API_BASE="http://localhost:5056/api"; node --env-file=.env ./node_modules/vitest/vitest.mjs run tests/ai-integration.test.js` | 6 | 0 | Run against `:5056` backend |
| Core Playwright E2E Regression | `pnpm run test:e2e` | 23 | 0 | Run after final edits against `:3000`; `0` console/page/5xx errors |
| AI Playwright E2E | `node --env-file=.env tests/ai-e2e-playwright.mjs` | 9 | 0 | Run after final edits against `:3000`; `0` console/page errors |
| Master Cross-Browser, Viewport, WCAG & Journeys | `node --env-file=.env tests/master-e2e-audit.mjs` | 26 | 1 (harness) | Chrome + Edge + 10 viewports + 7 WCAG + 7 Journeys passed; runtime console check caught the 2 intentional `net::ERR_FAILED` aborts from Journey G's outage simulation |
| Production Build | `pnpm run build` | 2/2 packages | 0 | `backend/dist/index.cjs` (`827ms`) & `frontend/dist/public` (`2.00s`) |

## Screenshots Captured
- `qa-reports/screenshots/chrome-login.png`
- `qa-reports/screenshots/edge-login.png`
- `qa-reports/screenshots/home-desktop.png`
- `qa-reports/screenshots/dashboard.png`
- `qa-reports/screenshots/ai-chat-studio.png`
