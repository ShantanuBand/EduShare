# 02. Master E2E Testing Checklist

| Module | Checklist Scope | Execution Status |
| --- | --- | --- |
| Registration & Recovery | Valid signup, weak pw, duplicate email, role escalation block, forgot/reset token lifecycle, session invalidation | PASS (SMTP delivery N/A) |
| Login & Session Termination | Valid/invalid login, blocked user 403, rate limiting, session regeneration, logout back-button/route block | PASS |
| Dashboard & Homepage | Auth redirect, dark dimmed theme, counts, countdowns, syllabus tracker, resource requests, EN/मराठी switch | PASS |
| Profile Management | View/edit profile, password change, role escalation block, private email isolation | PASS |
| Resource Upload & Sharing | PDF/PNG upload, zero-byte block, extension mismatch block, >10MB block, corrupted PDF block, filename sanitization, duplicate hash 409 | PASS |
| Resource View, Edit & Delete | In-app PDF preview, download tracking, pending/rejected 403 IDOR block, cascade delete cleanup | PASS |
| Search, Filters & Sorting | Keyword, partial, SQLi resilience, university/branch/sem/category/format filters, semantic AI search | PASS |
| Bookmarks, Ratings, Likes, Comments, Discussions | Folder CRUD, folder IDOR block, integer rating check, pending resource block, super_admin comment delete, discussion validation | PASS |
| Resource Request Workflow | Request create, missing field rejection, duplicate upvote prevention, fulfill notification | PASS |
| AI Chatbot & RAG | Floating launcher, `/ai-chat`, SSE streaming, prompt injection block, PDF/MD RAG citations, cross-user conversation 403, outage isolation | PASS (Live LLM 401 BLOCKED -> Fallback verified) |
| Admin Panel & RBAC | Admin stats, approval/rejection notifications, archive/restore, student `/admin` denial | PASS |
| Cross-Browser & Accessibility | Chrome & Edge verified; 320px–1920px viewports; WCAG 2.2 AA labels/buttons/focus | PASS (Firefox/Safari BLOCKED) |
