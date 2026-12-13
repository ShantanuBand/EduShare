import { Router } from "express";
import { db, filesTable, resourcesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/:id", async (req, res) => {
  try {
    const fileId = parseInt(req.params.id, 10);
    if (isNaN(fileId)) return res.status(400).json({ error: "Invalid file ID" });

    // Check access control against any linked resource
    const [linkedResource] = await db
      .select({
        id: resourcesTable.id,
        status: resourcesTable.status,
        isArchived: resourcesTable.isArchived,
        uploaderId: resourcesTable.uploaderId,
      })
      .from(resourcesTable)
      .where(eq(resourcesTable.fileUrl, `/api/files/${fileId}`))
      .limit(1);

    if (linkedResource) {
      const isAuthorizedOwnerOrAdmin =
        req.session?.userId &&
        (req.session.userId === linkedResource.uploaderId ||
          req.session.userRole === "admin" ||
          req.session.userRole === "super_admin");

      if (
        (linkedResource.status !== "approved" || linkedResource.isArchived) &&
        !isAuthorizedOwnerOrAdmin
      ) {
        return res.status(403).json({ error: "Forbidden", message: "Document is not publicly available" });
      }
    } else if (!req.session?.userId) {
      return res.status(401).json({ error: "Unauthorized", message: "Authentication required to access unlinked files" });
    }

    const [file] = await db
      .select()
      .from(filesTable)
      .where(eq(filesTable.id, fileId))
      .limit(1);

    if (!file) {
      return res.status(404).json({ error: "File not found" });
    }

    const match = file.fileData?.match(/^data:([^;]+);base64,(.*)$/);
    if (!match) {
      return res.status(422).json({ error: "Corrupted or invalid file format in database" });
    }

    const mimeType = match[1];
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, "base64");

    if (buffer.length === 0) {
      return res.status(422).json({ error: "File content is empty or corrupted" });
    }

    const safeAsciiName = (file.fileName || "document")
      .replace(/[^\x20-\x7E]/g, "_")
      .replace(/["\\]/g, "_");
    const encodedName = encodeURIComponent(file.fileName || "document");
    const disposition = req.query.download === "1" ? "attachment" : "inline";

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Length", buffer.length);
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename="${safeAsciiName}"; filename*=UTF-8''${encodedName}`,
    );
    res.send(buffer);
  } catch (err) {
    console.error("File serve error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
