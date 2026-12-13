import { useState, useRef, useEffect } from "react";
import { Layout } from "@/components/layout";
import { Card, Button } from "@/components/ui-elements";
import {
  Bot,
  Send,
  Loader2,
  Sparkles,
  FileText,
  Plus,
  X,
  Upload,
  Square,
  Trash2,
  MessageSquare,
  Menu,
  GraduationCap,
  BookOpen,
  Sun,
  Moon,
  SlidersHorizontal,
  Mic,
  MicOff,
} from "lucide-react";
import { useListResources } from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { useAiChat } from "@/components/ai/useAiChat";
import { AiMessageContent } from "@/components/ai/AiMessageContent";
import { AiQuizPanel } from "@/components/ai/AiQuizPanel";

const WELCOME_CARDS = [
  {
    title: "Smart Resource Search",
    prompt: "Show me DBMS notes for semester 4",
    desc: "Natural-language search across approved PDFs, notes & PYQs",
    accent: "text-[#539BF5]",
  },
  {
    title: "Exam Preparation",
    prompt: "Create a 5-day revision plan and important questions for Operating Systems",
    desc: "Mock questions, flashcards & daily study schedules",
    accent: "text-[#B083F0]",
  },
  {
    title: "Concept Tutor",
    prompt: "Explain B+ Trees vs B-Trees with step-by-step insertion example",
    desc: "Step-by-step explanations, math & code walkthroughs",
    accent: "text-[#3FB950]",
  },
  {
    title: "App & Contribution Help",
    prompt: "How do I upload notes and check my saved bookmarks?",
    desc: "Verified navigation routes & contributor upload guidance",
    accent: "text-[#E3B341]",
  },
];

