import crypto from "node:crypto";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import pdfParse from "pdf-parse";
import { requireAuth } from "../middleware/auth.js";
import { db, filesTable, resourcesTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";

const router = Router();

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB limit

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

router.post(
  "/",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, function (err) {
      if (err instanceof multer.MulterError) {
        req.resume();
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ error: "File too large. Maximum size is 10MB." });
        }
        return res.status(400).json({ error: err.message });
      } else if (err) {
        req.resume();
        return res.status(500).json({ error: "Unknown upload error" });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file || !req.file.buffer || req.file.size === 0 || req.file.buffer.length === 0) {
        return res.status(400).json({ error: "No valid file content uploaded (zero-byte files are rejected)." });
      }

      const rawBaseName = path.basename(String(req.file.originalname || "document"));
      const safeOriginalName = rawBaseName.replace(/[\x00-\x1F\x7F<>:"/\\|?*]+/g, "_").slice(0, 180) || "document";

      const { fileTypeFromBuffer } = await import("file-type");
      const type = await fileTypeFromBuffer(req.file.buffer);
      const allowedMimeTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

      if (!type || !allowedMimeTypes.includes(type.mime)) {
        return res.status(400).json({
          error: "Invalid file type. Only valid PDF and image (PNG/JPG/WEBP) files are allowed.",
        });
      }

      // Validate PDF structure to reject corrupted or disguised PDFs
      if (type.mime === "application/pdf") {
        const header = req.file.buffer.subarray(0, 5).toString("ascii");
        if (header !== "%PDF-") {
          return res.status(400).json({ error: "Corrupted or invalid PDF header." });
        }
        try {
          await pdfParse(req.file.buffer);
        } catch {
          return res.status(400).json({ error: "Corrupted PDF file. Please upload a valid PDF." });
        }
      }

      const fileHash = crypto.createHash("sha256").update(req.file.buffer).digest("hex");

      // Check for duplicate existing resource
      const [duplicate] = await db
        .select({ id: resourcesTable.id, title: resourcesTable.title, status: resourcesTable.status })
        .from(resourcesTable)
        .where(and(eq(resourcesTable.fileHash, fileHash), eq(resourcesTable.isArchived, false)))
        .limit(1);

      const fileData = `data:${type.mime};base64,${req.file.buffer.toString("base64")}`;

      const [insertedFile] = await db
        .insert(filesTable)
        .values({
          fileName: safeOriginalName,
          fileType: type.mime,
          fileSize: req.file.size,
          fileData,
        })
        .returning();

      const fileUrl = `/api/files/${insertedFile.id}`;

      res.status(200).json({
        url: fileUrl,
        fileName: safeOriginalName,
        fileSize: req.file.size,
        fileType: type.mime,
        fileHash,
        duplicateResource: duplicate || null,
      });
    } catch (err) {
      console.error("Upload error:", err);
      res.status(500).json({ error: "Upload failed" });
    }
  },
);

export default router;
