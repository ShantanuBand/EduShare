import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const universitiesTable = pgTable("universities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  shortName: text("short_name"),
  city: text("city"),
  state: text("state").notNull().default("Maharashtra"),
  website: text("website"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const coursesTable = pgTable("courses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code"),
  universityId: integer("university_id"),
  durationYears: integer("duration_years").notNull().default(4),
  totalSemesters: integer("total_semesters").notNull().default(8),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const branchesTable = pgTable("branches", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code"),
  courseId: integer("course_id"),
  universityId: integer("university_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const subjectsTable = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code"),
  branchId: integer("branch_id"),
  branchName: text("branch_name"),
  courseName: text("course_name"),
  semester: integer("semester").notNull().default(1),
  universityId: integer("university_id"),
  syllabusTopics: text("syllabus_topics").array().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
