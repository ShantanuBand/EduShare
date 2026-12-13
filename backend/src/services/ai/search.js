import {
  db,
  resourcesTable,
  categoriesTable,
  collegesTable,
  universitiesTable,
  ratingsTable,
  resourceSearchIndexTable,
} from "@workspace/db";
import { eq, and, desc, inArray, sql } from "drizzle-orm";

// Abbreviation expansion for common student queries
const ABBREVIATION_MAP = {
  dbms: ["database management systems", "database", "sql", "rdbms"],
  os: ["operating systems", "operating system", "process scheduling", "deadlock"],
  dsa: ["data structures", "algorithms", "data structures and algorithms"],
  ds: ["data structures", "data structure"],
  cn: ["computer networks", "networking", "tcp/ip", "osi"],
  coa: ["computer organization", "computer architecture", "cao"],
  cao: ["computer architecture", "computer organization", "coa"],
  oop: ["object oriented programming", "java", "c++"],
  oops: ["object oriented programming", "java", "c++"],
  se: ["software engineering", "sdlc", "agile"],
  toc: ["theory of computation", "automata"],
  ml: ["machine learning", "neural networks"],
  ai: ["artificial intelligence", "machine learning"],
  pyq: ["previous year", "exam paper", "question paper", "solved paper"],
  pyqs: ["previous year", "exam papers", "question papers"],
  qb: ["question bank", "important questions"],
  math: ["mathematics", "engineering mathematics", "calculus", "linear algebra"],
  maths: ["mathematics", "engineering mathematics"],
  sppu: ["savitribai phule pune university", "pune university", "sppu"],
  mu: ["mumbai university", "mu"],
  dbatu: ["dr. babasaheb ambedkar technological university", "dbatu"],
  java: ["java", "object oriented programming", "oop"],
};

const TYPE_HINTS = [
  { keywords: ["pyq", "previous year", "previous-year", "question paper", "past paper", "exam paper"], categoryNames: ["Exam Papers", "Solved Papers"] },
  { keywords: ["note", "notes", "lecture", "handwritten"], categoryNames: ["Notes"] },
  { keywords: ["assignment", "assignments", "tutorial"], categoryNames: ["Assignments"] },
  { keywords: ["practical", "practicals", "lab", "journal", "experiment"], categoryNames: ["Practical Files", "Lab Manuals"] },
  { keywords: ["question bank", "qb", "important topic", "important questions", "revision"], categoryNames: ["Question Banks", "Important Topics"] },
  { keywords: ["book", "ebook", "e-book", "reference book", "textbook"], categoryNames: ["Books"] },
  { keywords: ["syllabus"], categoryNames: ["Syllabus"] },
];

// Permission-aware search cache with global version invalidation
let catalogVersion = 1;
const searchCache = new Map();
const CACHE_TTL_MS = 30 * 1000;

export function invalidateSearchCache() {
  catalogVersion += 1;
  searchCache.clear();
}

