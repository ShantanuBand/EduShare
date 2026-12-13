# 10. Database Testing Report

## Schema & Migration Verification
- **Tables**: 34 Drizzle PostgreSQL tables in `lib/db/src/schema/*.js` migrated cleanly via `node --env-file=.env ./lib/db/src/migrate.js` (exit code 0).
- **Indexes**: Verified indexes on `resources` (`status, is_archived`, `college_id`, `university_id`, `category_id`, `semester`, `subject_code`, `file_hash`), `ai_conversations`, `ai_messages`, `ai_documents`, `ai_document_chunks`, `resource_requests`, `ai_quiz_attempts`, `ai_usage_logs`, `pyq_questions`, `download_history`, `recent_views`.

## Integrity, Isolation & Cleanup Tests
- **Unique Constraints**: Duplicate user emails rejected cleanly; duplicate `fileHash` uploads rejected with `409 Conflict`; duplicate university names handled with `409`.
- **Cascade Deletion Cleanup (Fixed DEF-007)**: Verified `DELETE /api/resources/:id` deletes linked rows in `bookmarks`, `ratings`, `comments`, `likes`, `recent_views`, `download_history`, `pyq_questions`, `ai_document_chunks`, `ai_documents`, and unreferenced `files` rows — confirmed `0` orphan rows in `tests/master-security-api-db.test.js`.
- **Backup & Restore**: Cloud Neon PostgreSQL connection active; automated local dump/restore procedure was not run in this audit (documented in `18-production-readiness-report.md`).
