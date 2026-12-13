import {
  db,
  resourcesTable,
  categoriesTable,
  universitiesTable,
  collegesTable,
  coursesTable,
  branchesTable,
  subjectsTable,
  recentViewsTable,
  downloadHistoryTable,
  bookmarksTable,
  examCountdownsTable,
  syllabusProgressTable,
  pyqQuestionsTable,
  resourceRequestsTable,
} from "@workspace/db";
import { eq, and, desc, ilike, inArray, or } from "drizzle-orm";
import { searchApprovedResources } from "./search.js";
import { sanitizeUserInput } from "./security.js";

/**
 * Gemini function declarations — strictly typed, controlled backend interfaces.
 */
export const AI_TOOL_DECLARATIONS = [
  {
    name: "search_resources",
    description:
      "Search verified, approved study materials, notes, PDFs, previous year question papers (PYQs), assignments, practicals, and books using natural language, subject, semester, branch, university, category, or sorting.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: { type: "STRING", description: "Natural language or keyword search query" },
        semester: { type: "INTEGER", description: "Optional semester number 1-8" },
        subject: { type: "STRING", description: "Optional subject name" },
        branch: { type: "STRING", description: "Optional academic branch" },
        university: { type: "STRING", description: "Optional university name" },
        category: { type: "STRING", description: "Optional category name (Notes, Exam Papers, Assignments, Books, Question Banks, Important Topics, Solved Papers, Practical Files, Syllabus, Lab Manuals)" },
        fileType: { type: "STRING", description: "Optional file type like PDF, PPTX, DOCX" },
        sortBy: { type: "STRING", description: "relevance | newest | popular | topRated" },
        limit: { type: "INTEGER", description: "Max results (1-10)" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_trending_or_recent_resources",
    description: "Fetch recently uploaded, popular, trending, or top-rated approved resources on EduShare.",
    parameters: {
      type: "OBJECT",
      properties: {
        mode: { type: "STRING", description: "newest | popular | topRated" },
        branch: { type: "STRING", description: "Optional branch filter" },
        semester: { type: "INTEGER", description: "Optional semester filter 1-8" },
        limit: { type: "INTEGER", description: "Max items (1-10)" },
      },
    },
  },
  {
    name: "get_academic_catalog",
    description: "Retrieve available universities, colleges, courses, branches, subjects, and resource categories in EduShare.",
    parameters: {
      type: "OBJECT",
      properties: {
        city: { type: "STRING", description: "Optional city filter for colleges" },
        branch: { type: "STRING", description: "Optional branch filter for subjects" },
        semester: { type: "INTEGER", description: "Optional semester filter for subjects" },
      },
    },
  },
  {
    name: "get_pyq_insights",
    description: "Retrieve real extracted previous year exam questions and frequently repeated questions from EduShare's PYQ database.",
    parameters: {
      type: "OBJECT",
      properties: {
        subject: { type: "STRING", description: "Subject name to look up PYQ questions for" },
        semester: { type: "INTEGER", description: "Optional semester number" },
        university: { type: "STRING", description: "Optional university name" },
      },
    },
  },
  {
    name: "get_student_context",
    description: "Get the current student's permitted academic profile (course, branch, semester, bookmarks, recent activity, exam countdowns, syllabus progress) for personalized recommendations when personalization is enabled.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_my_uploaded_resources",
    description: "List the authenticated student's own uploaded resources and their approval statuses.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "search_resource_requests",
    description: "Check existing open or fulfilled student resource requests on EduShare.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: { type: "STRING", description: "Optional search keyword" },
      },
    },
  },
  {
    name: "prepare_resource_request",
    description: "Prepare a draft resource request for student confirmation when a requested study material is not available on EduShare. NEVER submits without user confirmation.",
    parameters: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING", description: "Clear concise title for the requested material" },
        description: { type: "STRING", description: "Detailed description of what topics/units/year are needed" },
        subject: { type: "STRING", description: "Subject name" },
        semester: { type: "INTEGER", description: "Semester 1-8" },
        branch: { type: "STRING", description: "Branch name" },
        universityName: { type: "STRING", description: "University name if applicable" },
      },
      required: ["title", "description"],
    },
  },
  {
    name: "assist_contributor_upload",
    description: "Help a contributor prepare a resource upload by checking for potential duplicate uploads and suggesting standardized titles, descriptions, categories, tags, and subject/semester metadata.",
    parameters: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING", description: "Proposed upload title or topic" },
        subject: { type: "STRING", description: "Subject name" },
        semester: { type: "INTEGER", description: "Semester number 1-8" },
        branch: { type: "STRING", description: "Academic branch" },
        notesSummary: { type: "STRING", description: "Brief summary of what the file contains" },
      },
      required: ["title"],
    },
  },
  {
    name: "get_app_navigation_help",
    description: "Get exact verified EduShare routes and step-by-step instructions for using application features (uploading notes, bookmarks, profile, PYQ analyzer, dashboard, resource requests, etc.).",
    parameters: {
      type: "OBJECT",
      properties: {
        topic: { type: "STRING", description: "Feature or navigation question (e.g. upload, bookmarks, profile, pyq, download, request)" },
      },
      required: ["topic"],
    },
  },
];

