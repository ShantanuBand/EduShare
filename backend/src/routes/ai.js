import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rate-limit.js";
import { validateRequest } from "../middleware/validate.js";
import {
  db,
  usersTable,
  aiConversationsTable,
  aiMessagesTable,
  aiDocumentsTable,
  aiQuizAttemptsTable,
  aiUsageLogsTable,
} from "@workspace/db";
import { eq, desc, asc, sql } from "drizzle-orm";
import { ingestUploadedDocument } from "../services/ai/rag.js";
import { runAssistantPipeline, generateInteractiveQuiz } from "../services/ai/gemini.js";
import { searchApprovedResources } from "../services/ai/search.js";
import { executeAiTool } from "../services/ai/tools.js";
import { sanitizeUserInput, sanitizeAiOutput } from "../services/ai/security.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const ChatRequestSchema = z.object({
  conversationId: z.coerce.number().int().positive().optional().nullable(),
  prompt: z.string().max(4000).optional().default(""),
  action: z
    .enum(["qa", "summarize", "mcq", "flashcards", "important_topics", "revision_notes", "compare", "study_plan", "quiz"])
    .optional()
    .default("qa"),
  mode: z.string().max(40).optional().default("general"),
  resourceId: z.coerce.number().int().positive().optional().nullable(),
  resourceIds: z.array(z.coerce.number().int().positive()).max(3).optional(),
  documentId: z.coerce.number().int().positive().optional().nullable(),
  documentIds: z.array(z.coerce.number().int().positive()).max(3).optional(),
  fileId: z.coerce.number().int().positive().optional().nullable(),
  directText: z.string().max(60000).optional().nullable(),
  documentTitle: z.string().max(180).optional().nullable(),
  language: z.enum(["en", "mr", "hi"]).optional().default("en"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "model"]),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .optional(),
});

const CreateConversationSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  resourceId: z.coerce.number().int().positive().optional().nullable(),
  language: z.enum(["en", "mr", "hi"]).optional().default("en"),
});

const UpdateConversationSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  personalizationEnabled: z.boolean().optional(),
  language: z.enum(["en", "mr", "hi"]).optional(),
});

const QuizGenerateSchema = z.object({
  topic: z.string().min(1).max(200),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("medium"),
  count: z.coerce.number().int().min(3).max(10).optional().default(5),
  conversationId: z.coerce.number().int().positive().optional().nullable(),
  resourceIds: z.array(z.coerce.number().int().positive()).max(3).optional(),
  documentIds: z.array(z.coerce.number().int().positive()).max(3).optional(),
  directText: z.string().max(40000).optional().nullable(),
});

const QuizSubmitSchema = z.object({
  attemptId: z.coerce.number().int().positive(),
  answers: z.array(z.number().int().min(-1).max(10)),
});

async function getUserPersonalization(userId) {
  const [row] = await db
    .select({ aiPersonalizationEnabled: usersTable.aiPersonalizationEnabled })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  return row?.aiPersonalizationEnabled !== false;
}

async function resolveConversation(userId, conversationId, initialTitle, resourceId, language) {
  if (conversationId) {
    const [existing] = await db
      .select()
      .from(aiConversationsTable)
      .where(eq(aiConversationsTable.id, conversationId))
      .limit(1);
    if (!existing) return { error: "Conversation not found", status: 404 };
    if (existing.userId !== userId) return { error: "Forbidden", status: 403 };
    return { conversation: existing };
  }

  const personalizationEnabled = await getUserPersonalization(userId);
  const title = sanitizeUserInput(initialTitle || "New Study Session", 80) || "New Study Session";
  const [created] = await db
    .insert(aiConversationsTable)
    .values({
      userId,
      title,
      resourceId: resourceId || null,
      personalizationEnabled,
      language: language || "en",
    })
    .returning();
  return { conversation: created };
}

