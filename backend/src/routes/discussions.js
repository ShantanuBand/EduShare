import { Router } from "express";
import { z } from "zod";
import { db, discussionsTable, discussionCommentsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate.js";

const router = Router();

const CreateDiscussionSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  content: z.string().trim().min(3, "Content must be at least 3 characters").max(5000),
});

const CreateDiscussionCommentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

router.get("/", async (req, res) => {
  try {
    const rawDiscussions = await db
      .select()
      .from(discussionsTable)
      .orderBy(desc(discussionsTable.createdAt));

    const discussions = await Promise.all(
      rawDiscussions.map(async (d) => {
        const u = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, d.authorId)).limit(1);
        return { ...d, authorName: u[0]?.name || "Unknown" };
      }),
    );
    res.json(discussions);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/", requireAuth, validateRequest({ body: CreateDiscussionSchema }), async (req, res) => {
  try {
    const { title, content } = req.body;
    const [discussion] = await db
      .insert(discussionsTable)
      .values({
        title,
        content,
        authorId: req.session.userId,
      })
      .returning();
    res.status(201).json(discussion);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: "Invalid discussion ID" });

    const [discussion] = await db.select().from(discussionsTable).where(eq(discussionsTable.id, id)).limit(1);
    if (!discussion) return res.status(404).json({ message: "Not found" });

    const u = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, discussion.authorId)).limit(1);

    const rawComments = await db
      .select()
      .from(discussionCommentsTable)
      .where(eq(discussionCommentsTable.discussionId, id))
      .orderBy(desc(discussionCommentsTable.createdAt));
    const comments = await Promise.all(
      rawComments.map(async (c) => {
        const cu = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, c.authorId)).limit(1);
        return { ...c, authorName: cu[0]?.name || "Unknown" };
      }),
    );

    res.json({ ...discussion, authorName: u[0]?.name || "Unknown", comments });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/:id/comments", requireAuth, validateRequest({ body: CreateDiscussionCommentSchema }), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: "Invalid discussion ID" });

    const [discussion] = await db
      .select({ id: discussionsTable.id })
      .from(discussionsTable)
      .where(eq(discussionsTable.id, id))
      .limit(1);
    if (!discussion) return res.status(404).json({ message: "Discussion not found" });

    const { content } = req.body;
    const [comment] = await db
      .insert(discussionCommentsTable)
      .values({
        discussionId: id,
        content,
        authorId: req.session.userId,
      })
      .returning();
    res.status(201).json(comment);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
