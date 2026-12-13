# EduShare Advanced AI Student Assistant — Architecture & Deployment Guide

## 1. Environment Variables

Configure the following variables in `.env` (see `.env.example`):

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string (Neon / PostgreSQL 15+) |
| `SESSION_SECRET` | Yes | fallback dev key | Session signing secret for `express-session` |
| `GEMINI_API_KEY` | Yes (for live LLM) | — | Server-side Google Gemini API key (never exposed to browser) |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Primary Gemini model used for reasoning & streaming |
| `AI_REQUEST_TIMEOUT_MS` | No | `28000` | Per-request AI timeout in milliseconds |
| `RATE_LIMIT_AI_WINDOW_MS` | No | `900000` | AI rate-limit window (15 min) |
| `RATE_LIMIT_AI_MAX` | No | `120` | Max AI requests per user/window |

## 2. Database Setup & Migrations

Run the idempotent migration script before starting production servers:

```bash
node --env-file=.env ./lib/db/src/migrate.js
```

Tables added for the AI Assistant:
- `ai_conversations`, `ai_messages` (user-scoped conversation persistence)
- `ai_documents`, `ai_document_chunks` (page-aware RAG indexing)
- `resource_search_index` (real-time search metadata & index)
- `resource_requests` (student resource request workflow)
- `ai_quiz_attempts` (interactive quiz grading & feedback)
- `ai_usage_logs` (token & latency monitoring)
- `users.ai_personalization_enabled` (student personalization toggle)

## 3. Build & Production Deployment

```bash
pnpm install
pnpm run build
```

1. **Backend**: Run `node --env-file=.env ./backend/dist/index.cjs` (or `pnpm --filter @workspace/backend start`).
2. **Frontend**: Serve `frontend/dist/public` via reverse proxy (Nginx/Caddy/Vercel) forwarding `/api/*` to the backend port (`5000`), ensuring SSE buffering is disabled (`X-Accel-Buffering: no`) for `/api/ai/chat/stream`.

## 4. Verification Commands

```bash
# Unit, security, and component tests
node --env-file=.env ./node_modules/vitest/vitest.mjs run tests/unit.test.js tests/ai-assistant.test.js frontend/src/__tests__/components.test.jsx frontend/src/__tests__/ai-components.test.jsx

# AI API & Security integration suite
node --env-file=.env ./node_modules/vitest/vitest.mjs run tests/ai-integration.test.js

# Playwright AI E2E suite
node --env-file=.env tests/ai-e2e-playwright.mjs
```