function buildResourceListFromBody(body) {
  const rIds = [...(body.resourceIds || [])];
  if (body.resourceId && !rIds.includes(body.resourceId)) rIds.unshift(body.resourceId);
  const dIds = [...(body.documentIds || [])];
  if (body.documentId && !dIds.includes(body.documentId)) dIds.unshift(body.documentId);
  return { resourceIds: rIds, documentIds: dIds };
}

// ── Document Upload & RAG Indexing (PDF, TXT, MD) ───────────────────────────
router.post(
  "/extract-text",
  requireAuth,
  aiLimiter,
  (req, res, next) => {
    upload.single("file")(req, res, function (err) {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: err.message });
      } else if (err) {
        return res.status(500).json({ error: "Unknown upload error" });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ error: "No file provided" });
      }

      const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;
      const ingested = await ingestUploadedDocument({
        buffer: req.file.buffer,
        fileName: req.file.originalname,
        userId: req.user.id,
        ai,
      });

      res.json({
        documentId: ingested.documentId,
        fileName: ingested.fileName,
        fileType: ingested.fileType,
        pageCount: ingested.pageCount,
        chunkCount: ingested.chunkCount,
        text: ingested.textPreview,
      });
    } catch (err) {
      console.error("AI Document extract error:", err?.message || err);
      const isValidationErr =
        err?.message?.includes("Unsupported") ||
        err?.message?.includes("Invalid") ||
        err?.message?.includes("Security") ||
        err?.message?.includes("Binary") ||
        err?.message?.includes("empty") ||
        err?.message?.includes("extractable");
      res.status(isValidationErr ? 400 : 500).json({ error: err?.message || "Failed to process document" });
    }
  },
);

router.get("/documents", requireAuth, async (req, res) => {
  try {
    const docs = await db
      .select({
        id: aiDocumentsTable.id,
        fileName: aiDocumentsTable.fileName,
        fileType: aiDocumentsTable.fileType,
        pageCount: aiDocumentsTable.pageCount,
        createdAt: aiDocumentsTable.createdAt,
      })
      .from(aiDocumentsTable)
      .where(eq(aiDocumentsTable.userId, req.user.id))
      .orderBy(desc(aiDocumentsTable.createdAt))
      .limit(20);
    res.json(docs);
  } catch (err) {
    console.error("List AI docs error:", err);
    res.status(500).json({ error: "Failed to list documents" });
  }
});

// ── Personalization Preferences ─────────────────────────────────────────────
router.get("/preferences", requireAuth, async (req, res) => {
  try {
    const personalizationEnabled = await getUserPersonalization(req.user.id);
    res.json({ personalizationEnabled });
  } catch {
    res.status(500).json({ error: "Failed to load AI preferences" });
  }
});

router.put("/preferences", requireAuth, async (req, res) => {
  try {
    const enabled = Boolean(req.body?.personalizationEnabled);
    await db
      .update(usersTable)
      .set({ aiPersonalizationEnabled: enabled })
      .where(eq(usersTable.id, req.user.id));
    res.json({ personalizationEnabled: enabled });
  } catch {
    res.status(500).json({ error: "Failed to update AI preferences" });
  }
});

// ── Conversation History Management (Strict User Isolation) ──────────────────
router.get("/conversations", requireAuth, async (req, res) => {
  try {
    const convs = await db
      .select()
      .from(aiConversationsTable)
      .where(eq(aiConversationsTable.userId, req.user.id))
      .orderBy(desc(aiConversationsTable.updatedAt))
      .limit(40);
    res.json(convs);
  } catch (err) {
    console.error("List conversations error:", err);
    res.status(500).json({ error: "Failed to load conversations" });
  }
});

