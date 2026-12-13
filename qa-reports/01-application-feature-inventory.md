# 01. Application Feature Inventory

## Technology Stack
- **Frontend**: React 19, Vite 8, Tailwind CSS v4, Wouter, TanStack React Query, Framer Motion, Recharts, React Hook Form + Zod, `react-markdown` + `remark-gfm`, Lucide icons.
- **Backend**: Node.js v20 (`v20.20.1`), Express 5 (`express@5.2.1`), `express-session` + `connect-pg-simple`, `express-rate-limit`, `express-slow-down`, `multer`, `pdf-parse`, `file-type`, `bcryptjs`, `zod`, `@google/genai`.
- **Database**: PostgreSQL (Neon cloud) via Drizzle ORM (`drizzle-orm`) + `pg`.

## Frontend Routes (15 Named + 1 Catch-All in `frontend/src/App.jsx`)
| Route | Page Component | Access Level |
| --- | --- | --- |
| `/login`, `/register` | `AuthPage` | Public |
| `/` | `Home` | Authenticated |
| `/dashboard` | `DashboardPage` | Authenticated |
| `/pyq-analyzer` | `PyqAnalyzerPage` | Authenticated |
| `/resource/:id` | `ResourceDetail` | Authenticated |
| `/upload` | `UploadPage` | Authenticated |
| `/profile` | `ProfilePage` | Authenticated |
| `/bookmarks` | `BookmarksPage` | Authenticated |
| `/admin` | `AdminPage` | Admin / Super Admin |
| `/assignments` | `AssignmentsPage` | Authenticated |
| `/pyq` | `PYQPage` | Authenticated |
| `/important-topics` | `ImportantTopicsPage` | Authenticated |
| `/papers` | `PapersPage` | Authenticated |
| `/ai-chat` | `AiChatPage` | Authenticated |
| `*` | `NotFound` | Public |

## Backend Route Modules (111 Endpoints across `backend/src/routes/`)
- `health.js`: `GET /api/healthz`
- `auth.js`: `POST /register`, `/login`, `/forgot-password`, `/reset-password`, `/change-password`, `/logout`, `GET /me`
- `users.js`: `GET/PUT /profile`, `GET /:id/resources`, `GET /:id/profile`
- `resources.js`: `GET /suggestions`, `GET/POST /`, `GET/PUT/DELETE /:id`, `POST /:id/download`
- `upload.js` & `files.js`: `POST /api/upload`, `GET /api/files/:id`
- `bookmarks.js`: `GET/POST /folders`, `DELETE /folders/:folderId`, `GET /`, `POST/DELETE /:resourceId`, `PUT /:resourceId/folder`
- `comments.js` & `commentDelete.js`: `GET/POST /resources/:id/comments`, `DELETE /comments/:id`
- `ratings.js` & `likes.js`: `POST /resources/:id/rating`, `POST/DELETE /resources/:id/like`
- `discussions.js`: `GET/POST /`, `GET /:id`, `POST /:id/comments`
- `reports.js`: `POST /` (auth), `GET /`, `PUT /:id/status` (admin)
- `notifications.js`: `GET /`, `PUT /read-all`, `PUT /:id/read`
- `colleges.js` & `categories.js`: `GET/POST/PUT/DELETE`
- `academics.js`: `GET /hierarchy` + CRUD for universities, courses, branches, subjects
- `dashboard.js`: `GET /announcements`, `GET /`, `POST /search-history`, `POST/DELETE /countdowns`, `POST/PUT/DELETE /syllabus`
- `pyq.js`: `GET /analysis`, `POST /extract/:resourceId`, `POST/PUT/DELETE /questions`
- `resourceRequests.js`: `GET/POST /`, `POST /:id/upvote`, `PUT/DELETE /:id`
- `admin.js`: `GET /stats`, `GET /users`, `PUT /users/:id/status`, `PUT /users/:id/role`, `GET /resources`, `PUT /resources/:id/status`, `PUT /resources/:id/archive`, `POST /resources/bulk`, `GET/POST/DELETE /announcements`
- `ai.js`: `POST /extract-text`, `GET /documents`, `GET/PUT /preferences`, `GET/POST /conversations`, `GET/PATCH/DELETE /conversations/:id`, `DELETE /conversations/:id/messages`, `POST /chat/stream`, `POST /assist`, `POST /quiz/generate`, `POST /quiz/submit`, `GET /search`, `POST /contributor-assist`, `GET /usage`

## User Roles (`roleEnum`)
- `guest` (unauthenticated)
- `student` (default registered role)
- `contributor` (can extract PYQ questions)
- `admin` (moderation, user status, academic hierarchy, announcements)
- `super_admin` (admin privileges + can manage admin roles/status)
