import { pool } from "./index.js";

const MAHARASHTRA_UNIVERSITIES = [
  { name: "Savitribai Phule Pune University", shortName: "SPPU", city: "Pune" },
  { name: "Mumbai University", shortName: "MU", city: "Mumbai City" },
  { name: "Sant Gadge Baba Amravati University", shortName: "SGBAU", city: "Amravati" },
  { name: "Rashtrasant Tukadoji Maharaj Nagpur University", shortName: "RTMNU", city: "Nagpur" },
  { name: "Dr. Babasaheb Ambedkar Technological University", shortName: "DBATU", city: "Raigad" },
  { name: "Shivaji University, Kolhapur", shortName: "SUK", city: "Kolhapur" },
  { name: "Dr. Babasaheb Ambedkar Marathwada University", shortName: "BAMU", city: "Chhatrapati Sambhaji Nagar" },
  { name: "Kavayitri Bahinabai Chaudhari North Maharashtra University", shortName: "KBCNMU", city: "Jalgaon" },
  { name: "Punyashlok Ahilyadevi Holkar Solapur University", shortName: "PAHSUS", city: "Solapur" },
  { name: "Swami Ramanand Teerth Marathwada University", shortName: "SRTMUN", city: "Nanded" },
  { name: "Gondwana University", shortName: "GU", city: "Gadchiroli" },
];

const DEFAULT_COURSES = [
  { name: "B.E. / B.Tech", code: "BE", durationYears: 4, totalSemesters: 8 },
  { name: "B.Sc.", code: "BSC", durationYears: 3, totalSemesters: 6 },
  { name: "BCA", code: "BCA", durationYears: 3, totalSemesters: 6 },
  { name: "MCA", code: "MCA", durationYears: 2, totalSemesters: 4 },
  { name: "M.E. / M.Tech", code: "ME", durationYears: 2, totalSemesters: 4 },
  { name: "Diploma in Engineering", code: "DIP", durationYears: 3, totalSemesters: 6 },
];

const DEFAULT_BRANCHES = [
  { name: "Computer Science", code: "CSE" },
  { name: "Information Technology", code: "IT" },
  { name: "Electronics", code: "ECE" },
  { name: "Mechanical", code: "MECH" },
  { name: "Civil", code: "CIVIL" },
  { name: "Electrical", code: "EE" },
  { name: "Chemical", code: "CHE" },
  { name: "Biotechnology", code: "BT" },
  { name: "Artificial Intelligence & Data Science", code: "AIDS" },
];

const DEFAULT_SUBJECTS = [
  { name: "Engineering Mathematics I", code: "MTH101", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 1 },
  { name: "Programming in C", code: "CS102", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 1 },
  { name: "Data Structures", code: "CS301", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 3 },
  { name: "Computer Architecture & Organization", code: "CS302", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 3 },
  { name: "Operating Systems", code: "CS401", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 4 },
  { name: "Database Management Systems", code: "CS402", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 4 },
  { name: "Computer Networks", code: "CS501", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 5 },
  { name: "Software Engineering", code: "CS502", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 5 },
  { name: "Machine Learning", code: "CS601", branchName: "Computer Science", courseName: "B.E. / B.Tech", semester: 6 },
  { name: "Web Technologies", code: "IT401", branchName: "Information Technology", courseName: "B.E. / B.Tech", semester: 4 },
  { name: "Digital Electronics", code: "EC301", branchName: "Electronics", courseName: "B.E. / B.Tech", semester: 3 },
  { name: "Thermodynamics", code: "ME301", branchName: "Mechanical", courseName: "B.E. / B.Tech", semester: 3 },
  { name: "Strength of Materials", code: "CE301", branchName: "Civil", courseName: "B.E. / B.Tech", semester: 3 },
];

const EXTRA_CATEGORIES = [
  { id: 1, name: "Notes", description: "Lecture notes and study guides" },
  { id: 2, name: "Exam Papers", description: "Previous year university and college question papers" },
  { id: 3, name: "Assignments", description: "Assignments and tutorial solutions" },
  { id: 4, name: "Books", description: "Reference books and study materials" },
  { id: 5, name: "Question Banks", description: "Unit-wise question banks and practice sets" },
  { id: 6, name: "Important Topics", description: "High-weightage exam topics and quick revision sheets" },
  { id: 7, name: "Solved Papers", description: "Solved previous year question papers" },
  { id: 8, name: "Practical Files", description: "Practical journal experiments and code" },
  { id: 9, name: "Syllabus", description: "Official university syllabus documents" },
  { id: 10, name: "Lab Manuals", description: "Laboratory manuals and instructions" },
];