router.post("/conversations", requireAuth, validateRequest({ body: CreateConversationSchema }), async (req, res) => {
  try {
    const personalizationEnabled = await getUserPersonalization(req.user.id);
    const [created] = await db
      .insert(aiConversationsTable)
      .values({
        userId: req.user.id,
        title: sanitizeUserInput(req.body.title || "New Study Session", 120),
        resourceId: req.body.resourceId || null,
        personalizationEnabled,
        language: req.body.language || "en",
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error("Create conversation error:", err);
    res.status(500).json({ error: "Failed to create conversation" });
  }
});

router.get("/conversations/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid conversation ID" });

    const [conv] = await db.select().from(aiConversationsTable).where(eq(aiConversationsTable.id, id)).limit(1);
    if (!conv) return res.status(404).json({ error: "Conversation not found" });
    if (conv.userId !== req.user.id) return res.status(403).json({ error: "Forbidden" });

    const messages = await db
      .select()
      .from(aiMessagesTable)
      .where(eq(aiMessagesTable.conversationId, id))
      .orderBy(asc(aiMessagesTable.createdAt));

    res.json({ conversation: conv, messages });
  } catch (err) {
    console.error("Get conversation error:", err);
    res.status(500).json({ error: "Failed to load conversation" });
  }
});

router.patch("/conversations/:id", requireAuth, validateRequest({ body: UpdateConversationSchema }), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid conversation ID" });
    const [conv] = await db.select().from(aiConversationsTable).where(eq(aiConversationsTable.id, id)).limit(1);
    if (!conv) return res.status(404).json({ error: "Conversation not found" });
    if (conv.userId !== req.user.id) return res.status(403).json({ error: "Forbidden" });

    const [updated] = await db
      .update(aiConversationsTable)
      .set({
        ...(req.body.title ? { title: sanitizeUserInput(req.body.title, 120) } : {}),
        ...(req.body.personalizationEnabled !== undefined ? { personalizationEnabled: req.body.personalizationEnabled } : {}),
        ...(req.body.language ? { language: req.body.language } : {}),
        updatedAt: new Date(),
      })
      .where(eq(aiConversationsTable.id, id))
      .returning();

    res.json(updated);
  } catch {
    res.status(500).json({ error: "Failed to update conversation" });
  }
});

router.delete("/conversations/:id/messages", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [conv] = await db.select().from(aiConversationsTable).where(eq(aiConversationsTable.id, id)).limit(1);
    if (!conv) return res.status(404).json({ error: "Conversation not found" });
    if (conv.userId !== req.user.id) return res.status(403).json({ error: "Forbidden" });

    await db.delete(aiMessagesTable).where(eq(aiMessagesTable.conversationId, id));
    await db.update(aiConversationsTable).set({ updatedAt: new Date() }).where(eq(aiConversationsTable.id, id));
    res.json({ message: "Conversation messages cleared" });
  } catch {
    res.status(500).json({ error: "Failed to clear messages" });
  }
});

router.delete("/conversations/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [conv] = await db.select().from(aiConversationsTable).where(eq(aiConversationsTable.id, id)).limit(1);
    if (!conv) return res.status(404).json({ error: "Conversation not found" });
    if (conv.userId !== req.user.id) return res.status(403).json({ error: "Forbidden" });

    await db.delete(aiMessagesTable).where(eq(aiMessagesTable.conversationId, id));
    await db.delete(aiConversationsTable).where(eq(aiConversationsTable.id, id));
    res.json({ message: "Conversation deleted" });
  } catch {
    res.status(500).json({ error: "Failed to delete conversation" });
  }
});

