# 08. AI Chatbot Evaluation Report

## Evaluation Scope
- Functional conversational intelligence, tool-calling grounding, streaming SSE, prompt injection resistance, fallback resilience, and UI/UX controls.

## Observed Behavior & Status
| Capability | Status | Evidence |
| --- | --- | --- |
| Guest Access Blocked (`401`) | PASS | `tests/ai-integration.test.js` |
| Empty / Invalid Input Rejection (`400`) | PASS | `tests/ai-integration.test.js` |
| Direct Prompt Injection & Key Exfiltration Guard | PASS | `detectPromptInjection` flagged & blocked override/secret queries (`tests/ai-assistant.test.js`, `tests/ai-integration.test.js`) |
| Indirect Prompt Injection via Uploaded Document | PASS | `<UNTRUSTED_DOCUMENT_CONTENT>` fencing + `sanitizeAiOutput` prevented secret/URI leaks (`tests/master-security-api-db.test.js`) |
| SSE Streaming (`meta`, `delta`, `done`) & Persistence | PASS | Verified on `/api/ai/chat/stream` and `/ai-chat` Playwright E2E |
| Cross-User Conversation Isolation (`403`) | PASS | Student B blocked from reading/deleting Student A's conversations (`tests/ai-integration.test.js`) |
| Graceful Fallback on AI Outage / Invalid Key | PASS | When Google Gemini API returned `401`, backend returned real-time EduShare DB search results & verified navigation routes without crashing app |
| Live Gemini LLM Creative Quiz & Reasoning Quality | **BLOCKED** | `.env` `GEMINI_API_KEY` returned `401 API key not valid` from Google Gemini API (`task-383` log); requires valid key to evaluate live LLM prose accuracy |
