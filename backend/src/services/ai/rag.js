import crypto from "node:crypto";
import {
  db,
  aiDocumentsTable,
  aiDocumentChunksTable,
  resourcesTable,
  filesTable,
} from "@workspace/db";
import { eq, and, asc, inArray } from "drizzle-orm";
import { validateUploadedDocument } from "./security.js";
import { buildSparseVector, cosineSparse, cosineDense, tokenize } from "./search.js";

const CHUNK_SIZE = 900;
const CHUNK_OVERLAP = 150;

/**
 * Split page-wise text into overlapping semantic chunks preserving page numbers.
 */
export function chunkDocumentPages(pages) {
  const chunks = [];
  let chunkIndex = 0;

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const pageNumber = pIdx + 1;
    const rawPage = String(pages[pIdx] || "").replace(/\s+/g, " ").trim();
    if (!rawPage) continue;

    if (rawPage.length <= CHUNK_SIZE) {
      const kws = [...new Set(tokenize(rawPage))].slice(0, 20);
      chunks.push({ chunkIndex: chunkIndex++, pageNumber, content: rawPage, keywords: kws });
      continue;
    }

    let start = 0;
    while (start < rawPage.length) {
      let end = Math.min(start + CHUNK_SIZE, rawPage.length);
      if (end < rawPage.length) {
        const lastPeriod = rawPage.lastIndexOf(". ", end);
        const lastSpace = rawPage.lastIndexOf(" ", end);
        if (lastPeriod > start + CHUNK_SIZE * 0.5) end = lastPeriod + 1;
        else if (lastSpace > start + CHUNK_SIZE * 0.5) end = lastSpace;
      }
      const slice = rawPage.slice(start, end).trim();
      if (slice.length > 20) {
        const kws = [...new Set(tokenize(slice))].slice(0, 20);
        chunks.push({ chunkIndex: chunkIndex++, pageNumber, content: slice, keywords: kws });
      }
      if (end >= rawPage.length) break;
      start = Math.max(end - CHUNK_OVERLAP, start + 1);
    }
  }

  return chunks;
}

/**
 * Optional Gemini embedding helper (best-effort; falls back cleanly to sparse vector).
 */
async function generateEmbeddingsBatch(ai, texts) {
  if (!ai || !Array.isArray(texts) || texts.length === 0) return null;
  try {
    const slice = texts.slice(0, 20);
    const results = [];
    for (const text of slice) {
      const res = await Promise.race([
        ai.models.embedContent({
          model: "text-embedding-004",
          contents: text.slice(0, 2000),
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("embed timeout")), 4500)),
      ]);
      const values = res?.embeddings?.[0]?.values || res?.embedding?.values || null;
      results.push(Array.isArray(values) ? values : null);
    }
    return results;
  } catch {
    return null;
  }
}

/**
 * Ingest an uploaded buffer (PDF/TXT/MD) for a user, storing document + chunks.
 */
export async function ingestUploadedDocument({ buffer, fileName, userId, ai = null }) {
  const validated = await validateUploadedDocument(buffer, fileName);
  const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");

  // Reuse if same user already indexed identical fileHash
  const [existing] = await db
    .select()
    .from(aiDocumentsTable)
    .where(and(eq(aiDocumentsTable.userId, userId), eq(aiDocumentsTable.fileHash, fileHash)))
    .limit(1);

  if (existing) {
    return {
      documentId: existing.id,
      fileName: existing.fileName,
      fileType: existing.fileType,
      pageCount: existing.pageCount,
      textPreview: existing.extractedText.slice(0, 400),
      reused: true,
    };
  }

  const [doc] = await db
    .insert(aiDocumentsTable)
    .values({
      userId,
      resourceId: null,
      fileName,
      fileType: validated.mimeType,
      fileHash,
      pageCount: validated.pageCount,
      extractedText: validated.fullText.slice(0, 250000),
    })
    .returning();

  const chunks = chunkDocumentPages(validated.pages);
  const embeddings = ai ? await generateEmbeddingsBatch(ai, chunks.map((c) => c.content)) : null;

  if (chunks.length > 0) {
    await db.insert(aiDocumentChunksTable).values(
      chunks.map((c, idx) => ({
        documentId: doc.id,
        resourceId: null,
        chunkIndex: c.chunkIndex,
        pageNumber: c.pageNumber,
        content: c.content,
        keywords: c.keywords,
        embedding: embeddings?.[idx] || null,
      })),
    );
  }

  return {
    documentId: doc.id,
    fileName: doc.fileName,
    fileType: doc.fileType,
    pageCount: doc.pageCount,
    chunkCount: chunks.length,
    textPreview: validated.fullText.slice(0, 400),
    reused: false,
  };
}

