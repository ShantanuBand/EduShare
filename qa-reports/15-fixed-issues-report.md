# 15. Fixed Issues Report

All 12 code/security/UI defects (`DEF-001` through `DEF-012`) identified during the audit were reproduced, patched minimally, and verified via automated regression tests:

1. **DEF-001 (`commentDelete.js`)**: Updated role check to `["admin", "super_admin"].includes(req.session.userRole)` — verified `super_admin` comment delete returns `200`.
2. **DEF-002 (`discussions.js`)**: Added Zod schemas (`CreateDiscussionSchema`, `CreateDiscussionCommentSchema`), positive integer `:id` validation, and parent discussion existence check (`404`).
3. **DEF-003 (`ratings.js`, `likes.js`)**: Enforced positive integer `:id`, integer `1..5` rating validation, resource existence (`404`), and `approved && !isArchived` access check (`403` for non-owners).
4. **DEF-004 (`bookmarks.js`)**: Enforced `folder.userId === req.user.id` ownership check (`403` on IDOR), resource approval check on bookmarking, and filtered unapproved bookmarks on `GET /`.
5. **DEF-005 & DEF-012 (`auth.js`)**: Added `trimAuthEmail` middleware, `req.session.regenerate` (`bindSession`) on login/register, and `invalidateUserSessions` deleting `user_sessions` rows on `/reset-password` and `/change-password`.
6. **DEF-006 (`app.js`, `files.js`)**: Added `trust proxy`, `CORS_ORIGINS` allowlist check, `cookie.secure: "auto"`, `Cross-Origin-Opener-Policy`, `X-XSS-Protection: 0`, and `401` requirement on unlinked `/api/files/:id`.
7. **DEF-007 (`resources.js`)**: Added cascade cleanup of bookmarks, ratings, comments, likes, recent views, download history, PYQ questions, AI chunks/docs, search index, and unreferenced `files` rows in `DELETE /api/resources/:id`.
8. **DEF-008 (`upload.js`)**: Added zero-byte rejection (`400`) and `path.basename` + regex/length sanitization on uploaded filenames.
9. **DEF-009 (`resourceRequests.js`, `lib/db/src/schema/ai.js`, `migrate.js`)**: Added `upvoted_by` array deduplication (`409` on duplicate upvote) and `request_fulfilled` notifications in `notificationsTable`.
10. **DEF-010 (`colleges.js`)**: Added positive integer `:id` validation (`400`).
11. **DEF-011 (`auth.jsx`, `profile.jsx`, `dashboard.jsx`, `home.jsx`, `upload.jsx`, `bookmarks.jsx`)**: Added `aria-label` and `htmlFor`/`id` attributes to all form inputs, selects, and icon-only buttons; verified `0` violations across all 6 audited pages.
