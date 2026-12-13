# 14. Defect Register

| Defect ID | Severity | Module | Summary | Status |
| --- | --- | --- | --- | --- |
| DEF-001 | P1 | `backend/src/routes/commentDelete.js` | `super_admin` denied deleting comments (`403`) | FIXED & VERIFIED |
| DEF-002 | P1 | `backend/src/routes/discussions.js` | Missing validation on discussion/comment creation & parent check | FIXED & VERIFIED |
| DEF-003 | P1 | `backend/src/routes/ratings.js`, `likes.js` | Allowed rating/liking pending resources; non-integer ratings & invalid IDs caused 500/200 | FIXED & VERIFIED |
| DEF-004 | P1 | `backend/src/routes/bookmarks.js` | Folder `folderId` horizontal IDOR; pending resources leaked in bookmarks list | FIXED & VERIFIED |
| DEF-005 | P1 | `backend/src/routes/auth.js` | Existing sessions not invalidated after password reset/change; missing `session.regenerate` | FIXED & VERIFIED |
| DEF-006 | P1 | `backend/src/app.js`, `files.js` | Permissive CORS `origin: true` reflection; unlinked `/api/files/:id` accessible to guests; `trust proxy` missing | FIXED & VERIFIED |
| DEF-007 | P2 | `backend/src/routes/resources.js` | Resource deletion left orphaned bookmarks, ratings, comments, likes, PYQ, AI & file records | FIXED & VERIFIED |
| DEF-008 | P2 | `backend/src/routes/upload.js` | Zero-byte files not explicitly rejected; raw `originalname` stored without `basename` sanitization | FIXED & VERIFIED |
| DEF-009 | P2 | `backend/src/routes/resourceRequests.js` | Duplicate upvotes by same user allowed; request fulfillment did not trigger notification | FIXED & VERIFIED |
| DEF-010 | P2 | `backend/src/routes/colleges.js` | Non-numeric `:id` caused DB 500 instead of 400 | FIXED & VERIFIED |
| DEF-011 | P2 | `frontend/src/pages/{auth,profile,dashboard,home,upload,bookmarks}.jsx` | WCAG 2.2 AA: unlabeled form inputs/selects & unnamed icon buttons | FIXED & VERIFIED |
| DEF-012 | P1 | `backend/src/routes/auth.js` | Leading/trailing whitespace in email caused Zod `.email()` 400 rejection | FIXED & VERIFIED |
| DEF-013 | P1 | `.env` / External AI Config | Configured `GEMINI_API_KEY` returned `401 API key not valid` from Google API | OPEN (External Key) |
| DEF-014 | P2 | Dependencies (`pnpm audit`) | Production deps: 5 high / 2 moderate; Dev deps: `vitest@3.2.4` critical advisory | OPEN (Ops Upgrade) |