/**
 * Ensure an authorized EduShare resource is indexed into ai_documents & ai_document_chunks.
 * Enforces resource-level access control!
 */
export async function ensureResourceDocumentIndexed({ resourceId, user, ai = null }) {
  const id = Number(resourceId);
  if (!id || isNaN(id)) return { error: "Invalid resource ID", status: 400 };

  const [resource] = await db
    .select()
    .from(resourcesTable)
    .where(eq(resourcesTable.id, id))
    .limit(1);

  if (!resource) {
    return { error: "Resource not found", status: 404 };
  }

  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const isOwner = user?.id && resource.uploaderId === user.id;
  if ((resource.status !== "approved" || resource.isArchived) && !isAdmin && !isOwner) {
    return { error: "You are not authorized to access this resource.", status: 403 };
  }

  const [existingDoc] = await db
    .select()
    .from(aiDocumentsTable)
    .where(eq(aiDocumentsTable.resourceId, id))
    .limit(1);

  if (existingDoc) {
    return { document: existingDoc, resource };
  }

  // Try extracting file from /api/files/:fileId
  let pages = [];
  let fullText = "";

  if (resource.fileUrl && resource.fileUrl.includes("/api/files/")) {
    const fileId = parseInt(resource.fileUrl.split("/api/files/")[1], 10);
    if (!isNaN(fileId)) {
      const [fileRecord] = await db.select().from(filesTable).where(eq(filesTable.id, fileId)).limit(1);
      if (fileRecord?.fileData) {
        const b64 = fileRecord.fileData.split(",")[1];
        if (b64) {
          const buffer = Buffer.from(b64, "base64");
          try {
            const parsed = await validateUploadedDocument(buffer, fileRecord.fileName || resource.fileName);
            pages = parsed.pages;
            fullText = parsed.fullText;
          } catch (err) {
            // Fall back to metadata description if PDF is image-only or non-PDF
            fullText = [
              `Title: ${resource.title}`,
              resource.subject ? `Subject: ${resource.subject}` : "",
              resource.description ? `Description: ${resource.description}` : "",
              `Note: Full text extraction unavailable (${err.message}).`,
            ]
              .filter(Boolean)
              .join("\n");
            pages = [fullText];
          }
        }
      }
    }
  }

  if (!fullText) {
    fullText = [
      `Title: ${resource.title}`,
      resource.subject ? `Subject: ${resource.subject}` : "",
      resource.topic ? `Topic: ${resource.topic}` : "",
      resource.description ? `Description: ${resource.description}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    pages = [fullText];
  }

  const fileHash = resource.fileHash || crypto.createHash("sha256").update(fullText).digest("hex");

  const [doc] = await db
    .insert(aiDocumentsTable)
    .values({
      userId: null,
      resourceId: resource.id,
      fileName: resource.fileName || resource.title,
      fileType: resource.fileType || "PDF",
      fileHash,
      pageCount: pages.length || 1,
      extractedText: fullText.slice(0, 250000),
    })
    .returning();

  const chunks = chunkDocumentPages(pages);
  const embeddings = ai ? await generateEmbeddingsBatch(ai, chunks.map((c) => c.content)) : null;

  if (chunks.length > 0) {
    await db.insert(aiDocumentChunksTable).values(
      chunks.map((c, idx) => ({
        documentId: doc.id,
        resourceId: resource.id,
        chunkIndex: c.chunkIndex,
        pageNumber: c.pageNumber,
        content: c.content,
        keywords: c.keywords,
        embedding: embeddings?.[idx] || null,
      })),
    );
  }

  return { document: doc, resource };
}

/**
 * Retrieve top-K relevant document chunks across selected documentIds, resourceIds, or ad-hoc directText.
 * Enforces ownership on user-uploaded ai_documents and approval/ownership on resources!
 */
export async function retrieveRelevantChunks({
  query,
  user,
  resourceIds = [],
  documentIds = [],
  directText = "",
  documentTitle = "Uploaded Document",
  topK = 8,
  ai = null,
}) {
  const docs = [];
  const errors = [];

  for (const rId of [...new Set(resourceIds.map(Number).filter((n) => !isNaN(n) && n > 0))].slice(0, 3)) {
    const res = await ensureResourceDocumentIndexed({ resourceId: rId, user, ai });
    if (res.error) {
      errors.push({ resourceId: rId, error: res.error, status: res.status });
    } else if (res.document) {
      docs.push({
        document: res.document,
        title: res.resource.title,
        resourceId: res.resource.id,
        viewUrl: `/resource/${res.resource.id}`,
      });
    }
  }

  const cleanDocIds = [...new Set(documentIds.map(Number).filter((n) => !isNaN(n) && n > 0))].slice(0, 3);
  if (cleanDocIds.length > 0) {
    const foundDocs = await db.select().from(aiDocumentsTable).where(inArray(aiDocumentsTable.id, cleanDocIds));
    for (const d of foundDocs) {
      if (d.userId && d.userId !== user?.id) {
        errors.push({ documentId: d.id, error: "Unauthorized document access", status: 403 });
        continue;
      }
      if (!docs.some((x) => x.document.id === d.id)) {
        docs.push({
          document: d,
          title: d.fileName,
          resourceId: d.resourceId || null,
          viewUrl: d.resourceId ? `/resource/${d.resourceId}` : null,
        });
      }
    }
  }

  const candidateChunks = [];

  if (docs.length > 0) {
    const docIdList = docs.map((d) => d.document.id);
    const metaByDocId = Object.fromEntries(docs.map((d) => [d.document.id, d]));
    const rows = await db
      .select()
      .from(aiDocumentChunksTable)
      .where(inArray(aiDocumentChunksTable.documentId, docIdList))
      .orderBy(asc(aiDocumentChunksTable.documentId), asc(aiDocumentChunksTable.chunkIndex));

    for (const r of rows) {
      const meta = metaByDocId[r.documentId];
      candidateChunks.push({
        documentId: r.documentId,
        documentTitle: meta?.title || "Document",
        resourceId: meta?.resourceId || null,
        viewUrl: meta?.viewUrl || null,
        pageNumber: r.pageNumber,
        chunkIndex: r.chunkIndex,
        content: r.content,
        embedding: r.embedding,
      });
    }
  }

  // Support directText passed inline (e.g. legacy callers or unsaved snippet)
  if (directText && typeof directText === "string" && candidateChunks.length === 0) {
    const virtualPages = [];
    for (let i = 0; i < directText.length; i += 2500) {
      virtualPages.push(directText.slice(i, i + 2500));
    }
    const inlineChunks = chunkDocumentPages(virtualPages);
    for (const c of inlineChunks) {
      candidateChunks.push({
        documentId: null,
        documentTitle,
        resourceId: null,
        viewUrl: null,
        pageNumber: c.pageNumber,
        chunkIndex: c.chunkIndex,
        content: c.content,
        embedding: null,
      });
    }
  }

  if (candidateChunks.length === 0) {
    return { chunks: [], docs, errors };
  }

  // If summary/overview/broad action or small doc, include leading & evenly spaced chunks + top similarity hits
  const qVec = buildSparseVector(query || "");
  let qDense = null;
  if (ai && candidateChunks.some((c) => Array.isArray(c.embedding))) {
    const resEmb = await generateEmbeddingsBatch(ai, [query || "summary overview key topics"]);
    qDense = resEmb?.[0] || null;
  }

  const scored = candidateChunks.map((chunk) => {
    const sparseScore = qVec.size > 0 ? cosineSparse(qVec, buildSparseVector(chunk.content)) : 0;
    const denseScore = qDense && chunk.embedding ? cosineDense(qDense, chunk.embedding) : 0;
    const positionalBoost = chunk.chunkIndex === 0 ? 0.08 : 0;
    return {
      ...chunk,
      score: denseScore * 0.65 + sparseScore * 0.85 + positionalBoost,
    };
  });

  // Ensure balanced coverage across multiple docs when comparing
  const perDocLimit = docs.length > 1 ? Math.max(Math.floor(topK / docs.length), 3) : topK;
  const selected = [];
  const usedKeys = new Set();

  if (docs.length > 1) {
    for (const d of docs) {
      const docChunks = scored
        .filter((c) => c.documentId === d.document.id)
        .sort((a, b) => b.score - a.score)
        .slice(0, perDocLimit);
      for (const c of docChunks) {
        const key = `${c.documentId}-${c.chunkIndex}`;
        if (!usedKeys.has(key)) {
          usedKeys.add(key);
          selected.push(c);
        }
      }
    }
  }

  // Fill remaining slots by overall score
  const remaining = scored.sort((a, b) => b.score - a.score);
  for (const c of remaining) {
    if (selected.length >= topK) break;
    const key = `${c.documentId}-${c.chunkIndex}`;
    if (!usedKeys.has(key)) {
      usedKeys.add(key);
      selected.push(c);
    }
  }

  // Sort final selected chunks in natural reading order per document
  selected.sort((a, b) => (a.documentId || 0) - (b.documentId || 0) || a.chunkIndex - b.chunkIndex);

  return {
    chunks: selected.map(({ embedding, ...clean }) => clean),
    docs: docs.map((d) => ({
      documentId: d.document.id,
      title: d.title,
      resourceId: d.resourceId,
      pageCount: d.document.pageCount,
      viewUrl: d.viewUrl,
    })),
    errors,
  };
}