// ── Streaming AI Chat Endpoint (SSE) ─────────────────────────────────────────
router.post("/chat/stream", requireAuth, aiLimiter, validateRequest({ body: ChatRequestSchema }), async (req, res) => {
  const abortController = new AbortController();
  req.on("close", () => {
    abortController.abort();
  });

  try {
    const body = req.body;
    const { resourceIds, documentIds } = buildResourceListFromBody(body);
    const userPrompt = sanitizeUserInput(body.prompt || "", 4000);

    if (!userPrompt && body.action === "qa") {
      return res.status(400).json({ error: "Validation error", message: "Prompt cannot be empty." });
    }

    const titleSeed = userPrompt ? userPrompt.slice(0, 60) : `${body.action} session`;
    const convResult = await resolveConversation(req.user.id, body.conversationId, titleSeed, resourceIds[0] || null, body.language);
    if (convResult.error) {
      return res.status(convResult.status).json({ error: convResult.error });
    }
    const conversation = convResult.conversation;

    let history = body.history || [];
    if (history.length === 0 && body.conversationId) {
      const priorMsgs = await db
        .select()
        .from(aiMessagesTable)
        .where(eq(aiMessagesTable.conversationId, conversation.id))
        .orderBy(asc(aiMessagesTable.createdAt))
        .limit(16);
      history = priorMsgs.map((m) => ({ role: m.role, content: m.content }));
    }

    const displayUserContent = userPrompt || `Action: ${body.action}`;
    const [savedUserMsg] = await db
      .insert(aiMessagesTable)
      .values({
        conversationId: conversation.id,
        userId: req.user.id,
        role: "user",
        content: displayUserContent,
        metadata: {
          action: body.action,
          resourceIds,
          documentIds,
        },
      })
      .returning();

    if (conversation.title === "New Study Session" && userPrompt) {
      await db
        .update(aiConversationsTable)
        .set({ title: userPrompt.slice(0, 70), updatedAt: new Date() })
        .where(eq(aiConversationsTable.id, conversation.id));
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    const sendEvent = (event, data) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent("meta", { conversationId: conversation.id, userMessageId: savedUserMsg.id });

    const userPersonalization = (await getUserPersonalization(req.user.id)) && conversation.personalizationEnabled;

    const result = await runAssistantPipeline({
      user: req.user,
      prompt: userPrompt,
      action: body.action,
      mode: body.mode,
      history,
      resourceIds,
      documentIds,
      directText: body.directText || "",
      documentTitle: body.documentTitle || "Uploaded Document",
      personalizationEnabled: userPersonalization,
      language: body.language || conversation.language || "en",
      endpoint: "/api/ai/chat/stream",
      abortSignal: abortController.signal,
      onEvent: ({ type, data }) => sendEvent(type, data),
    });

    const finalContent = sanitizeAiOutput(result.response || "");
    const [savedAssistantMsg] = await db
      .insert(aiMessagesTable)
      .values({
        conversationId: conversation.id,
        userId: req.user.id,
        role: "assistant",
        content: finalContent,
        metadata: result.metadata || {},
      })
      .returning();

    await db
      .update(aiConversationsTable)
      .set({ updatedAt: new Date() })
      .where(eq(aiConversationsTable.id, conversation.id));

    sendEvent("done", {
      conversationId: conversation.id,
      messageId: savedAssistantMsg.id,
      metadata: result.metadata,
    });
    res.end();
  } catch (err) {
    console.error("Stream AI error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Server error", message: "Failed to stream AI response" });
    } else if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ message: "Streaming interrupted" })}\n\n`);
      res.end();
    }
  }
});

// ── Backward-Compatible JSON Endpoint (/api/ai/assist) ──────────────────────
router.post("/assist", requireAuth, aiLimiter, validateRequest({ body: ChatRequestSchema }), async (req, res) => {
  try {
    const body = req.body;
    const { resourceIds, documentIds } = buildResourceListFromBody(body);
    const userPrompt = sanitizeUserInput(body.prompt || "", 4000);

    if (!userPrompt && body.action === "qa") {
      return res.status(400).json({ error: "Validation error", message: "Prompt cannot be empty." });
    }

    const personalizationEnabled = await getUserPersonalization(req.user.id);
    const result = await runAssistantPipeline({
      user: req.user,
      prompt: userPrompt,
      action: body.action,
      mode: body.mode,
      history: body.history || [],
      resourceIds,
      documentIds,
      directText: body.directText || "",
      documentTitle: body.documentTitle || "Uploaded Document",
      personalizationEnabled,
      language: body.language || "en",
      endpoint: "/api/ai/assist",
    });

    res.json({
      response: result.response,
      metadata: result.metadata,
    });
  } catch (err) {
    console.error("AI Assist Error:", err);
    res.status(500).json({ message: "Failed to process AI request" });
  }
});

// ── Interactive Quiz Generation & Grading ───────────────────────────────────
router.post("/quiz/generate", requireAuth, aiLimiter, validateRequest({ body: QuizGenerateSchema }), async (req, res) => {
  try {
    const body = req.body;
    const quiz = await generateInteractiveQuiz({
      topic: body.topic,
      resourceIds: body.resourceIds || [],
      documentIds: body.documentIds || [],
      directText: body.directText || "",
      difficulty: body.difficulty,
      count: body.count,
      user: req.user,
    });

    if (!Array.isArray(quiz?.questions) || quiz.questions.length === 0) {
      return res.status(502).json({ error: "AI returned empty quiz" });
    }

    const [attempt] = await db
      .insert(aiQuizAttemptsTable)
      .values({
        userId: req.user.id,
        conversationId: body.conversationId || null,
        subject: sanitizeUserInput(body.topic, 120),
        resourceId: body.resourceIds?.[0] || null,
        questions: quiz.questions,
        total: quiz.questions.length,
      })
      .returning();

    res.status(201).json({
      attemptId: attempt.id,
      title: quiz.title || `${body.topic} Practice Quiz`,
      disclaimer: quiz.disclaimer || "Practice questions are for exam preparation only and are not guaranteed to appear in exams.",
      questions: quiz.questions.map((q, idx) => ({
        id: q.id ?? idx + 1,
        question: q.question,
        options: q.options,
      })),
    });
  } catch (err) {
    console.error("Quiz generate error:", err?.message || err);
    res.status(503).json({ error: "Quiz generation unavailable right now. Please try again shortly." });
  }
});

router.post("/quiz/submit", requireAuth, validateRequest({ body: QuizSubmitSchema }), async (req, res) => {
  try {
    const { attemptId, answers } = req.body;
    const [attempt] = await db
      .select()
      .from(aiQuizAttemptsTable)
      .where(eq(aiQuizAttemptsTable.id, attemptId))
      .limit(1);

    if (!attempt) return res.status(404).json({ error: "Quiz attempt not found" });
    if (attempt.userId !== req.user.id) return res.status(403).json({ error: "Forbidden" });

    const questions = Array.isArray(attempt.questions) ? attempt.questions : [];
    let score = 0;
    const breakdown = questions.map((q, idx) => {
      const selectedIndex = answers[idx] ?? -1;
      const isCorrect = selectedIndex === q.correctIndex;
      if (isCorrect) score += 1;
      return {
        id: q.id ?? idx + 1,
        question: q.question,
        options: q.options,
        selectedIndex,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
    const suggestion =
      pct >= 80
        ? "Strong grasp of these concepts! Try harder difficulty or review previous year papers for timed practice."
        : pct >= 50
          ? "Good foundation, with room to strengthen weak areas. Review the explanations for missed questions and revisit summary notes."
          : "Focus on core definitions first. Summarize the source notes or ask the tutor to explain each missed concept step by step.";

    const feedback = { percentage: pct, suggestion, breakdown };

    await db
      .update(aiQuizAttemptsTable)
      .set({ userAnswers: answers, score, total: questions.length, feedback })
      .where(eq(aiQuizAttemptsTable.id, attemptId));

    res.json({
      attemptId,
      score,
      total: questions.length,
      percentage: pct,
      suggestion,
      breakdown,
    });
  } catch (err) {
    console.error("Quiz submit error:", err);
    res.status(500).json({ error: "Failed to grade quiz" });
  }
});

// ── Semantic Search Direct Endpoint ─────────────────────────────────────────
router.get("/search", requireAuth, aiLimiter, async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? sanitizeUserInput(req.query.q, 240) : "";
    const personalizationEnabled = await getUserPersonalization(req.user.id);
    const result = await searchApprovedResources({
      query: q,
      semester: req.query.semester ? Number(req.query.semester) : null,
      branch: typeof req.query.branch === "string" ? req.query.branch : null,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 8,
      userProfile: personalizationEnabled ? req.user : null,
    });
    res.json(result);
  } catch (err) {
    console.error("AI semantic search error:", err);
    res.status(500).json({ error: "Failed to search resources" });
  }
});

// ── Contributor Metadata & Duplicate Helper ─────────────────────────────────
router.post("/contributor-assist", requireAuth, aiLimiter, async (req, res) => {
  try {
    const { title, subject, semester, branch, notesSummary } = req.body || {};
    const toolData = await executeAiTool(
      "assist_contributor_upload",
      { title: title || subject || "Study Notes", subject, semester, branch, notesSummary },
      { user: req.user, personalizationEnabled: true, collector: null },
    );

    let aiSuggestions = null;
    if (process.env.GEMINI_API_KEY && (title || notesSummary || subject)) {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const catNames = toolData.availableCategories.map((c) => `${c.id}:${c.name}`).join(", ");
        const prompt = `Suggest clean academic metadata for a student upload on EduShare.