const APP_ROUTES_CATALOG = [
  {
    key: "browse",
    path: "/",
    label: "Browse Resources",
    keywords: ["browse", "home", "search", "find", "download", "notes", "pdf"],
    steps: [
      "Open Browse (`/`) from the top navigation bar.",
      "Use the search bar or open Filters to narrow by university, college, course, branch, semester, category, or file type.",
      "Click any resource card to preview the PDF in-app and click Download.",
    ],
  },
  {
    key: "upload",
    path: "/upload",
    label: "Upload Resource",
    keywords: ["upload", "share", "contribute", "publish", "submit"],
    steps: [
      "Navigate to Upload (`/upload`) from the top or mobile bottom navigation bar.",
      "Attach a valid PDF or image file (max 10 MB) or provide an approved file URL.",
      "Fill in Title, Subject, Category, University/College, Branch, Semester, and Tags, then submit for review.",
    ],
  },
  {
    key: "bookmarks",
    path: "/bookmarks",
    label: "Saved Bookmarks",
    keywords: ["bookmark", "bookmarks", "saved", "save", "folder"],
    steps: [
      "Open Bookmarks (`/bookmarks`) from the navigation menu (or Dashboard).",
      "Click the bookmark icon on any resource card or resource detail page to save it.",
      "Organize saved items into custom folders on the Bookmarks or Dashboard page.",
    ],
  },
  {
    key: "dashboard",
    path: "/dashboard",
    label: "Student Dashboard",
    keywords: ["dashboard", "recent", "history", "countdown", "exam", "syllabus", "request", "requests"],
    steps: [
      "Go to Dashboard (`/dashboard`).",
      "View recently viewed files, download history, personalized recommendations, your uploaded resources, exam countdowns, syllabus progress, and open Resource Requests.",
    ],
  },
  {
    key: "profile",
    path: "/profile",
    label: "Profile & Settings",
    keywords: ["profile", "account", "password", "semester", "branch", "my uploads", "uploaded"],
    steps: [
      "Click your avatar in the top-right corner or go to Profile (`/profile`).",
      "Click 'Edit Profile' to update your name, branch, semester, or college, or scroll down to view your uploaded resources and change your password.",
    ],
  },
  {
    key: "pyq-analyzer",
    path: "/pyq-analyzer",
    label: "PYQ Intelligence Analyzer",
    keywords: ["pyq", "analyzer", "repeated", "question paper", "exam analysis"],
    steps: [
      "Open PYQ Intelligence (`/pyq-analyzer`).",
      "Filter by university, branch, semester, subject, or year to inspect past papers, repeated questions, and marks distribution.",
    ],
  },
  {
    key: "sections",
    path: "/assignments",
    label: "Assignments / PYQ / Important Topics / Papers",
    keywords: ["assignment", "assignments", "important topics", "semester papers", "papers", "section"],
    steps: [
      "Use the Sections dropdown in the header (or Quick Access on Home) to jump directly to `/assignments`, `/pyq`, `/important-topics`, or `/papers`.",
    ],
  },
  {
    key: "ai-chat",
    path: "/ai-chat",
    label: "AI Study Assistant",
    keywords: ["ai", "assistant", "chatbot", "quiz", "summarize", "flashcard"],
    steps: [
      "Open AI Assistant (`/ai-chat`) or use the floating AI launcher in the bottom-right corner on any page.",
    ],
  },
];

/**
 * Execute a controlled backend tool on behalf of an authenticated user.
 * Accumulates structured UI artifacts (cards, navLinks, requestDraft) on `collector`.
 */