export async function runMigrations() {
  const client = await pool.connect();
  try {
    // Extend enums safely outside transaction blocks (PostgreSQL ALTER TYPE ADD VALUE cannot run inside tx in older versions)
    await client.query(`ALTER TYPE role ADD VALUE IF NOT EXISTS 'contributor'`);
    await client.query(`ALTER TYPE role ADD VALUE IF NOT EXISTS 'super_admin'`);

    await client.query("BEGIN");

    // Additive columns on existing tables
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS course TEXT,
        ADD COLUMN IF NOT EXISTS university_id INTEGER,
        ADD COLUMN IF NOT EXISTS language_preference TEXT NOT NULL DEFAULT 'en',
        ADD COLUMN IF NOT EXISTS ai_personalization_enabled BOOLEAN NOT NULL DEFAULT true;
    `);

    await client.query(`
      ALTER TABLE colleges
        ADD COLUMN IF NOT EXISTS university_id INTEGER;
    `);

    await client.query(`
      ALTER TABLE resources
        ADD COLUMN IF NOT EXISTS file_hash TEXT,
        ADD COLUMN IF NOT EXISTS subject_code TEXT,
        ADD COLUMN IF NOT EXISTS course TEXT,
        ADD COLUMN IF NOT EXISTS exam_year INTEGER,
        ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
        ADD COLUMN IF NOT EXISTS verified_by INTEGER,
        ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS university_id INTEGER,
        ADD COLUMN IF NOT EXISTS university_name TEXT;
    `);

    await client.query(`
      ALTER TABLE bookmarks
        ADD COLUMN IF NOT EXISTS folder_id INTEGER;
    `);

    // Academic hierarchy tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS universities (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        short_name TEXT,
        city TEXT,
        state TEXT NOT NULL DEFAULT 'Maharashtra',
        website TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS courses (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT,
        university_id INTEGER,
        duration_years INTEGER NOT NULL DEFAULT 4,
        total_semesters INTEGER NOT NULL DEFAULT 8,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS branches (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT,
        course_id INTEGER,
        university_id INTEGER,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS subjects (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT,
        branch_id INTEGER,
        branch_name TEXT,
        course_name TEXT,
        semester INTEGER NOT NULL DEFAULT 1,
        university_id INTEGER,
        syllabus_topics TEXT[] NOT NULL DEFAULT '{}',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Engagement & PYQ Intelligence tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMP NOT NULL,
        used_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS download_history (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        resource_id INTEGER NOT NULL,
        downloaded_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS recent_views (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        resource_id INTEGER NOT NULL,
        viewed_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS search_history (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        query TEXT NOT NULL,
        searched_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS bookmark_folders (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#539BF5',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info',
        created_by INTEGER NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS exam_countdowns (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        subject TEXT,
        exam_date TIMESTAMP NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS syllabus_progress (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        subject_id INTEGER,
        subject_name TEXT NOT NULL,
        topic TEXT NOT NULL,
        completed BOOLEAN NOT NULL DEFAULT false,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS pyq_questions (
        id SERIAL PRIMARY KEY,
        resource_id INTEGER NOT NULL,
        university_name TEXT,
        branch TEXT,
        semester INTEGER,
        subject_name TEXT,
        subject_code TEXT,
        exam_year INTEGER,
        unit_number INTEGER,
        unit_name TEXT,
        question_text TEXT NOT NULL,
        marks INTEGER,
        normalized_hash TEXT NOT NULL,
        is_ai_generated BOOLEAN NOT NULL DEFAULT false,
        is_verified BOOLEAN NOT NULL DEFAULT false,
        verified_by INTEGER,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // AI Assistant, RAG, Semantic Search & Resource Requests tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_conversations (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL DEFAULT 'New Conversation',
        resource_id INTEGER,
        personalization_enabled BOOLEAN NOT NULL DEFAULT true,
        language TEXT NOT NULL DEFAULT 'en',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_messages (
        id SERIAL PRIMARY KEY,
        conversation_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        metadata JSONB,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_documents (
        id SERIAL PRIMARY KEY,
        user_id INTEGER,
        resource_id INTEGER,
        file_name TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_hash TEXT NOT NULL,
        page_count INTEGER NOT NULL DEFAULT 1,
        extracted_text TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_document_chunks (
        id SERIAL PRIMARY KEY,
        document_id INTEGER NOT NULL,
        resource_id INTEGER,
        chunk_index INTEGER NOT NULL,
        page_number INTEGER NOT NULL DEFAULT 1,
        content TEXT NOT NULL,
        keywords TEXT[] NOT NULL DEFAULT '{}',
        embedding JSONB,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS resource_search_index (
        resource_id INTEGER PRIMARY KEY,
        search_text TEXT NOT NULL,
        embedding JSONB,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS resource_requests (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        subject TEXT,
        subject_code TEXT,
        course TEXT,
        branch TEXT,
        semester INTEGER,
        university_name TEXT,
        status TEXT NOT NULL DEFAULT 'open',
        fulfilled_resource_id INTEGER,
        upvotes INTEGER NOT NULL DEFAULT 0,
        upvoted_by INTEGER[] NOT NULL DEFAULT '{}',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      ALTER TABLE resource_requests
        ADD COLUMN IF NOT EXISTS upvoted_by INTEGER[] NOT NULL DEFAULT '{}';
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_quiz_attempts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        conversation_id INTEGER,
        subject TEXT,
        resource_id INTEGER,
        questions JSONB NOT NULL,
        user_answers JSONB,
        score INTEGER,
        total INTEGER,
        feedback JSONB,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_usage_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER,
        endpoint TEXT NOT NULL,
        model TEXT NOT NULL,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        latency_ms INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'ok',
        error_code TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Performance & search indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_resources_status_arch ON resources (status, is_archived);
      CREATE INDEX IF NOT EXISTS idx_resources_college ON resources (college_id);
      CREATE INDEX IF NOT EXISTS idx_resources_university ON resources (university_id);
      CREATE INDEX IF NOT EXISTS idx_resources_category ON resources (category_id);
      CREATE INDEX IF NOT EXISTS idx_resources_semester ON resources (semester);
      CREATE INDEX IF NOT EXISTS idx_resources_subject_code ON resources (subject_code);
      CREATE INDEX IF NOT EXISTS idx_resources_file_hash ON resources (file_hash);
      CREATE INDEX IF NOT EXISTS idx_download_history_user ON download_history (user_id, downloaded_at DESC);
      CREATE INDEX IF NOT EXISTS idx_recent_views_user ON recent_views (user_id, viewed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_pyq_questions_resource ON pyq_questions (resource_id);
      CREATE INDEX IF NOT EXISTS idx_pyq_questions_hash ON pyq_questions (normalized_hash);
      CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON ai_conversations (user_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON ai_messages (conversation_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_ai_documents_resource ON ai_documents (resource_id);
      CREATE INDEX IF NOT EXISTS idx_ai_documents_user ON ai_documents (user_id);
      CREATE INDEX IF NOT EXISTS idx_ai_chunks_doc ON ai_document_chunks (document_id, chunk_index);
      CREATE INDEX IF NOT EXISTS idx_ai_chunks_resource ON ai_document_chunks (resource_id);
      CREATE INDEX IF NOT EXISTS idx_resource_requests_status ON resource_requests (status, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ai_quiz_user ON ai_quiz_attempts (user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs (created_at DESC);
    `);

    // Seed categories safely without overwriting IDs 1..4
    for (const cat of EXTRA_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (id, name, description)
         VALUES ($1, $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [cat.id, cat.name, cat.description],
      );
    }
    await client.query(`SELECT setval('categories_id_seq', COALESCE((SELECT MAX(id) FROM categories), 1), true)`);

    // Seed Maharashtra universities + distinct university strings from colleges
    for (const u of MAHARASHTRA_UNIVERSITIES) {
      await client.query(
        `INSERT INTO universities (name, short_name, city, state)
         VALUES ($1, $2, $3, 'Maharashtra')
         ON CONFLICT (name) DO NOTHING`,
        [u.name, u.shortName, u.city],
      );
    }
    await client.query(`
      INSERT INTO universities (name, state)
      SELECT DISTINCT TRIM(university), 'Maharashtra'
      FROM colleges
      WHERE university IS NOT NULL AND TRIM(university) <> ''
      ON CONFLICT (name) DO NOTHING;
    `);

    // Backfill colleges.university_id
    await client.query(`
      UPDATE colleges c
      SET university_id = u.id
      FROM universities u
      WHERE c.university_id IS NULL AND TRIM(c.university) = u.name;
    `);

    // Backfill resources.university_id & university_name from linked college
    await client.query(`
      UPDATE resources r
      SET university_id = COALESCE(r.university_id, c.university_id),
          university_name = COALESCE(r.university_name, c.university)
      FROM colleges c
      WHERE r.college_id = c.id AND (r.university_id IS NULL OR r.university_name IS NULL);
    `);

    // Seed default courses if empty
    const { rows: courseCount } = await client.query(`SELECT count(*) AS cnt FROM courses`);
    if (Number(courseCount[0].cnt) === 0) {
      for (const course of DEFAULT_COURSES) {
        await client.query(
          `INSERT INTO courses (name, code, duration_years, total_semesters) VALUES ($1, $2, $3, $4)`,
          [course.name, course.code, course.durationYears, course.totalSemesters],
        );
      }
    }

    // Seed default branches if empty
    const { rows: branchCount } = await client.query(`SELECT count(*) AS cnt FROM branches`);
    if (Number(branchCount[0].cnt) === 0) {
      for (const b of DEFAULT_BRANCHES) {
        await client.query(`INSERT INTO branches (name, code) VALUES ($1, $2)`, [b.name, b.code]);
      }
    }

    // Seed default subjects if empty
    const { rows: subjectCount } = await client.query(`SELECT count(*) AS cnt FROM subjects`);
    if (Number(subjectCount[0].cnt) === 0) {
      for (const s of DEFAULT_SUBJECTS) {
        await client.query(
          `INSERT INTO subjects (name, code, branch_name, course_name, semester) VALUES ($1, $2, $3, $4, $5)`,
          [s.name, s.code, s.branchName, s.courseName, s.semester],
        );
      }
    }

    await client.query("COMMIT");
    console.log("Database migrations completed safely.");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Run when invoked directly
if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}`) {
  runMigrations()
    .then(() => pool.end())
    .catch((err) => {
      console.error("Migration error:", err);
      process.exit(1);
    });
}
