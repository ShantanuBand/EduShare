import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const resourceStatusEnum = pgEnum("resource_status", [
  "pending",
  "approved",
  "rejected",
]);

export const resourcesTable = pgTable("resources", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  fileSize: integer("file_size").notNull(),
  fileUrl: text("file_url").notNull(),
  fileHash: text("file_hash"),
  subject: text("subject"),
  subjectCode: text("subject_code"),
  course: text("course"),
  branch: text("branch"),
  semester: integer("semester"),
  topic: text("topic"),
  academicYear: integer("academic_year"),
  examYear: integer("exam_year"),
  examType: text("exam_type"),
  tags: text("tags").array().notNull().default([]),
  downloadCount: integer("download_count").notNull().default(0),
  viewCount: integer("view_count").notNull().default(0),
  status: resourceStatusEnum("status").notNull().default("pending"),
  isArchived: boolean("is_archived").notNull().default(false),
  rejectionReason: text("rejection_reason"),
  verifiedBy: integer("verified_by"),
  verifiedAt: timestamp("verified_at"),
  uploaderId: integer("uploader_id").notNull(),
  universityId: integer("university_id"),
  universityName: text("university_name"),
  collegeId: integer("college_id"),
  categoryId: integer("category_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertResourceSchema = createInsertSchema(resourcesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  downloadCount: true,
  viewCount: true,
});