export async function executeAiTool(name, args = {}, { user, personalizationEnabled = true, collector }) {
  switch (name) {
    case "search_resources": {
      const userProfile = personalizationEnabled ? user : null;
      const res = await searchApprovedResources({
        query: sanitizeUserInput(args.query || "", 300),
        semester: args.semester ? Number(args.semester) : null,
        subject: args.subject ? sanitizeUserInput(args.subject, 120) : null,
        branch: args.branch ? sanitizeUserInput(args.branch, 120) : null,
        university: args.university ? sanitizeUserInput(args.university, 150) : null,
        category: args.category ? sanitizeUserInput(args.category, 80) : null,
        fileType: args.fileType ? sanitizeUserInput(args.fileType, 20) : null,
        sortBy: args.sortBy || null,
        limit: Math.min(Math.max(Number(args.limit) || 6, 1), 10),
        userProfile,
      });

      if (res.resources.length > 0 && collector) {
        for (const r of res.resources) {
          if (!collector.resources.some((x) => x.id === r.id)) {
            collector.resources.push(r);
          }
        }
      }

      return {
        total: res.total,
        parsedQuery: res.parsedQuery,
        resources: res.resources.map((r) => ({
          id: r.id,
          title: r.title,
          subject: r.subject,
          subjectCode: r.subjectCode,
          semester: r.semester,
          branch: r.branch,
          categoryName: r.categoryName,
          fileType: r.fileType,
          description: r.description?.slice(0, 200) || null,
          averageRating: r.averageRating,
          ratingCount: r.ratingCount,
          downloadCount: r.downloadCount,
          createdAt: r.createdAt,
          viewUrl: r.viewUrl,
          downloadUrl: r.downloadUrl,
        })),
      };
    }

    case "get_trending_or_recent_resources": {
      const mode = ["newest", "popular", "topRated"].includes(args.mode) ? args.mode : "newest";
      const res = await searchApprovedResources({
        query: "",
        branch: args.branch ? sanitizeUserInput(args.branch, 120) : null,
        semester: args.semester ? Number(args.semester) : null,
        sortBy: mode,
        limit: Math.min(Math.max(Number(args.limit) || 6, 1), 10),
        userProfile: personalizationEnabled ? user : null,
      });

      if (res.resources.length > 0 && collector) {
        for (const r of res.resources) {
          if (!collector.resources.some((x) => x.id === r.id)) {
            collector.resources.push(r);
          }
        }
      }

      return {
        mode,
        total: res.total,
        resources: res.resources,
      };
    }

    case "get_academic_catalog": {
      const [universities, colleges, courses, branches, subjects, categories] = await Promise.all([
        db.select({ id: universitiesTable.id, name: universitiesTable.name, shortName: universitiesTable.shortName, city: universitiesTable.city }).from(universitiesTable),
        args.city
          ? db.select({ id: collegesTable.id, name: collegesTable.name, city: collegesTable.city, university: collegesTable.university }).from(collegesTable).where(ilike(collegesTable.city, `%${args.city}%`)).limit(15)
          : db.select({ id: collegesTable.id, name: collegesTable.name, city: collegesTable.city, university: collegesTable.university }).from(collegesTable).limit(15),
        db.select({ id: coursesTable.id, name: coursesTable.name, code: coursesTable.code, totalSemesters: coursesTable.totalSemesters }).from(coursesTable),
        db.select({ id: branchesTable.id, name: branchesTable.name, code: branchesTable.code }).from(branchesTable),
        db.select({ id: subjectsTable.id, name: subjectsTable.name, code: subjectsTable.code, branchName: subjectsTable.branchName, semester: subjectsTable.semester }).from(subjectsTable).limit(40),
        db.select({ id: categoriesTable.id, name: categoriesTable.name, description: categoriesTable.description }).from(categoriesTable),
      ]);

      const filteredSubjects = subjects.filter((s) => {
        if (args.branch && s.branchName && !s.branchName.toLowerCase().includes(args.branch.toLowerCase())) return false;
        if (args.semester && Number(s.semester) !== Number(args.semester)) return false;
        return true;
      });

      return { universities, colleges, courses, branches, subjects: filteredSubjects, categories };
    }

    case "get_pyq_insights": {
      const conditions = [eq(resourcesTable.status, "approved"), eq(resourcesTable.isArchived, false)];
      if (args.subject) conditions.push(ilike(pyqQuestionsTable.subjectName, `%${args.subject}%`));
      if (args.semester) conditions.push(eq(pyqQuestionsTable.semester, Number(args.semester)));
      if (args.university) conditions.push(ilike(pyqQuestionsTable.universityName, `%${args.university}%`));

      const rows = await db
        .select({
          id: pyqQuestionsTable.id,
          resourceId: pyqQuestionsTable.resourceId,
          subjectName: pyqQuestionsTable.subjectName,
          semester: pyqQuestionsTable.semester,
          examYear: pyqQuestionsTable.examYear,
          unitNumber: pyqQuestionsTable.unitNumber,
          unitName: pyqQuestionsTable.unitName,
          questionText: pyqQuestionsTable.questionText,
          marks: pyqQuestionsTable.marks,
          paperTitle: resourcesTable.title,
        })
        .from(pyqQuestionsTable)
        .innerJoin(resourcesTable, eq(pyqQuestionsTable.resourceId, resourcesTable.id))
        .where(and(...conditions))
        .orderBy(desc(pyqQuestionsTable.examYear))
        .limit(20);

      return { count: rows.length, questions: rows };
    }

    case "get_student_context": {
      if (!personalizationEnabled || !user?.id) {
        return {
          personalizationEnabled: false,
          message: "Personalization is disabled by the student or user is not signed in.",
        };
      }

      const [views, downloads, bookmarks, countdowns, syllabus] = await Promise.all([
        db.select({ resourceId: recentViewsTable.resourceId }).from(recentViewsTable).where(eq(recentViewsTable.userId, user.id)).orderBy(desc(recentViewsTable.viewedAt)).limit(6),
        db.select({ resourceId: downloadHistoryTable.resourceId }).from(downloadHistoryTable).where(eq(downloadHistoryTable.userId, user.id)).orderBy(desc(downloadHistoryTable.downloadedAt)).limit(6),
        db.select({ resourceId: bookmarksTable.resourceId }).from(bookmarksTable).where(eq(bookmarksTable.userId, user.id)).orderBy(desc(bookmarksTable.createdAt)).limit(8),
        db.select({ title: examCountdownsTable.title, subject: examCountdownsTable.subject, examDate: examCountdownsTable.examDate }).from(examCountdownsTable).where(eq(examCountdownsTable.userId, user.id)).limit(5),
        db.select({ subjectName: syllabusProgressTable.subjectName, topic: syllabusProgressTable.topic, completed: syllabusProgressTable.completed }).from(syllabusProgressTable).where(eq(syllabusProgressTable.userId, user.id)).limit(15),
      ]);

      const rIds = [...new Set([...views, ...downloads, ...bookmarks].map((x) => x.resourceId))];
      const interactedResources =
        rIds.length > 0
          ? await db
              .select({ id: resourcesTable.id, title: resourcesTable.title, subject: resourcesTable.subject, semester: resourcesTable.semester })
              .from(resourcesTable)
              .where(and(inArray(resourcesTable.id, rIds), eq(resourcesTable.status, "approved"), eq(resourcesTable.isArchived, false)))
          : [];

      // Explicitly return ONLY safe academic attributes (no email, password, or session info)
      return {
        personalizationEnabled: true,
        academicProfile: {
          firstName: user.name?.split(" ")[0] || "Student",
          course: user.course || null,
          branch: user.branch || null,
          semester: user.semester || null,
        },
        recentInteractedSubjects: [...new Set(interactedResources.map((r) => r.subject).filter(Boolean))],
        interactedResources: interactedResources.slice(0, 8),
        upcomingExams: countdowns,
        syllabusProgress: syllabus,
      };
    }

    case "get_my_uploaded_resources": {
      if (!user?.id) return { resources: [] };
      const uploads = await db
        .select({
          id: resourcesTable.id,
          title: resourcesTable.title,
          subject: resourcesTable.subject,
          semester: resourcesTable.semester,
          status: resourcesTable.status,
          rejectionReason: resourcesTable.rejectionReason,
          downloadCount: resourcesTable.downloadCount,
          viewCount: resourcesTable.viewCount,
          createdAt: resourcesTable.createdAt,
        })
        .from(resourcesTable)
        .where(eq(resourcesTable.uploaderId, user.id))
        .orderBy(desc(resourcesTable.createdAt))
        .limit(15);

      return {
        count: uploads.length,
        uploads: uploads.map((u) => ({ ...u, viewUrl: `/resource/${u.id}` })),
      };
    }

    case "search_resource_requests": {
      const q = sanitizeUserInput(args.query || "", 120);
      const rows = q
        ? await db
            .select()
            .from(resourceRequestsTable)
            .where(
              or(
                ilike(resourceRequestsTable.title, `%${q}%`),
                ilike(resourceRequestsTable.subject, `%${q}%`),
                ilike(resourceRequestsTable.description, `%${q}%`),
              ),
            )
            .orderBy(desc(resourceRequestsTable.createdAt))
            .limit(10)
        : await db.select().from(resourceRequestsTable).orderBy(desc(resourceRequestsTable.createdAt)).limit(10);

      return { requests: rows };
    }

    case "prepare_resource_request": {
      const draft = {
        title: sanitizeUserInput(args.title || "Requested Study Material", 160),
        description: sanitizeUserInput(args.description || "", 800),
        subject: args.subject ? sanitizeUserInput(args.subject, 120) : null,
        semester: args.semester ? Number(args.semester) : (personalizationEnabled ? user?.semester || null : null),
        branch: args.branch ? sanitizeUserInput(args.branch, 120) : (personalizationEnabled ? user?.branch || null : null),
        course: personalizationEnabled ? user?.course || null : null,
        universityName: args.universityName ? sanitizeUserInput(args.universityName, 160) : null,
      };
      if (collector) {
        collector.requestDraft = draft;
      }
      return {
        requiresUserConfirmation: true,
        draft,
        instruction: "Show this draft clearly to the student and ask them to confirm before submitting via the interactive confirmation button.",
      };
    }

    case "assist_contributor_upload": {
      const title = sanitizeUserInput(args.title || "", 180);
      const subject = sanitizeUserInput(args.subject || "", 120);
      const semester = args.semester ? Number(args.semester) : null;
      const branch = sanitizeUserInput(args.branch || "", 120);

      // Check potential duplicates in existing resources
      const dupResult = await searchApprovedResources({
        query: [title, subject].filter(Boolean).join(" "),
        semester,
        limit: 4,
      });

      const [categories, subjects] = await Promise.all([
        db.select({ id: categoriesTable.id, name: categoriesTable.name }).from(categoriesTable),
        db.select({ name: subjectsTable.name, code: subjectsTable.code, semester: subjectsTable.semester, branchName: subjectsTable.branchName }).from(subjectsTable).limit(30),
      ]);

      if (collector) {
        collector.navLinks.push({ label: "Go to Upload Page", path: "/upload" });
      }

      return {
        potentialDuplicates: dupResult.resources.map((r) => ({
          id: r.id,
          title: r.title,
          subject: r.subject,
          semester: r.semester,
          viewUrl: r.viewUrl,
        })),
        availableCategories: categories,
        matchingSubjects: subjects.filter((s) =>
          (!subject || s.name.toLowerCase().includes(subject.toLowerCase()) || subject.toLowerCase().includes(s.name.toLowerCase())) &&
          (!semester || s.semester === semester),
        ),
        uploadRoute: "/upload",
      };
    }

    case "get_app_navigation_help": {
      const topicLower = (args.topic || "").toLowerCase();
      const matched = APP_ROUTES_CATALOG.filter((r) =>
        r.keywords.some((kw) => topicLower.includes(kw)) ||
        r.label.toLowerCase().includes(topicLower),
      );

      const selected = matched.length > 0 ? matched : APP_ROUTES_CATALOG.slice(0, 4);

      // Include /admin ONLY if user is admin
      const isAdmin = user?.role === "admin" || user?.role === "super_admin";
      if (isAdmin && topicLower.includes("admin")) {
        selected.unshift({
          key: "admin",
          path: "/admin",
          label: "Admin Moderation Panel",
          steps: ["Open Admin (`/admin`) to review pending uploads, manage reports, universities, and announcements."],
        });
      }

      if (collector) {
        for (const item of selected.slice(0, 3)) {
          if (!collector.navLinks.some((n) => n.path === item.path)) {
            collector.navLinks.push({ label: item.label, path: item.path });
          }
        }
      }

      return {
        routes: selected.map((r) => ({
          label: r.label,
          path: r.path,
          steps: r.steps,
        })),
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}
