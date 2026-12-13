import { useState, useRef, useEffect } from "react";
import { Link } from "wouter";
import {
  Bot,
  X,
  Send,
  Sparkles,
  Loader2,
  Maximize2,
  Minimize2,
  Square,
  Plus,
  Trash2,
  Upload,
  FileText,
  Mic,
  MicOff,
  Sun,
  Moon,
  History,
  ExternalLink,
} from "lucide-react";
import { Button, Card } from "./ui-elements";
import { AnimatePresence, motion } from "framer-motion";
import { useListResources } from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { useAiChat } from "./ai/useAiChat";
import { AiMessageContent } from "./ai/AiMessageContent";

const SUGGESTED_CARDS = [
  { label: "Find DBMS Sem 4 notes", prompt: "Show me DBMS notes for semester 4" },
  { label: "Java PYQ papers", prompt: "Find Java programming previous-year question papers" },
  { label: "Explain a concept", prompt: "Explain Deadlock in Operating Systems with a simple example" },
  { label: "How to upload notes?", prompt: "How do I upload notes on EduShare?" },
];

export function AiChatbot({ resourceId = null }) {
  const { lang } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const chat = useAiChat({ initialResourceId: resourceId });
  const { data: resourcesData } = useListResources({ limit: 25 }, { query: { enabled: isOpen } });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat.messages, chat.isStreaming]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowAttachMenu(false);
    try {
      await chat.uploadDocument(file);
    } catch (err) {
      alert(err.message || "Failed to process file");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSend = (e) => {
    e?.preventDefault();
    if (!input.trim() || chat.isStreaming) return;
    const text = input.trim();
    setInput("");
    chat.sendMessage({ prompt: text, language: lang });
  };

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = lang === "mr" ? "mr-IN" : "en-IN";
    rec.interimResults = false;
    rec.onresult = (evt) => {
      const transcript = evt.results?.[0]?.[0]?.transcript || "";
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const supportsVoice =
    typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const light = chat.lightMode;
  const lastAssistantIdx = chat.messages.findLastIndex((m) => m.role === "assistant");

  return (
    <AnimatePresence mode="wait">
      {!isOpen ? (
        <motion.button
          key="ai-fab"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsOpen(true)}
          aria-label="Open AI Study Assistant"
          data-testid="ai-floating-launcher"
          className="fixed bottom-20 md:bottom-6 right-5 w-12 h-12 bg-[#22272E] hover:bg-[#2D333B] text-[#B083F0] rounded-full border border-[#539BF5]/60 hover:border-[#B083F0] shadow-lg shadow-black/30 flex items-center justify-center transition-colors duration-150 z-50 cursor-pointer gh-ring-pulse"
        >
          <Sparkles className="w-5 h-5" />
        </motion.button>
      ) : (
        <motion.div
          key="ai-panel"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className={
            isExpanded
              ? "fixed inset-0 md:inset-auto md:bottom-6 md:right-6 md:w-[640px] md:h-[78vh] md:max-h-[760px] z-50"
              : "fixed inset-0 md:inset-auto md:bottom-6 md:right-6 md:w-[420px] md:h-[580px] z-50"
          }
        >
          <Card
            className={`w-full h-full shadow-2xl flex flex-col overflow-hidden rounded-none md:rounded-xl border ${
              light ? "bg-white border-slate-200 text-slate-800" : "bg-[#22272E] border-[#444C56] text-[#ADBAC7]"
            }`}
          >
            {/* Header */}
            <div
              className={`px-3.5 py-2.5 border-b flex items-center justify-between shrink-0 ${
                light ? "bg-slate-50 border-slate-200 text-slate-900" : "bg-[#2D333B] border-[#444C56] text-[#CDD9E5]"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-md bg-[#539BF5]/15 border border-[#539BF5]/40 flex items-center justify-center text-[#539BF5] shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className={`font-semibold text-sm truncate ${light ? "text-slate-900" : "text-[#CDD9E5]"}`}>
                    EduShare AI Assistant
                  </h3>
                  {resourceId && (
                    <p className="text-[10px] text-[#3FB950] truncate">Grounded on Resource #{resourceId}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  title="Conversation history"
                  className="p-1.5 rounded-md hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <History className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={chat.startNewConversation}
                  title="New conversation"
                  className="p-1.5 rounded-md hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={chat.clearCurrentConversation}
                  title="Clear conversation"
                  className="p-1.5 rounded-md hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={chat.toggleTheme}
                  title={light ? "Switch to dark mode" : "Switch to light mode"}
                  className="p-1.5 rounded-md hover:bg-black/10 transition-colors cursor-pointer"
                >
                  {light ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded((v) => !v)}
                  title={isExpanded ? "Compact view" : "Expand view"}
                  className="hidden md:inline-flex p-1.5 rounded-md hover:bg-black/10 transition-colors cursor-pointer"
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <Link
                  href="/ai-chat"
                  onClick={() => setIsOpen(false)}
                  title="Open Full AI Studio"
                  className="p-1.5 rounded-md hover:bg-black/10 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close AI assistant"
                  className="p-1.5 rounded-md hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* History Drawer */}
            {showHistory && (
              <div
                className={`border-b max-h-44 overflow-y-auto p-2 space-y-1 shrink-0 ${
                  light ? "bg-slate-50 border-slate-200" : "bg-[#1C2128] border-[#444C56]"
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider opacity-60 px-2 py-1">
                  Recent Conversations
                </p>
                {chat.conversations.length === 0 ? (
                  <p className="text-xs opacity-60 px-2 py-1">No saved conversations yet.</p>
                ) : (
                  chat.conversations.slice(0, 8).map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          chat.selectConversation(c.id);
                          setShowHistory(false);
                        }}
                        className={`flex-1 text-left text-xs px-2 py-1.5 rounded truncate cursor-pointer ${
                          c.id === chat.activeConversationId
                            ? "bg-[#539BF5]/20 text-[#539BF5] font-medium"
                            : "hover:bg-black/10"
                        }`}
                      >
                        {c.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => chat.deleteConversation(c.id)}
                        className="p-1 opacity-60 hover:text-[#F47067] cursor-pointer"
                        aria-label="Delete conversation"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Quick Actions */}
            <div
              className={`px-3 py-2 border-b flex gap-1.5 overflow-x-auto shrink-0 scrollbar-hide ${
                light ? "bg-slate-50 border-slate-200" : "bg-[#1C2128] border-[#444C56]"
              }`}
            >
              <button
                type="button"
                onClick={() => chat.sendMessage({ prompt: "Summarize the selected notes into key points.", action: "summarize", language: lang })}
                className="text-xs bg-[#539BF5]/10 text-[#539BF5] border border-[#539BF5]/30 px-2.5 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
              >
                Summarize
              </button>
              <button
                type="button"
                onClick={() => chat.sendMessage({ prompt: "Generate 5 practice MCQs", action: "mcq", language: lang })}
                className="text-xs bg-[#B083F0]/10 text-[#B083F0] border border-[#B083F0]/30 px-2.5 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
              >
                Practice MCQs
              </button>
              <button
                type="button"
                onClick={() => chat.sendMessage({ prompt: "Show recently uploaded resources", language: lang })}
                className="text-xs bg-[#3FB950]/10 text-[#3FB950] border border-[#3FB950]/30 px-2.5 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
              >
                Recent Uploads
              </button>
            </div>

            {/* Messages */}
            <div className={`flex-1 overflow-y-auto p-3.5 space-y-3 ${light ? "bg-slate-50/60" : "bg-[#1C2128]"}`}>
              {chat.messages.length <= 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pb-1">
                  {SUGGESTED_CARDS.map((card) => (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => chat.sendMessage({ prompt: card.prompt, language: lang })}
                      className={`text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        light
                          ? "bg-white border-slate-200 hover:border-blue-400 text-slate-700"
                          : "bg-[#22272E] border-[#444C56] hover:border-[#539BF5] text-[#ADBAC7]"
                      }`}
                    >
                      <span className="font-semibold text-[#539BF5] block">{card.label}</span>
                      <span className="opacity-75 line-clamp-1">{card.prompt}</span>
                    </button>
                  ))}
                </div>
              )}

              {chat.messages.map((msg, idx) => (
                <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[90%] rounded-lg px-3.5 py-2.5 text-sm ${
                      msg.role === "user"
                        ? light
                          ? "bg-blue-600 text-white"
                          : "bg-[#539BF5]/15 border border-[#539BF5]/40 text-[#CDD9E5]"
                        : light
                          ? "bg-white border border-slate-200 text-slate-800 shadow-sm"
                          : "bg-[#22272E] border border-[#444C56] text-[#ADBAC7]"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <AiMessageContent
                        message={msg}
                        isLastAssistant={idx === lastAssistantIdx}
                        isStreaming={chat.isStreaming && idx === lastAssistantIdx}
                        lightMode={light}
                        onRegenerate={chat.regenerateLast}
                        onFollowUpClick={(q) => chat.sendMessage({ prompt: q, language: lang })}
                      />
                    )}
                  </div>
                </div>
              ))}

              {chat.isStreaming && (
                <div className="flex items-center gap-2 text-xs text-[#B083F0]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{chat.statusLabel || "Generating..."}</span>
                  <button
                    type="button"
                    onClick={chat.stopGenerating}
                    className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E5534B]/15 text-[#F47067] border border-[#E5534B]/40 cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Stop
                  </button>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Attached Pills */}
            {(chat.uploadedDocs.length > 0 || chat.selectedResources.length > 0 || chat.isUploading) && (
              <div className="px-3 py-1.5 border-t border-[#444C56] flex flex-wrap gap-1.5 bg-[#22272E]">
                {chat.isUploading && (
                  <span className="text-xs text-[#768390] flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> Indexing document...
                  </span>
                )}
                {chat.uploadedDocs.map((d) => (
                  <span
                    key={d.documentId}
                    className="inline-flex items-center gap-1 bg-[#39C5CF]/15 text-[#39C5CF] border border-[#39C5CF]/30 rounded px-2 py-0.5 text-[11px]"
                  >
                    <FileText className="w-3 h-3" />
                    <span className="truncate max-w-[140px]">{d.fileName}</span>
                    <button
                      type="button"
                      onClick={() => chat.setUploadedDocs((prev) => prev.filter((x) => x.documentId !== d.documentId))}
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {chat.selectedResources.map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1 bg-[#539BF5]/15 text-[#539BF5] border border-[#539BF5]/30 rounded px-2 py-0.5 text-[11px]"
                  >
                    <FileText className="w-3 h-3" />
                    <span className="truncate max-w-[140px]">{r.title}</span>
                    <button
                      type="button"
                      onClick={() => chat.setSelectedResources((prev) => prev.filter((x) => x.id !== r.id))}
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Input */}
            <form
              onSubmit={handleSend}
              className={`p-2.5 border-t flex items-center gap-1.5 shrink-0 relative ${
                light ? "bg-white border-slate-200" : "bg-[#22272E] border-[#444C56]"
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".pdf,.txt,.md"
              />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAttachMenu((v) => !v)}
                  aria-label="Attach document"
                  className="h-9 w-9 rounded-md flex items-center justify-center hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                {showAttachMenu && (
                  <div className="absolute bottom-full left-0 mb-2 w-60 max-h-56 overflow-y-auto bg-[#22272E] border border-[#444C56] rounded-lg shadow-xl p-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full text-left px-2.5 py-2 text-xs text-[#539BF5] hover:bg-[#2D333B] rounded flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload PDF / TXT / MD...
                    </button>
                    <div className="px-2 py-1 text-[10px] uppercase text-[#768390] border-t border-[#373E47] mt-1">
                      EduShare Resources
                    </div>
                    {resourcesData?.resources?.slice(0, 10).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          chat.setSelectedResources((prev) =>
                            prev.some((x) => x.id === r.id) ? prev : [...prev.slice(-2), r],
                          );
                          setShowAttachMenu(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 text-xs text-[#ADBAC7] hover:bg-[#2D333B] rounded truncate cursor-pointer"
                      >
                        {r.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything or search notes..."
                className={`flex-1 h-9 rounded-md border px-3 text-sm focus:outline-none focus:border-[#539BF5] ${
                  light
                    ? "bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400"
                    : "bg-[#1C2128] border-[#444C56] text-[#CDD9E5] placeholder:text-[#768390]"
                }`}
              />

              {supportsVoice && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  aria-label={isListening ? "Stop voice input" : "Start voice input"}
                  className={`h-9 w-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                    isListening ? "bg-[#E5534B]/20 text-[#F47067]" : "hover:bg-black/10"
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}

              <Button
                type="submit"
                size="icon"
                variant="primary"
                disabled={!input.trim() || chat.isStreaming}
                className="shrink-0"
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