export function tokenize(text) {
  if (!text || typeof text !== "string") return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Parse natural-language student search query into structured filters & expanded terms.
 */
export function parseNaturalQuery(rawQuery) {
  const query = (rawQuery || "").trim();
  const lower = query.toLowerCase();

  // Extract semester (e.g. "sem 4", "semester 4", "4th sem", "4th semester")
  let semester = null;
  const semMatch =
    lower.match(/\b(?:sem(?:ester)?)\s*[-:#]?\s*([1-8])\b/i) ||
    lower.match(/\b([1-8])(?:st|nd|rd|th)?\s*sem(?:ester)?\b/i);
  if (semMatch) {
    semester = Number(semMatch[1]);
  }

  // Extract fileType hint (e.g. "PDF", "PPTX", "DOCX")
  let fileType = null;
  if (/\bpdfs?\b/i.test(lower)) fileType = "PDF";
  else if (/\bpptx?\b/i.test(lower)) fileType = "PPTX";
  else if (/\bdocx?\b/i.test(lower)) fileType = "DOCX";

  // Extract category hint
  const categoryHints = [];
  for (const hint of TYPE_HINTS) {
    if (hint.keywords.some((kw) => lower.includes(kw))) {
      categoryHints.push(...hint.categoryNames);
    }
  }

  // Extract sorting intent
  let sortIntent = "relevance";
  if (/\b(recent|recently|latest|newest|new)\b/i.test(lower)) sortIntent = "newest";
  else if (/\b(popular|trending|most viewed|top)\b/i.test(lower)) sortIntent = "popular";
  else if (/\b(best|highest rated|top rated)\b/i.test(lower)) sortIntent = "topRated";

  // Expand tokens with student abbreviations
  const baseTokens = tokenize(query);
  const expandedSet = new Set(baseTokens);
  for (const tok of baseTokens) {
    const expansions = ABBREVIATION_MAP[tok];
    if (expansions) {
      for (const exp of expansions) {
        expandedSet.add(exp);
        for (const sub of tokenize(exp)) expandedSet.add(sub);
      }
    }
  }

  // Remove noise words from core semantic matching
  const STOPWORDS = new Set([
    "show", "me", "find", "give", "get", "all", "available", "for", "the",
    "and", "or", "in", "of", "on", "with", "about", "please", "need",
    "want", "can", "you", "study", "material", "materials", "resource",
    "resources", "semester", "sem", "tomorrow", "tomorrows", "exam", "examination",
    "recently", "uploaded", "latest", "popular", "trending", "pdfs", "pdf",
  ]);
  const meaningfulTokens = [...expandedSet].filter((t) => !STOPWORDS.has(t));

  return {
    rawQuery: query,
    semester,
    fileType,
    categoryHints: [...new Set(categoryHints)],
    sortIntent,
    baseTokens,
    meaningfulTokens,
    expandedTerms: [...expandedSet],
  };
}

/**
 * Build deterministic character 3-gram + token sparse TF vector for semantic fallback similarity.
 */
export function buildSparseVector(text) {
  const vec = new Map();
  const tokens = tokenize(text);
  for (const t of tokens) {
    vec.set(`w:${t}`, (vec.get(`w:${t}`) || 0) + 1.5);
    if (t.length >= 4) {
      for (let i = 0; i <= t.length - 3; i++) {
        const g = `g:${t.slice(i, i + 3)}`;
        vec.set(g, (vec.get(g) || 0) + 0.35);
      }
    }
  }
  return vec;
}

export function cosineSparse(vecA, vecB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [, v] of vecA) normA += v * v;
  for (const [, v] of vecB) normB += v * v;
  if (normA === 0 || normB === 0) return 0;
  const [smaller, larger] = vecA.size <= vecB.size ? [vecA, vecB] : [vecB, vecA];
  for (const [k, v] of smaller) {
    const other = larger.get(k);
    if (other) dot += v * other;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function cosineDense(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/**
 * Sync a single resource into resource_search_index and invalidate search cache.
 */
export async function syncResourceSearchIndex(resourceId) {
  invalidateSearchCache();
  try {
    const [resource] = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.id, Number(resourceId)))
      .limit(1);

    if (!resource || resource.status !== "approved" || resource.isArchived) {
      await db.delete(resourceSearchIndexTable).where(eq(resourceSearchIndexTable.resourceId, Number(resourceId)));
      return;
    }

    const [category] = resource.categoryId
      ? await db.select({ name: categoriesTable.name }).from(categoriesTable).where(eq(categoriesTable.id, resource.categoryId)).limit(1)
      : [null];

    const searchText = [
      resource.title,
      resource.description,
      resource.subject,
      resource.subjectCode,
      resource.course,
      resource.branch,
      resource.semester ? `Semester ${resource.semester} Sem ${resource.semester}` : "",
      resource.topic,
      resource.universityName,
      category?.name,
      resource.examType,
      resource.examYear,
      Array.isArray(resource.tags) ? resource.tags.join(" ") : "",
    ]
      .filter(Boolean)
      .join(" | ");

    await db
      .insert(resourceSearchIndexTable)
      .values({
        resourceId: resource.id,
        searchText,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: resourceSearchIndexTable.resourceId,
        set: { searchText, updatedAt: new Date() },
      });
  } catch (err) {
    console.error("Search index sync error:", err?.message || err);
  }
}

export async function removeResourceSearchIndex(resourceId) {
  invalidateSearchCache();
  try {
    await db.delete(resourceSearchIndexTable).where(eq(resourceSearchIndexTable.resourceId, Number(resourceId)));
  } catch {}
}

/**
 * Load enriched approved resources with ratings & metadata.
 */
async function loadEnrichedApprovedResources(limit = 200) {
  const rows = await db
    .select()
    .from(resourcesTable)
    .where(and(eq(resourcesTable.status, "approved"), eq(resourcesTable.isArchived, false)))
    .orderBy(desc(resourcesTable.createdAt))
    .limit(limit);

  if (rows.length === 0) return [];

  const resourceIds = rows.map((r) => r.id);
  const categoryIds = [...new Set(rows.map((r) => r.categoryId).filter(Boolean))];
  const collegeIds = [...new Set(rows.map((r) => r.collegeId).filter(Boolean))];
  const universityIds = [...new Set(rows.map((r) => r.universityId).filter(Boolean))];

  const [categories, colleges, universities, ratings] = await Promise.all([
    categoryIds.length > 0 ? db.select().from(categoriesTable).where(inArray(categoriesTable.id, categoryIds)) : [],
    collegeIds.length > 0 ? db.select().from(collegesTable).where(inArray(collegesTable.id, collegeIds)) : [],
    universityIds.length > 0 ? db.select().from(universitiesTable).where(inArray(universitiesTable.id, universityIds)) : [],
    db.select({ resourceId: ratingsTable.resourceId, rating: ratingsTable.rating }).from(ratingsTable).where(inArray(ratingsTable.resourceId, resourceIds)),
  ]);

  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const colMap = Object.fromEntries(colleges.map((c) => [c.id, c]));
  const uniMap = Object.fromEntries(universities.map((u) => [u.id, u.name]));
  const ratingMap = {};
  for (const rt of ratings) {
    if (!ratingMap[rt.resourceId]) ratingMap[rt.resourceId] = [];
    ratingMap[rt.resourceId].push(rt.rating);
  }

  return rows.map((r) => {
    const rts = ratingMap[r.id] || [];
    const avg = rts.length > 0 ? Number((rts.reduce((a, b) => a + b, 0) / rts.length).toFixed(1)) : null;
    const col = colMap[r.collegeId];
    const fileIdMatch = typeof r.fileUrl === "string" && r.fileUrl.startsWith("/api/files/");
    return {
      id: r.id,
      title: r.title,
      description: r.description || "",
      fileName: r.fileName,
      fileType: r.fileType,
      fileSize: r.fileSize,
      fileUrl: r.fileUrl,
      downloadUrl: fileIdMatch ? `${r.fileUrl}?download=1` : r.fileUrl,
      viewUrl: `/resource/${r.id}`,
      subject: r.subject || null,
      subjectCode: r.subjectCode || null,
      course: r.course || null,
      branch: r.branch || null,
      semester: r.semester || null,
      topic: r.topic || null,
      examYear: r.examYear || r.academicYear || null,
      examType: r.examType || null,
      tags: Array.isArray(r.tags) ? r.tags : [],
      categoryId: r.categoryId,
      categoryName: catMap[r.categoryId] || "Study Material",
      universityName: r.universityName || uniMap[r.universityId] || col?.university || null,
      collegeName: col?.name || null,
      downloadCount: r.downloadCount || 0,
      viewCount: r.viewCount || 0,
      averageRating: avg,
      ratingCount: rts.length,
      createdAt: r.createdAt,
    };
  });
}

/**
 * Hybrid semantic + keyword + metadata ranked resource search.
 * Strictly returns ONLY approved, non-archived resources.
 */
export async function searchApprovedResources({
  query = "",
  semester = null,
  subject = null,
  branch = null,
  university = null,
  category = null,
  fileType = null,
  sortBy = null,
  page = 1,
  limit = 6,
  userProfile = null,
} = {}) {
  const safePage = Math.max(Number(page) || 1, 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 6, 1), 20);

  const cacheKey = JSON.stringify({
    v: catalogVersion,
    query: (query || "").toLowerCase().trim(),
    semester,
    subject,
    branch,
    university,
    category,
    fileType,
    sortBy,
    safePage,
    safeLimit,
    pBranch: userProfile?.branch || null,
    pSem: userProfile?.semester || null,
  });

  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const parsed = parseNaturalQuery(query);
  const effectiveSemester = semester || parsed.semester;
  const effectiveFileType = fileType || parsed.fileType;
  const effectiveSort = sortBy || parsed.sortIntent;

  const allApproved = await loadEnrichedApprovedResources(250);
  const queryVec = buildSparseVector([...parsed.meaningfulTokens, ...(subject ? tokenize(subject) : [])].join(" "));

  const scored = [];
  for (const r of allApproved) {
    // Hard metadata filters when explicitly passed
    if (effectiveFileType && r.fileType?.toUpperCase() !== effectiveFileType.toUpperCase()) {
      continue;
    }
    if (branch && r.branch && !r.branch.toLowerCase().includes(branch.toLowerCase())) {
      continue;
    }
    if (university && r.universityName && !r.universityName.toLowerCase().includes(university.toLowerCase())) {
      continue;
    }
    if (category && r.categoryName && !r.categoryName.toLowerCase().includes(category.toLowerCase())) {
      continue;
    }

    const haystack = [
      r.title,
      r.description,
      r.subject,
      r.subjectCode,
      r.topic,
      r.branch,
      r.course,
      r.categoryName,
      r.universityName,
      r.tags.join(" "),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    let relevance = 0;

    // 1. Semantic sparse + fuzzy trigram similarity
    if (queryVec.size > 0) {
      const docVec = buildSparseVector(haystack);
      relevance += cosineSparse(queryVec, docVec) * 60;
    }

    // 2. Exact & expanded term hits in key fields
    const titleLower = (r.title || "").toLowerCase();
    const subjectLower = (r.subject || "").toLowerCase();
    const codeLower = (r.subjectCode || "").toLowerCase();
    const catLower = (r.categoryName || "").toLowerCase();

    for (const tok of parsed.meaningfulTokens) {
      if (subjectLower.includes(tok)) relevance += 18;
      if (codeLower === tok || codeLower.includes(tok)) relevance += 20;
      if (titleLower.includes(tok)) relevance += 14;
      if (catLower.includes(tok)) relevance += 10;
      if (haystack.includes(tok)) relevance += 6;
    }

    if (subject && (subjectLower.includes(subject.toLowerCase()) || titleLower.includes(subject.toLowerCase()))) {
      relevance += 22;
    }

    // 3. Category hint boost (e.g., PYQ, notes, assignments)
    if (parsed.categoryHints.length > 0) {
      if (parsed.categoryHints.some((c) => c.toLowerCase() === catLower)) {
        relevance += 18;
      }
    }

    // 4. Semester match / mismatch handling
    if (effectiveSemester) {
      if (Number(r.semester) === Number(effectiveSemester)) {
        relevance += 16;
      } else if (r.semester != null) {
        // Explicit semester filter requested and resource belongs to another semester
        if (semester) continue;
        relevance -= 12;
      }
    }

    // 5. Personalization boost (only if userProfile is supplied)
    if (userProfile) {
      if (userProfile.branch && r.branch && r.branch.toLowerCase() === userProfile.branch.toLowerCase()) {
        relevance += 4;
      }
      if (userProfile.semester && Number(r.semester) === Number(userProfile.semester)) {
        relevance += 4;
      }
    }

    // 6. Popularity, quality & recency tie-breakers
    const engagementBoost = Math.min((r.downloadCount || 0) * 0.25 + (r.viewCount || 0) * 0.05 + (r.averageRating || 0) * 1.5, 12);
    const ageDays = Math.max((Date.now() - new Date(r.createdAt).getTime()) / (1000 * 60 * 60 * 24), 0);
    const recencyBoost = Math.max(0, 6 - ageDays * 0.1);

    // Filter out totally unrelated items when meaningful query terms exist
    if (parsed.meaningfulTokens.length > 0 && relevance < 8) {
      continue;
    }

    scored.push({
      ...r,
      _score: relevance + engagementBoost + recencyBoost,
      _relevance: relevance,
    });
  }

  // Sort according to intent
  scored.sort((a, b) => {
    if (effectiveSort === "newest") {
      return new Date(b.createdAt) - new Date(a.createdAt) || b._score - a._score;
    }
    if (effectiveSort === "popular") {
      return (b.downloadCount + b.viewCount) - (a.downloadCount + a.viewCount) || b._score - a._score;
    }
    if (effectiveSort === "topRated") {
      return (b.averageRating || 0) - (a.averageRating || 0) || b._score - a._score;
    }
    return b._score - a._score;
  });

  const total = scored.length;
  const offset = (safePage - 1) * safeLimit;
  const items = scored.slice(offset, offset + safeLimit).map(({ _score, _relevance, ...rest }) => rest);

  const result = {
    resources: items,
    total,
    page: safePage,
    totalPages: Math.max(Math.ceil(total / safeLimit), 1),
    parsedQuery: {
      semester: effectiveSemester,
      fileType: effectiveFileType,
      categoryHints: parsed.categoryHints,
      sortIntent: effectiveSort,
      expandedTerms: parsed.meaningfulTokens.slice(0, 12),
    },
  };

  searchCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value: result,
  });

  return result;
}