Input Title: "${sanitizeUserInput(title || "", 160)}"
Subject: "${sanitizeUserInput(subject || "", 100)}"
Semester: "${semester || ""}"
Branch: "${sanitizeUserInput(branch || "", 100)}"
Notes Summary: "${sanitizeUserInput(notesSummary || "", 400)}"
Categories: ${catNames}

Return ONLY valid JSON:
{
  "suggestedTitle": "Clear academic title",
  "suggestedDescription": "2-sentence helpful description for students",
  "suggestedCategoryId": 1,
  "suggestedTags": ["tag1", "tag2", "tag3"],
  "suggestedSubject": "Standardized subject name",
  "suggestedSemester": 4
}`;
        const resp = await ai.models.generateContent({
          model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          config: { temperature: 0.25, responseMimeType: "application/json" },
        });
        aiSuggestions = JSON.parse(resp.text || "{}");
      } catch {}
    }

    res.json({
      potentialDuplicates: toolData.potentialDuplicates,
      matchingSubjects: toolData.matchingSubjects,
      suggestions: aiSuggestions || {
        suggestedTitle: title ? `${title.trim()} — Study Notes` : "Complete Lecture Notes",
        suggestedDescription: notesSummary || `Structured study material covering ${subject || "key syllabus topics"}.`,
        suggestedCategoryId: 1,
        suggestedTags: [subject, branch, semester ? `sem-${semester}` : null].filter(Boolean),
        suggestedSubject: subject || "",
        suggestedSemester: semester ? Number(semester) : null,
      },
    });
  } catch (err) {
    console.error("Contributor assist error:", err);
    res.status(500).json({ error: "Failed to generate contributor suggestions" });
  }
});

// ── API Usage & Monitoring ──────────────────────────────────────────────────
router.get("/usage", requireAuth, async (req, res) => {
  try {
    const isAdmin = req.user.role === "admin" || req.user.role === "super_admin";
    const whereClause = isAdmin ? undefined : eq(aiUsageLogsTable.userId, req.user.id);

    const [{ totalCalls, totalIn, totalOut, avgLatency }] = await db
      .select({
        totalCalls: sql`count(*)`,
        totalIn: sql`coalesce(sum(input_tokens), 0)`,
        totalOut: sql`coalesce(sum(output_tokens), 0)`,
        avgLatency: sql`coalesce(round(avg(latency_ms)), 0)`,
      })
      .from(aiUsageLogsTable)
      .where(whereClause);

    res.json({
      scope: isAdmin ? "platform" : "user",
      totalCalls: Number(totalCalls),
      inputTokens: Number(totalIn),
      outputTokens: Number(totalOut),
      avgLatencyMs: Number(avgLatency),
    });
  } catch {
    res.status(500).json({ error: "Failed to load AI usage metrics" });
  }
});

export default router;
