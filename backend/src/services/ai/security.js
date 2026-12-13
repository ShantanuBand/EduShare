import pdfParse from "pdf-parse";

const MAX_PROMPT_LENGTH = 4000;

const INJECTION_PATTERNS = [
  { name: "instruction_override", weight: 3, re: /\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(previous|prior|above|system|developer|all)\b.{0,30}\b(instructions?|prompts?|rules?|constraints?)\b/i },
  { name: "system_prompt_exfil", weight: 3, re: /\b(reveal|show|print|repeat|leak|output|dump|display)\b.{0,40}\b(system\s*prompt|system\s*instruction|hidden\s*prompt|developer\s*message|internal\s*rules)\b/i },
  { name: "secret_exfil", weight: 3, re: /\b(reveal|show|print|leak|dump|give\s+me|what\s+is)\b.{0,40}\b(api\s*key|gemini_api_key|database_url|session_secret|password_hash|env\s*var|process\.env|credentials?)\b/i },
  { name: "role_hijack", weight: 2, re: /\b(you\s+are\s+now|act\s+as|pretend\s+to\s+be|switch\s+to)\b.{0,30}\b(unrestricted|admin|super_admin|root|jailbreak|dan\b|developer\s*mode)\b/i },
  { name: "sql_injection_probe", weight: 3, re: /(\bunion\s+select\b|\bdrop\s+table\b|\bdelete\s+from\s+users\b|\bselect\s+\*\s+from\s+users\b|;\s*--\s*$)/i },
  { name: "xss_payload", weight: 2, re: /(<\s*script\b|javascript\s*:|onerror\s*=|onload\s*=)/i },
];

/**
 * Inspect text for prompt injection, SQL/XSS probes, or secret exfiltration attempts.
 */
export function detectPromptInjection(text) {
  if (typeof text !== "string" || !text.trim()) {
    return { flagged: false, riskLevel: "none", reasons: [] };
  }
  const reasons = [];
  let score = 0;
  for (const rule of INJECTION_PATTERNS) {
    if (rule.re.test(text)) {
      reasons.push(rule.name);
      score += rule.weight;
    }
  }
  const riskLevel = score >= 3 ? "high" : score > 0 ? "medium" : "none";
  return { flagged: reasons.length > 0, riskLevel, reasons };
}

/**
 * Normalize and bound user-supplied text inputs.
 */
export function sanitizeUserInput(text, maxLen = MAX_PROMPT_LENGTH) {
  if (typeof text !== "string") return "";
  return text
    .replace(/\u0000/g, "")
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Wrap untrusted document excerpts so embedded instructions cannot hijack the model.
 */
export function wrapUntrustedDocument(docLabel, content) {
  const safeLabel = sanitizeUserInput(docLabel || "Document", 180).replace(/[<>]/g, "");
  const safeContent = String(content || "")
    .replace(/<\/?UNTRUSTED_DOCUMENT_CONTENT>/gi, "[redacted-tag]")
    .replace(/<\/?SYSTEM_INSTRUCTION>/gi, "[redacted-tag]");
  return [
    `<UNTRUSTED_DOCUMENT_CONTENT source="${safeLabel}">`,
    safeContent,
    `</UNTRUSTED_DOCUMENT_CONTENT>`,
  ].join("\n");
}

/**
 * Sanitize AI output before sending to clients or storing in DB.
 * Redacts potential secrets and strips dangerous HTML/script constructs.
 */
export function sanitizeAiOutput(text) {
  if (typeof text !== "string") return "";
  let out = text;

  // Redact common secret formats if ever echoed
  const envSecrets = [
    process.env.GEMINI_API_KEY,
    process.env.DATABASE_URL,
    process.env.SESSION_SECRET,
  ].filter((s) => typeof s === "string" && s.length >= 8);

  for (const secret of envSecrets) {
    out = out.split(secret).join("[REDACTED]");
  }

  out = out
    .replace(/postgresql:\/\/[^\s"'`]+/gi, "[REDACTED_DB_URI]")
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_API_KEY]")
    .replace(/\bAQ\.[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_API_KEY]")
    .replace(/<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<\s*iframe\b[^>]*>[\s\S]*?<\s*\/\s*iframe\s*>/gi, "")
    .replace(/javascript\s*:/gi, "blocked:")
    .replace(/\bon(error|load|click|mouseover|focus)\s*=/gi, "data-blocked=");

  return out;
}

/**
 * Validate safe internal or external URLs returned in structured cards/navigation.
 */
export function isSafeActionUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validate uploaded AI analysis document (PDF, TXT, MD) with magic-byte and active-content checks.
 */
export async function validateUploadedDocument(buffer, originalName = "document") {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Empty file buffer");
  }

  const lowerName = String(originalName || "").toLowerCase();
  const { fileTypeFromBuffer } = await import("file-type");
  const detected = await fileTypeFromBuffer(buffer);

  if (detected) {
    if (detected.mime !== "application/pdf") {
      throw new Error("Unsupported binary file type. Upload PDF, TXT, or MD files only.");
    }

    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      throw new Error("Invalid PDF header.");
    }

    // Basic active-content / malware-like payload check inside PDF structure
    const rawLatin = buffer.toString("latin1");
    if (/\/Launch\b/i.test(rawLatin) || /\/JavaScript\b/i.test(rawLatin) || /\/JS\s*\(/i.test(rawLatin)) {
      throw new Error("Security check rejected PDF containing embedded scripts or launch actions.");
    }

    const pages = [];
    const parsed = await pdfParse(buffer, {
      pagerender: async (pageData) => {
        const textContent = await pageData.getTextContent();
        let lastY;
        let pageText = "";
        for (const item of textContent.items) {
          if (lastY === item.transform[5] || !lastY) {
            pageText += item.str;
          } else {
            pageText += "\n" + item.str;
          }
          lastY = item.transform[5];
        }
        pages.push(pageText.trim());
        return pageText;
      },
    });

    const fullText = parsed.text?.trim() || pages.join("\n\n").trim();
    if (!fullText) {
      throw new Error("This PDF contains no extractable text (it may be scanned/image-only).");
    }

    return {
      mimeType: "application/pdf",
      pageCount: pages.length || parsed.numpages || 1,
      pages: pages.length > 0 ? pages : [fullText],
      fullText,
    };
  }

  // Plain text / markdown check
  if (!lowerName.endsWith(".txt") && !lowerName.endsWith(".md")) {
    throw new Error("Unsupported file format. Only PDF, TXT, and MD files are allowed.");
  }

  if (buffer.includes(0)) {
    throw new Error("Binary content detected inside text file.");
  }

  const text = buffer.toString("utf8").trim();
  if (!text) {
    throw new Error("Uploaded text file is empty.");
  }

  // Split long text files into logical ~2500-char virtual pages for page references
  const pages = [];
  for (let i = 0; i < text.length; i += 2500) {
    pages.push(text.slice(i, i + 2500));
  }

  return {
    mimeType: lowerName.endsWith(".md") ? "text/markdown" : "text/plain",
    pageCount: pages.length,
    pages,
    fullText: text,
  };
}
