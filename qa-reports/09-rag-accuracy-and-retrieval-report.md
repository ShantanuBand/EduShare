# 09. RAG Accuracy & Retrieval Report

## Architecture Verified
- **Document Ingestion**: `validateUploadedDocument` + `ingestUploadedDocument` (`backend/src/services/ai/rag.js`) extracts page-wise text (`.pdf`, `.txt`, `.md`), chunks into 900-char overlapping segments (`150`-char overlap) tagged with `pageNumber`, `chunkIndex`, and `keywords`.
- **Hybrid Search**: `parseNaturalQuery` expands abbreviations (`DBMS`, `OS`, `DSA`, `PYQ`, `SPPU`, etc.), extracts semester/format/sort intent, and `searchApprovedResources` ranks using sparse n-gram/token cosine similarity + metadata + popularity/recency.

## Retrieval & Synchronization Results
- **Real-Time Approval Sync**: Newly created `pending` resources were excluded from `/api/ai/search` and RAG (`accessError: true` / `403` for non-owners); immediately after admin approval (`PUT /api/admin/resources/:id/status`), `syncResourceSearchIndex` + `invalidateSearchCache` made them discoverable (`tests/ai-integration.test.js`).
- **Deletion / Archive Cleanup**: `DELETE /api/resources/:id` removes `ai_document_chunks`, `ai_documents`, and `resource_search_index` entries and invalidates the cache.
- **Citation & Page Reference Grounding**: Uploaded markdown/PDF documents return `[Document • p.N]` citation metadata (`tests/ai-integration.test.js`, `tests/ai-e2e-playwright.mjs`).
- **Dense Embedding Generation**: Best-effort `text-embedding-004` calls require a valid `GEMINI_API_KEY` (currently **BLOCKED** by `401` key); deterministic sparse TF/3-gram vectors and lexical BM25-style ranking executed and passed `100%` of retrieval assertions.
