import { useState } from "react";
import { Link } from "wouter";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Copy,
  Check,
  Volume2,
  VolumeX,
  RotateCcw,
  ExternalLink,
  Download,
  Star,
  FileText,
  Compass,
  Send,
  CheckCircle2,
  BookOpen,
} from "lucide-react";
import { format } from "date-fns";

function CodeBlock({ inline, className, children, lightMode }) {
  const [copied, setCopied] = useState(false);
  const code = String(children || "").replace(/\n$/, "");

  if (inline) {
    return (
      <code
        className={`px-1.5 py-0.5 rounded font-mono text-[12px] ${
          lightMode
            ? "bg-slate-100 text-slate-800 border border-slate-200"
            : "bg-[#1C2128] text-[#79C0FF] border border-[#373E47]"
        }`}
      >
        {children}
      </code>
    );
  }

  const lang = (className || "").replace("language-", "") || "code";

  const copyCode = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className={`my-2.5 rounded-lg overflow-hidden border ${
        lightMode ? "border-slate-200 bg-slate-900 text-slate-100" : "border-[#444C56] bg-[#161B22] text-[#CDD9E5]"
      }`}
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-black/25 border-b border-white/10 text-[11px] font-mono text-slate-400">
        <span>{lang}</span>
        <button
          type="button"
          onClick={copyCode}
          className="inline-flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#3FB950]" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ResourceResultCard({ resource, lightMode }) {
  const handleDownload = () => {
    if (resource.id) {
      fetch(`/api/resources/${resource.id}/download`, {
        method: "POST",
        credentials: "include",
      }).catch(() => {});
    }
  };

  const viewPath = resource.viewUrl || `/resource/${resource.id}`;
  const downloadPath = resource.downloadUrl || resource.fileUrl;

  return (
    <div
      className={`rounded-lg border p-3 transition-colors ${
        lightMode
          ? "bg-white border-slate-200 hover:border-blue-400 text-slate-800"
          : "bg-[#1C2128] border-[#444C56] hover:border-[#539BF5]/70 text-[#ADBAC7]"
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <p className={`font-semibold text-xs sm:text-sm line-clamp-1 ${lightMode ? "text-slate-900" : "text-[#CDD9E5]"}`}>
            {resource.title}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
            {resource.subject && (
              <span className="px-2 py-0.5 rounded-full bg-[#539BF5]/15 text-[#539BF5] font-medium">
                {resource.subject}
              </span>
            )}
            {resource.semester && (
              <span className="px-2 py-0.5 rounded-full bg-[#B083F0]/15 text-[#B083F0] font-medium">
                Sem {resource.semester}
              </span>
            )}
            {resource.categoryName && (
              <span className={`px-2 py-0.5 rounded-full font-medium ${lightMode ? "bg-slate-100 text-slate-700" : "bg-[#2D333B] text-[#ADBAC7]"}`}>
                {resource.categoryName}
              </span>
            )}
          </div>
        </div>
        {resource.averageRating != null && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E3B341] shrink-0">
            <Star className="w-3 h-3 fill-current" />
            {Number(resource.averageRating).toFixed(1)}
          </span>
        )}
      </div>

      {resource.description && (
        <p className={`text-xs line-clamp-2 mb-2 ${lightMode ? "text-slate-600" : "text-[#768390]"}`}>
          {resource.description}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
        <span className={`text-[11px] ${lightMode ? "text-slate-500" : "text-[#768390]"}`}>
          {resource.createdAt ? format(new Date(resource.createdAt), "MMM d, yyyy") : ""}
          {typeof resource.downloadCount === "number" ? ` • ${resource.downloadCount} downloads` : ""}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            href={viewPath}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-[#2D333B] text-[#CDD9E5] hover:bg-[#373E47] border border-[#444C56] transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            View
          </Link>
          {downloadPath && (
            <a
              href={downloadPath}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDownload}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#539BF5] text-[#1C2128] hover:bg-[#6CB6FF] transition-colors"
            >
              <Download className="w-3 h-3" />
              Download
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function ResourceRequestConfirmCard({ draft, lightMode, onSubmitted }) {
  const [title, setTitle] = useState(draft.title || "");
  const [description, setDescription] = useState(draft.description || "");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [err, setErr] = useState("");

  if (dismissed) return null;

  const submitRequest = async () => {
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setErr("");
    try {
      const res = await fetch("/api/resource-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          subject: draft.subject || null,
          semester: draft.semester ? Number(draft.semester) : null,
          branch: draft.branch || null,
          course: draft.course || null,
          universityName: draft.universityName || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || "Failed to submit request");
      }
      const created = await res.json();
      setSubmitted(true);
      onSubmitted?.(created);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mt-2.5 rounded-lg border border-[#3FB950]/40 bg-[#3FB950]/10 p-3 text-xs flex items-center gap-2 text-[#3FB950]">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Resource request submitted! Track it on your Dashboard.</span>
        <Link href="/dashboard" className="ml-auto underline font-semibold">
          Open Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div
      className={`mt-2.5 rounded-lg border p-3 space-y-2 ${
        lightMode ? "bg-amber-50 border-amber-200 text-slate-800" : "bg-[#1C2128] border-[#E3B341]/40 text-[#ADBAC7]"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#E3B341]">Confirm Resource Request</span>
        <span className="text-[11px] opacity-75">Review before submitting</span>
      </div>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Request title"
        className={`w-full rounded px-2.5 py-1.5 text-xs border ${
          lightMode ? "bg-white border-slate-300 text-slate-900" : "bg-[#22272E] border-[#444C56] text-[#CDD9E5]"
        }`}
      />
      <textarea
        rows={2}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Describe topics, semester, or paper year needed..."
        className={`w-full rounded px-2.5 py-1.5 text-xs border ${
          lightMode ? "bg-white border-slate-300 text-slate-900" : "bg-[#22272E] border-[#444C56] text-[#CDD9E5]"
        }`}
      />
      {err && <p className="text-[11px] text-[#F47067]">{err}</p>}
      <div className="flex items-center gap-2 justify-end">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="px-2.5 py-1 rounded text-xs border border-[#444C56] hover:bg-[#2D333B] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={submitRequest}
          disabled={submitting || !title.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-[#3FB950] text-[#1C2128] hover:bg-[#56D364] disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-3 h-3" />
          {submitting ? "Submitting..." : "Confirm & Submit"}
        </button>
      </div>
    </div>
  );
}

export function AiMessageContent({
  message,
  isLastAssistant = false,
  isStreaming = false,
  lightMode = false,
  onRegenerate,
  onFollowUpClick,
}) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const meta = message.metadata || {};

  const handleCopy = () => {
    navigator.clipboard?.writeText(message.content || "").catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const toggleSpeak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance((message.content || "").replace(/[#*`]/g, ""));
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="space-y-2.5">
      <div className="prose prose-sm max-w-none break-words leading-relaxed">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            code: ({ inline, className, children, ...props }) => (
              <CodeBlock inline={inline} className={className} lightMode={lightMode} {...props}>
                {children}
              </CodeBlock>
            ),
            a: ({ href, children }) => {
              const safeHref = typeof href === "string" && (href.startsWith("/") || href.startsWith("http://") || href.startsWith("https://")) ? href : "#";
              if (safeHref.startsWith("/")) {
                return (
                  <Link href={safeHref} className="text-[#539BF5] underline hover:text-[#6CB6FF]">
                    {children}
                  </Link>
                );
              }
              return (
                <a href={safeHref} target="_blank" rel="noopener noreferrer" className="text-[#539BF5] underline hover:text-[#6CB6FF]">
                  {children}
                </a>
              );
            },
            p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
            ul: ({ children }) => <ul className="list-disc pl-5 mb-2 space-y-1">{children}</ul>,
            ol: ({ children }) => <ol className="list-decimal pl-5 mb-2 space-y-1">{children}</ol>,
            h1: ({ children }) => <h4 className={`text-base font-bold mt-2 mb-1 ${lightMode ? "text-slate-900" : "text-[#CDD9E5]"}`}>{children}</h4>,
            h2: ({ children }) => <h4 className={`text-sm font-bold mt-2 mb-1 ${lightMode ? "text-slate-900" : "text-[#CDD9E5]"}`}>{children}</h4>,
            h3: ({ children }) => <h5 className={`text-sm font-semibold mt-2 mb-1 ${lightMode ? "text-slate-800" : "text-[#CDD9E5]"}`}>{children}</h5>,
            table: ({ children }) => (
              <div className="overflow-x-auto my-2">
                <table className="min-w-full text-xs border-collapse border border-[#444C56]">{children}</table>
              </div>
            ),
            th: ({ children }) => <th className="border border-[#444C56] px-2 py-1 bg-[#2D333B] text-left font-semibold">{children}</th>,
            td: ({ children }) => <td className="border border-[#444C56] px-2 py-1">{children}</td>,
            blockquote: ({ children }) => (
              <blockquote className="border-l-2 border-[#539BF5] pl-3 italic opacity-90 my-2">{children}</blockquote>
            ),
          }}
        >
          {message.content || ""}
        </ReactMarkdown>
      </div>

      {/* Document Citations */}
      {Array.isArray(meta.citations) && meta.citations.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {meta.citations.slice(0, 5).map((c, idx) =>
            c.viewUrl ? (
              <Link
                key={idx}
                href={c.viewUrl}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition-colors ${
                  lightMode
                    ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                    : "bg-[#1C2128] border-[#444C56] text-[#39C5CF] hover:border-[#39C5CF]"
                }`}
              >
                <BookOpen className="w-3 h-3" />
                {c.title} • p.{c.pageNumber}
              </Link>
            ) : (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                  lightMode ? "bg-slate-100 border-slate-200 text-slate-700" : "bg-[#1C2128] border-[#444C56] text-[#39C5CF]"
                }`}
              >
                <FileText className="w-3 h-3" />
                {c.title} • p.{c.pageNumber}
              </span>
            ),
          )}
        </div>
      )}

      {/* Interactive Resource Cards */}
      {Array.isArray(meta.resources) && meta.resources.length > 0 && (
        <div className="grid grid-cols-1 gap-2 pt-1">
          {meta.resources.slice(0, 5).map((r) => (
            <ResourceResultCard key={r.id} resource={r} lightMode={lightMode} />
          ))}
        </div>
      )}

      {/* Verified Navigation Action Buttons */}
      {Array.isArray(meta.navLinks) && meta.navLinks.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {meta.navLinks.map((nav, idx) => (
            <Link
              key={idx}
              href={nav.path}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#539BF5]/15 text-[#539BF5] border border-[#539BF5]/30 hover:bg-[#539BF5]/25 transition-colors"
            >
              <Compass className="w-3.5 h-3.5" />
              {nav.label}
            </Link>
          ))}
        </div>
      )}

      {/* Resource Request Draft Confirmation Card */}
      {meta.requestDraft && (
        <ResourceRequestConfirmCard draft={meta.requestDraft} lightMode={lightMode} />
      )}

      {/* Assistant Message Toolbar */}
      {!isStreaming && message.content && (
        <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/5 text-[11px]">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
              lightMode ? "text-slate-500 hover:text-slate-900" : "text-[#768390] hover:text-[#CDD9E5]"
            }`}
          >
            {copied ? <Check className="w-3 h-3 text-[#3FB950]" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy"}
          </button>

          {typeof window !== "undefined" && "speechSynthesis" in window && (
            <button
              type="button"
              onClick={toggleSpeak}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                lightMode ? "text-slate-500 hover:text-slate-900" : "text-[#768390] hover:text-[#CDD9E5]"
              }`}
            >
              {speaking ? <VolumeX className="w-3 h-3 text-[#F78166]" /> : <Volume2 className="w-3 h-3" />}
              {speaking ? "Stop audio" : "Listen"}
            </button>
          )}

          {isLastAssistant && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                lightMode ? "text-slate-500 hover:text-slate-900" : "text-[#768390] hover:text-[#CDD9E5]"
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              Regenerate
            </button>
          )}
        </div>
      )}

      {/* Follow-up Suggestions */}
      {isLastAssistant && !isStreaming && Array.isArray(meta.suggestions) && meta.suggestions.length > 0 && onFollowUpClick && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {meta.suggestions.map((sug, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onFollowUpClick(sug)}
              className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                lightMode
                  ? "bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-400 hover:text-blue-600"
                  : "bg-[#1C2128] border-[#444C56] text-[#ADBAC7] hover:border-[#539BF5] hover:text-[#539BF5]"
              }`}
            >
              {sug}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
