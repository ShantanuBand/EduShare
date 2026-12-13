# 17. Remaining Risks and Blockers

1. **Invalid `GEMINI_API_KEY` (Blocker for Live LLM Generation)**:
   - Observed HTTP `401 API key not valid` from Google Gemini API in backend logs (`task-383`).
   - Impact: Live LLM responses, live dense embeddings (`text-embedding-004`), and `/api/ai/quiz/generate` fall back or return 503 until a valid key is placed in `.env`.
2. **Running Local Server Process Sync**:
   - Port `5000` was pre-started outside this session; if it is running compiled `dist/index.cjs` rather than `node --watch-path=./src`, restart it after deploying/building so all `DEF-001`..`DEF-012` fixes take effect on `:5000`.
3. **Cross-Browser Gaps (Host Environment)**:
   - Mozilla Firefox and Apple Safari/WebKit were not installed on the Windows machine (`BLOCKED`).
4. **Dependency Advisories**:
   - `pnpm audit --prod` flagged 5 high / 2 moderate advisories (`zod` `<4.6.6`, transitive `body-parser`), and `pnpm audit` flagged `vitest@3.2.4` (devDependency). Schedule controlled dependency upgrades with full regression rerun.
5. **No Automated Email SMTP / Malware AV Engine**:
   - Password reset tokens are persisted in DB (no SMTP mailer configured); PDF validation checks magic bytes, structure, and embedded `/JavaScript`/`/Launch`, but does not integrate ClamAV/external antivirus scanning.
6. **Frontend Bundle Size**:
   - Vite production JS bundle is `1,349.92 kB` (`380.92 kB` gzip); route-level `React.lazy` code-splitting is recommended to reduce initial load payload.
