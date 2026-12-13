import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export const aiConversationsTable = pgTable("ai_conversations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull().default("New Conversation"),
  resourceId: integer("resource_id"),
  personalizationEnabled: boolean("personalization_enabled").notNull().default(true),
  language: text("language").notNull().default("en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const aiMessagesTable = pgTable("ai_messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  userId: integer("user_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const aiDocumentsTable = pgTable("ai_documents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  resourceId: integer("resource_id"),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  fileHash: text("file_hash").notNull(),
  pageCount: integer("page_count").notNull().default(1),
  extractedText: text("extracted_text").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const aiDocumentChunksTable = pgTable("ai_document_chunks", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").notNull(),
  resourceId: integer("resource_id"),
  chunkIndex: integer("chunk_index").notNull(),
  pageNumber: integer("page_number").notNull().default(1),
  content: text("content").notNull(),
  keywords: text("keywords").array().notNull().default([]),
  embedding: jsonb("embedding"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const resourceSearchIndexTable = pgTable("resource_search_index", {
  resourceId: integer("resource_id").primaryKey(),
  searchText: text("search_text").notNull(),
  embedding: jsonb("embedding"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const resourceRequestsTable = pgTable("resource_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  subject: text("subject"),
  subjectCode: text("subject_code"),
  course: text("course"),
  branch: text("branch"),
  semester: integer("semester"),
  universityName: text("university_name"),
  status: text("status").notNull().default("open"),
  fulfilledResourceId: integer("fulfilled_resource_id"),
  upvotes: integer("upvotes").notNull().default(0),
  upvotedBy: integer("upvoted_by").array().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const aiQuizAttemptsTable = pgTable("ai_quiz_attempts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  conversationId: integer("conversation_id"),
  subject: text("subject"),
  resourceId: integer("resource_id"),
  questions: jsonb("questions").notNull(),
  userAnswers: jsonb("user_answers"),
  score: integer("score"),
  total: integer("total"),
  feedback: jsonb("feedback"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const aiUsageLogsTable = pgTable("ai_usage_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  endpoint: text("endpoint").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  latencyMs: integer("latency_ms").notNull().default(0),
  status: text("status").notNull().default("ok"),
  errorCode: text("error_code"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
