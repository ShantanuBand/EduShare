# 06. API Testing Report

## Scope
All 111 backend Express route handlers under `/api/*` were inventoried and tested across positive, negative, boundary, invalid-ID, malformed-JSON, rate-limit, RBAC, and concurrency scenarios.

## Verified Status Code Handling
- **200 OK / 201 Created**: Auth login/register, profile, resource CRUD, file inline/attachment serving, search, dashboard, PYQ analysis, AI SSE streaming, resource requests.
- **400 Bad Request**: Zod schema failures, weak passwords, empty prompts/discussions/comments, zero-byte files, extension/MIME mismatch, corrupted PDFs, malformed JSON (`entity.parse.failed` without stack trace), non-integer IDs/ratings.
- **401 Unauthorized**: Unauthenticated access to `/api/auth/me`, `/api/dashboard`, `/api/ai/*`, `/api/resource-requests` POST, unlinked `/api/files/:id`, invalid login, expired/post-logout/post-password-reset sessions.
- **403 Forbidden**: Student accessing `/api/admin/*`, student reading/modifying another user's conversation or bookmark folder, accessing/rating/liking/bookmarking pending or rejected resources, unauthorized resource/request edit/delete, blocked user login.
- **404 Not Found**: Nonexistent resource ID, nonexistent discussion ID, nonexistent conversation/request ID.
- **409 Conflict**: Duplicate email registration (400), duplicate fileHash upload (409), duplicate resource-request upvote (409).
- **429 / SlowDown**: `authLimiter` and `aiLimiter` enforce per-IP and per-user rate limits with standard `RateLimit-*` headers.
