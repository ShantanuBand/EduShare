import { useState, useRef, useEffect, useCallback } from "react";

const WELCOME_MSG = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm your **EduShare AI Study Assistant**. Ask me to find study notes or PYQs, explain concepts step-by-step, analyze attached PDFs, generate practice quizzes, or guide you through EduShare features.",
  metadata: {},
};

export function useAiChat({ initialResourceId = null } = {}) {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [statusLabel, setStatusLabel] = useState("");
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedResources, setSelectedResources] = useState([]);
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [lightMode, setLightMode] = useState(() => {
    try {
      return localStorage.getItem("edushare_ai_theme") === "light";
    } catch {
      return false;
    }
  });

  const abortRef = useRef(null);

  const toggleTheme = useCallback(() => {
    setLightMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("edushare_ai_theme", next ? "light" : "dark");
      } catch {}
      return next;
    });
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/conversations", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setConversations(Array.isArray(data) ? data : []);
      }
    } catch {}
  }, []);

  const loadPreferences = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/preferences", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setPersonalizationEnabled(data.personalizationEnabled !== false);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadConversations();
    loadPreferences();
  }, [loadConversations, loadPreferences]);

  const togglePersonalization = async () => {
    const next = !personalizationEnabled;
    setPersonalizationEnabled(next);
    try {
      await fetch("/api/ai/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ personalizationEnabled: next }),
      });
    } catch {}
  };

  const selectConversation = async (convId) => {
    if (!convId) {
      setActiveConversationId(null);
      setMessages([WELCOME_MSG]);
      return;
    }
    try {
      const res = await fetch(`/api/ai/conversations/${convId}`, { credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      setActiveConversationId(convId);
      const loaded = Array.isArray(data.messages) && data.messages.length > 0
        ? data.messages
        : [WELCOME_MSG];
      setMessages(loaded);
    } catch {}
  };

  const startNewConversation = () => {
    if (abortRef.current) abortRef.current.abort();
    setIsStreaming(false);
    setActiveConversationId(null);
    setMessages([WELCOME_MSG]);
  };

  const clearCurrentConversation = async () => {
    if (abortRef.current) abortRef.current.abort();
    setIsStreaming(false);
    if (activeConversationId) {
      await fetch(`/api/ai/conversations/${activeConversationId}/messages`, {
        method: "DELETE",
        credentials: "include",
      }).catch(() => {});
    }
    setMessages([WELCOME_MSG]);
  };

  const deleteConversation = async (convId) => {
    await fetch(`/api/ai/conversations/${convId}`, {
      method: "DELETE",
      credentials: "include",
    }).catch(() => {});
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConversationId === convId) {
      startNewConversation();
    }
  };

  const uploadDocument = async (file) => {
    if (!file) return null;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/ai/extract-text", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setUploadedDocs((prev) => [
        ...prev.filter((d) => d.documentId !== data.documentId).slice(-2),
        data,
      ]);
      return data;
    } finally {
      setIsUploading(false);
    }
  };

  const stopGenerating = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsStreaming(false);
    setStatusLabel("");
  };

  const sendMessage = async ({
    prompt,
    action = "qa",
    mode = "general",
    language = "en",
  }) => {
    const clean = (prompt || "").trim();
    if ((!clean && action === "qa") || isStreaming) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      role: "user",
      content: clean || `Action: ${action}`,
      metadata: {},
    };
    const assistantMsgId = `a_${Date.now() + 1}`;
    const placeholderAssistant = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      metadata: {},
    };

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setIsStreaming(true);
    setStatusLabel("Thinking...");

    const controller = new AbortController();
    abortRef.current = controller;

    const rIds = [
      ...selectedResources.map((r) => r.id),
      ...(initialResourceId ? [Number(initialResourceId)] : []),
    ].filter((v, i, arr) => v && arr.indexOf(v) === i);

    const dIds = uploadedDocs.map((d) => d.documentId).filter(Boolean);

    try {
      const res = await fetch("/api/ai/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: activeConversationId || undefined,
          prompt: clean,
          action,
          mode,
          language,
          resourceIds: rIds.slice(0, 3),
          documentIds: dIds.slice(0, 3),
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || errData.error || "Failed to connect to AI service");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const rawEvent of events) {
          const lines = rawEvent.split("\n");
          let evType = "message";
          let evData = "";
          for (const line of lines) {
            if (line.startsWith("event:")) evType = line.slice(6).trim();
            else if (line.startsWith("data:")) evData += line.slice(5).trim();
          }
          if (!evData) continue;
          let parsed;
          try {
            parsed = JSON.parse(evData);
          } catch {
            continue;
          }

          if (evType === "meta" && parsed.conversationId) {
            setActiveConversationId(parsed.conversationId);
          } else if (evType === "status" && parsed.tool) {
            const labelMap = {
              search_resources: "Searching EduShare resources...",
              get_trending_or_recent_resources: "Checking latest resources...",
              get_student_context: "Personalizing for your semester...",
              get_pyq_insights: "Analyzing PYQ database...",
              get_app_navigation_help: "Finding app guide...",
              prepare_resource_request: "Drafting resource request...",
              assist_contributor_upload: "Checking duplicates & metadata...",
            };
            setStatusLabel(labelMap[parsed.tool] || "Retrieving data...");
          } else if (evType === "delta" && parsed.text) {
            setStatusLabel("");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: (m.content || "") + parsed.text } : m,
              ),
            );
          } else if (evType === "done") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, id: parsed.messageId || m.id, metadata: parsed.metadata || {} }
                  : m,
              ),
            );
            if (parsed.conversationId) {
              setActiveConversationId(parsed.conversationId);
              loadConversations();
            }
          } else if (evType === "error") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: m.content || parsed.message || "AI stream interrupted." }
                  : m,
              ),
            );
          }
        }
      }
    } catch (err) {
      if (err.name === "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId && !m.content
              ? { ...m, content: "_Generation stopped._" }
              : m,
          ),
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: `Sorry, I couldn't complete that request (${err.message}).` }
              : m,
          ),
        );
      }
    } finally {
      setIsStreaming(false);
      setStatusLabel("");
      abortRef.current = null;
    }
  };

  const regenerateLast = () => {
    if (isStreaming) return;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setMessages((prev) => {
      const idx = prev.findLastIndex((m) => m.role === "assistant");
      return idx >= 0 ? prev.slice(0, idx) : prev;
    });
    sendMessage({ prompt: lastUser.content });
  };

  return {
    conversations,
    activeConversationId,
    messages,
    isStreaming,
    statusLabel,
    personalizationEnabled,
    isUploading,
    selectedResources,
    setSelectedResources,
    uploadedDocs,
    setUploadedDocs,
    lightMode,
    toggleTheme,
    togglePersonalization,
    selectConversation,
    startNewConversation,
    clearCurrentConversation,
    deleteConversation,
    uploadDocument,
    stopGenerating,
    sendMessage,
    regenerateLast,
  };
}