export default function AiChatPage() {
  const { lang } = useI18n();
  const chat = useAiChat();
  const [activeTab, setActiveTab] = useState("chat");
  const [input, setInput] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const dropdownRef = useRef(null);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const { data: resourcesData, isLoading: resourcesLoading } = useListResources({ limit: 50 });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat.messages, chat.isStreaming]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsDropdownOpen(false);
    try {
      await chat.uploadDocument(file);
    } catch (err) {
      alert(`Failed to process file: ${err.message}`);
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
  const totalAttached = chat.selectedResources.length + chat.uploadedDocs.length;

  return (
    <Layout>
      <div className="max-w-7xl mx-auto flex flex-col h-[calc(100vh-10.5rem)] min-h-[560px]">
        {/* Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle conversation history"
              className="lg:hidden p-2 rounded-md border border-[#444C56] bg-[#22272E] text-[#ADBAC7] hover:text-[#CDD9E5] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="p-2 bg-[#22272E] border border-[#444C56] rounded-lg text-[#539BF5]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#CDD9E5]">
                AI Study Assistant
              </h1>
              <p className="text-xs text-[#768390]">
                Real-time resource search, RAG document studio, exam prep & navigation guide
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switch */}
            <div className="inline-flex rounded-lg border border-[#444C56] bg-[#22272E] p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === "chat" ? "bg-[#539BF5] text-[#1C2128]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Chat & RAG
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("quiz")}
                className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === "quiz" ? "bg-[#B083F0] text-[#1C2128]" : "text-[#ADBAC7] hover:text-[#CDD9E5]"
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Exam Prep Quiz
              </button>
            </div>

            {/* Personalization Toggle */}
            <button
              type="button"
              onClick={chat.togglePersonalization}
              title="Toggle personalized recommendations based on your semester & branch"
              className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                chat.personalizationEnabled
                  ? "border-[#3FB950]/40 bg-[#3FB950]/10 text-[#3FB950]"
                  : "border-[#444C56] bg-[#22272E] text-[#768390]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {chat.personalizationEnabled ? "Personalized: On" : "Personalized: Off"}
              </span>
            </button>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={chat.toggleTheme}
              title={light ? "Switch AI workspace to dark mode" : "Switch AI workspace to light mode"}
              className="p-2 rounded-md border border-[#444C56] bg-[#22272E] text-[#ADBAC7] hover:text-[#CDD9E5] cursor-pointer"
            >
              {light ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Main Workspace */}
        <div className="flex-1 flex gap-3 min-h-0 relative">
          {/* Conversation History Sidebar */}
          <Card
            className={`${
              sidebarOpen ? "fixed inset-y-16 left-0 z-40 w-72 flex" : "hidden"
            } lg:static lg:flex lg:w-64 shrink-0 flex-col border ${
              light ? "bg-white border-slate-200 text-slate-800" : "bg-[#22272E] border-[#444C56]"
            }`}
          >
            <div className="p-3 border-b border-[#444C56] flex items-center justify-between gap-2">
              <Button size="sm" variant="primary" className="flex-1" onClick={chat.startNewConversation}>
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                New Chat
              </Button>
              {sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="lg:hidden p-1.5 rounded hover:bg-black/10"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider opacity-60">
                History
              </p>
              {chat.conversations.length === 0 ? (
                <p className="px-2 py-4 text-xs opacity-60 text-center">
                  Start a conversation to save your study history.
                </p>
              ) : (
                chat.conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`group flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors ${
                      conv.id === chat.activeConversationId
                        ? "bg-[#539BF5]/15 text-[#539BF5]"
                        : "hover:bg-[#2D333B]/60"
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <button
                      type="button"
                      onClick={() => {
                        chat.selectConversation(conv.id);
                        setSidebarOpen(false);
                      }}
                      className="flex-1 text-left text-xs truncate cursor-pointer"
                    >
                      {conv.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => chat.deleteConversation(conv.id)}
                      aria-label="Delete conversation"
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-[#F47067] transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {chat.activeConversationId && (
              <div className="p-2.5 border-t border-[#444C56]">
                <button
                  type="button"
                  onClick={chat.clearCurrentConversation}
                  className="w-full text-xs py-1.5 rounded border border-[#444C56] hover:border-[#E5534B]/50 hover:text-[#F47067] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear messages
                </button>
              </div>
            )}
          </Card>

          {/* Chat / Quiz Card */}
          <Card
            className={`flex-1 flex flex-col overflow-hidden border ${
              light ? "bg-white border-slate-200 text-slate-800" : "bg-[#22272E] border-[#444C56]"
            }`}
          >
            {activeTab === "quiz" ? (
              <AiQuizPanel
                selectedResources={chat.selectedResources}
                uploadedDocs={chat.uploadedDocs}
                lightMode={light}
              />
            ) : (
              <>
                {/* Quick Actions Bar */}
                <div
                  className={`px-4 py-2 border-b flex gap-2 overflow-x-auto shrink-0 scrollbar-hide ${
                    light ? "bg-slate-50 border-slate-200" : "bg-[#1C2128] border-[#444C56]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => chat.sendMessage({ prompt: "Summarize the selected document(s) with page references.", action: "summarize", language: lang })}
                    className="text-xs bg-[#539BF5]/10 text-[#539BF5] border border-[#539BF5]/30 hover:border-[#539BF5] px-3 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
                  >
                    Summarize
                  </button>
                  <button
                    type="button"
                    onClick={() => chat.sendMessage({ prompt: "Extract important topics and key definitions from the document.", action: "important_topics", language: lang })}
                    className="text-xs bg-[#3FB950]/10 text-[#3FB950] border border-[#3FB950]/30 hover:border-[#3FB950] px-3 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
                  >
                    Key Topics & Definitions
                  </button>
                  <button
                    type="button"
                    onClick={() => chat.sendMessage({ prompt: "Generate concise revision notes from these materials.", action: "revision_notes", language: lang })}
                    className="text-xs bg-[#39C5CF]/10 text-[#39C5CF] border border-[#39C5CF]/30 hover:border-[#39C5CF] px-3 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
                  >
                    Revision Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => chat.sendMessage({ prompt: "Create 6 flashcards (Q: / A:) for quick revision.", action: "flashcards", language: lang })}
                    className="text-xs bg-[#B083F0]/10 text-[#B083F0] border border-[#B083F0]/30 hover:border-[#B083F0] px-3 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
                  >
                    Flashcards
                  </button>
                  {totalAttached >= 2 && (
                    <button
                      type="button"
                      onClick={() => chat.sendMessage({ prompt: "Compare the attached study resources and highlight unique topics.", action: "compare", language: lang })}
                      className="text-xs bg-[#E3B341]/15 text-[#E3B341] border border-[#E3B341]/40 px-3 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
                    >
                      Compare Selected ({totalAttached})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => chat.sendMessage({ prompt: "Build a daily study schedule and personalized revision plan for my semester.", action: "study_plan", language: lang })}
                    className="text-xs bg-[#F78166]/10 text-[#F78166] border border-[#F78166]/30 px-3 py-1 rounded-full whitespace-nowrap font-medium cursor-pointer"
                  >
                    Study Plan
                  </button>
                </div>

                {/* Chat Messages */}
                <div className={`flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 ${light ? "bg-slate-50/70" : "bg-[#1C2128]"}`}>
                  {chat.messages.length <= 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
                      {WELCOME_CARDS.map((card) => (
                        <button
                          key={card.title}
                          type="button"
                          onClick={() => chat.sendMessage({ prompt: card.prompt, language: lang })}
                          className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                            light
                              ? "bg-white border-slate-200 hover:border-blue-400 text-slate-700"
                              : "bg-[#22272E] border-[#444C56] hover:border-[#539BF5] text-[#ADBAC7]"
                          }`}
                        >
                          <p className={`text-xs font-semibold ${card.accent}`}>{card.title}</p>
                          <p className={`text-sm font-medium mt-0.5 ${light ? "text-slate-900" : "text-[#CDD9E5]"}`}>
                            {card.prompt}
                          </p>
                          <p className="text-xs opacity-70 mt-1">{card.desc}</p>
                        </button>
                      ))}
                    </div>
                  )}

                  {chat.messages.map((msg, idx) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div className="flex items-end gap-2.5 max-w-[92%] sm:max-w-[82%]">
                        {msg.role === "assistant" && (
                          <div className="w-7 h-7 rounded-md bg-[#22272E] border border-[#444C56] flex items-center justify-center shrink-0 mb-0.5 text-[#539BF5]">
                            <Bot className="w-4 h-4" />
                          </div>
                        )}
                        <div
                          className={`rounded-lg px-4 py-3 text-sm ${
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
                    </div>
                  ))}

                  {chat.isStreaming && (
                    <div className="flex items-center gap-2.5 text-xs text-[#539BF5]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{chat.statusLabel || "Streaming response..."}</span>
                      <button
                        type="button"
                        onClick={chat.stopGenerating}
                        className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#E5534B]/15 text-[#F47067] border border-[#E5534B]/40 cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        Stop generating
                      </button>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer Area */}
                <div
                  className={`p-3 sm:p-4 border-t shrink-0 relative ${
                    light ? "bg-white border-slate-200" : "bg-[#22272E] border-[#444C56]"
                  }`}
                >
                  <form id="ai-chat-form" onSubmit={handleSend} className="flex gap-2 items-end">
                    <div
                      className={`flex-1 min-h-[44px] rounded-lg border focus-within:border-[#539BF5] focus-within:ring-2 focus-within:ring-[#539BF5]/25 transition-colors flex flex-wrap items-center p-1 gap-1 relative ${
                        light ? "bg-slate-50 border-slate-300" : "bg-[#1C2128] border-[#444C56]"
                      }`}
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                        className="hidden"
                        accept=".pdf,.txt,.md"
                      />

                      {/* Attach Dropdown */}
                      <div className="relative" ref={dropdownRef}>
                        <button
                          type="button"
                          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                          aria-label="Attach document"
                          className="h-9 w-9 shrink-0 flex items-center justify-center text-[#768390] hover:text-[#539BF5] hover:bg-[#2D333B]/40 rounded-md transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>

                        {isDropdownOpen && (
                          <div className="absolute bottom-full left-0 mb-2 w-72 max-h-64 overflow-y-auto bg-[#22272E] border border-[#444C56] rounded-lg shadow-xl shadow-black/40 z-30 flex flex-col p-1.5">
                            <div className="px-2.5 py-1 text-[11px] font-semibold text-[#768390] uppercase tracking-wider border-b border-[#373E47]">
                              Upload Study File (PDF, TXT, MD)
                            </div>
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="text-left px-2.5 py-2 text-xs sm:text-sm text-[#539BF5] hover:bg-[#2D333B] rounded-md flex items-center gap-2 transition-colors my-1 font-medium cursor-pointer"
                            >
                              <Upload className="w-4 h-4 shrink-0" />
                              <span className="truncate">Upload from device...</span>
                            </button>

                            <div className="px-2.5 py-1 text-[11px] font-semibold text-[#768390] uppercase tracking-wider border-t border-[#373E47]">
                              Attach EduShare Resource (up to 3)
                            </div>
                            {resourcesLoading ? (
                              <div className="p-3 text-xs text-[#768390] text-center">Loading...</div>
                            ) : (
                              resourcesData?.resources?.map((res) => (
                                <button
                                  key={res.id}
                                  type="button"
                                  onClick={() => {
                                    chat.setSelectedResources((prev) =>
                                      prev.some((x) => x.id === res.id) ? prev : [...prev.slice(-2), res],
                                    );
                                    setIsDropdownOpen(false);
                                  }}
                                  className="text-left px-2.5 py-1.5 text-xs text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5] rounded-md flex items-center gap-2 transition-colors cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0 text-[#768390]" />
                                  <span className="truncate">{res.title}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      {/* Attached Resource & Document Pills */}
                      {chat.isUploading && (
                        <div className="flex items-center gap-1.5 bg-[#2D333B] text-[#768390] border border-[#444C56] rounded-md px-2.5 py-1 text-xs animate-pulse shrink-0">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Indexing...</span>
                        </div>
                      )}

                      {chat.uploadedDocs.map((doc) => (
                        <div
                          key={doc.documentId}
                          className="flex items-center gap-1.5 bg-[#39C5CF]/15 text-[#39C5CF] border border-[#39C5CF]/30 rounded-md px-2.5 py-1 text-xs font-medium shrink-0 max-w-[200px]"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{doc.fileName}</span>
                          <button
                            type="button"
                            onClick={() =>
                              chat.setUploadedDocs((prev) => prev.filter((x) => x.documentId !== doc.documentId))
                            }
                            className="shrink-0 p-0.5 hover:bg-[#39C5CF]/20 rounded cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      {chat.selectedResources.map((res) => (
                        <div
                          key={res.id}
                          className="flex items-center gap-1.5 bg-[#539BF5]/15 text-[#539BF5] border border-[#539BF5]/30 rounded-md px-2.5 py-1 text-xs font-medium shrink-0 max-w-[200px]"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{res.title}</span>
                          <button
                            type="button"
                            onClick={() =>
                              chat.setSelectedResources((prev) => prev.filter((x) => x.id !== res.id))
                            }
                            className="shrink-0 p-0.5 hover:bg-[#539BF5]/20 rounded cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      <input
                        placeholder={
                          totalAttached > 0
                            ? "Ask about attached document(s), compare, or quiz..."
                            : "Ask a study question, search notes (e.g. DBMS Sem 4), or get app help..."
                        }
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        className={`flex-1 min-w-[140px] h-9 bg-transparent px-2 text-sm focus:outline-none ${
                          light ? "text-slate-900 placeholder:text-slate-400" : "text-[#CDD9E5] placeholder:text-[#768390]"
                        }`}
                      />

                      {supportsVoice && (
                        <button
                          type="button"
                          onClick={toggleVoiceInput}
                          aria-label={isListening ? "Stop voice input" : "Voice input"}
                          className={`h-8 w-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                            isListening ? "bg-[#E5534B]/20 text-[#F47067]" : "text-[#768390] hover:text-[#539BF5]"
                          }`}
                        >
                          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        </button>
                      )}
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      disabled={!input.trim() || chat.isStreaming}
                      className="px-4 sm:px-5 h-11 shrink-0"
                    >
                      <Send className="w-4 h-4 sm:mr-1.5" />
                      <span className="hidden sm:inline">Send</span>
                    </Button>
                  </form>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </Layout>
  );
}
