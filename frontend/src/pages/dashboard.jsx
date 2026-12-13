import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { Card, Badge, Button, Input } from "@/components/ui-elements";
import { useAuth } from "@/lib/auth";
import {
  LayoutDashboard,
  Clock,
  Download,
  Heart,
  Bookmark,
  Sparkles,
  Upload,
  Search,
  Megaphone,
  CalendarClock,
  CheckSquare,
  Square,
  Plus,
  Trash2,
  FileText,
  ThumbsUp,
  HelpCircle,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";

export default function DashboardPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState("");
  const [sylSubject, setSylSubject] = useState("");
  const [sylTopic, setSylTopic] = useState("");
  const [requests, setRequests] = useState([]);
  const [reqTitle, setReqTitle] = useState("");
  const [reqSubject, setReqSubject] = useState("");

  const loadDashboard = () => {
    setLoading(true);
    fetch("/api/dashboard", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
    fetch("/api/resource-requests", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => Array.isArray(rows) && setRequests(rows))
      .catch(() => {});
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const addCountdown = async (e) => {
    e.preventDefault();
    if (!examTitle.trim() || !examDate) return;
    await fetch("/api/dashboard/countdowns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ title: examTitle.trim(), examDate }),
    });
    setExamTitle("");
    setExamDate("");
    loadDashboard();
  };

  const deleteCountdown = async (id) => {
    await fetch(`/api/dashboard/countdowns/${id}`, { method: "DELETE", credentials: "include" });
    loadDashboard();
  };

  const addSyllabus = async (e) => {
    e.preventDefault();
    if (!sylSubject.trim() || !sylTopic.trim()) return;
    await fetch("/api/dashboard/syllabus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ subjectName: sylSubject.trim(), topic: sylTopic.trim() }),
    });
    setSylTopic("");
    loadDashboard();
  };

  const toggleSyllabus = async (item) => {
    await fetch(`/api/dashboard/syllabus/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ completed: !item.completed }),
    });
    loadDashboard();
  };

  const deleteSyllabus = async (id) => {
    await fetch(`/api/dashboard/syllabus/${id}`, { method: "DELETE", credentials: "include" });
    loadDashboard();
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center py-20">
          <div className="animate-spin w-7 h-7 border-2 border-[#539BF5] border-t-transparent rounded-full" />
        </div>
      </Layout>
    );
  }

  const ResourceMiniList = ({ items, emptyText }) =>
    !items || items.length === 0 ? (
      <p className="text-xs text-[#768390] py-4 text-center">{emptyText}</p>
    ) : (
      <div className="divide-y divide-[#373E47]">
        {items.slice(0, 5).map((r) => (
          <Link key={r.id} href={`/resource/${r.id}`}>
            <div className="py-2.5 flex items-center justify-between gap-3 hover:bg-[#2D333B]/40 px-2 rounded cursor-pointer transition-colors">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#CDD9E5] truncate">{r.title}</p>
                <p className="text-xs text-[#768390] truncate">
                  {r.subject || r.fileType} {r.semester ? `• Sem ${r.semester}` : ""}
                </p>
              </div>
              <Badge variant="secondary" className="text-[10px] shrink-0 font-mono">
                {r.fileType}
              </Badge>
            </div>
          </Link>
        ))}
      </div>
    );

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#CDD9E5] flex items-center gap-3">
              <div className="p-2.5 bg-[#22272E] border border-[#444C56] text-[#3FB950] rounded-lg">
                <LayoutDashboard className="w-5 h-5" />
              </div>
              Student Dashboard
            </h1>
            <p className="text-sm text-[#768390] mt-1">
              Welcome back, {user?.name}. Track your study progress, recent reads, and exam countdowns.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/upload">
              <Button size="sm">
                <Upload className="w-4 h-4 mr-1.5" /> Upload Material
              </Button>
            </Link>
            <Link href="/pyq-analyzer">
              <Button variant="outline" size="sm">
                <Sparkles className="w-4 h-4 mr-1.5 text-[#B083F0]" /> PYQ Intelligence
              </Button>
            </Link>
          </div>
        </div>

        {/* Announcements */}
        {data?.announcements?.length > 0 && (
          <Card className="p-4 border border-[#539BF5]/40 bg-[#539BF5]/10">
            <div className="flex items-start gap-3">
              <Megaphone className="w-5 h-5 text-[#539BF5] shrink-0 mt-0.5" />
              <div className="space-y-1">
                {data.announcements.map((a) => (
                  <div key={a.id}>
                    <p className="text-sm font-semibold text-[#CDD9E5]">{a.title}</p>
                    <p className="text-xs text-[#ADBAC7]">{a.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* Recent Searches */}
        {data?.recentSearches?.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#768390] flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" /> Recent searches:
            </span>
            {data.recentSearches.map((s) => (
              <button
                key={s.id}
                onClick={() => setLocation(`/?search=${encodeURIComponent(s.query)}`)}
                className="px-2.5 py-1 rounded-full text-xs bg-[#22272E] border border-[#444C56] text-[#539BF5] hover:border-[#539BF5] cursor-pointer"
              >
                {s.query}
              </button>
            ))}
          </div>
        )}

        {/* Main Activity Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <Card className="p-5 border border-[#444C56] bg-[#22272E]">
            <h2 className="text-sm font-semibold text-[#CDD9E5] mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#539BF5]" />
              Recently Viewed
            </h2>
            <ResourceMiniList items={data?.recentlyViewed} emptyText="No recently viewed documents yet." />
          </Card>

          <Card className="p-5 border border-[#444C56] bg-[#22272E]">
            <h2 className="text-sm font-semibold text-[#CDD9E5] mb-3 flex items-center gap-2">
              <Download className="w-4 h-4 text-[#3FB950]" />
              Recent Downloads
            </h2>
            <ResourceMiniList items={data?.recentDownloads} emptyText="No downloads recorded yet." />
          </Card>

          <Card className="p-5 border border-[#444C56] bg-[#22272E]">
            <h2 className="text-sm font-semibold text-[#CDD9E5] mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B083F0]" />
              Recommended For You
            </h2>
            <ResourceMiniList items={data?.recommended} emptyText="Update your branch/semester in Profile for recommendations." />
          </Card>

          <Card className="p-5 border border-[#444C56] bg-[#22272E]">
            <h2 className="text-sm font-semibold text-[#CDD9E5] mb-3 flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#F78166]" />
              Favourite Resources
            </h2>
            <ResourceMiniList items={data?.favorites} emptyText="Like resources to save them to favourites." />
          </Card>

          <Card className="p-5 border border-[#444C56] bg-[#22272E]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#CDD9E5] flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#E3B341]" />
                Bookmarked Notes
              </h2>
              <Link href="/bookmarks" className="text-xs text-[#539BF5] hover:underline">
                Manage Folders
              </Link>
            </div>
            <ResourceMiniList items={data?.bookmarks} emptyText="No bookmarked notes yet." />
          </Card>

          <Card className="p-5 border border-[#444C56] bg-[#22272E]">
            <h2 className="text-sm font-semibold text-[#CDD9E5] mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#39C5CF]" />
              Your Latest Uploads
            </h2>
            {!data?.latestUploads || data.latestUploads.length === 0 ? (
              <p className="text-xs text-[#768390] py-4 text-center">You have not uploaded any materials yet.</p>
            ) : (
              <div className="divide-y divide-[#373E47]">
                {data.latestUploads.slice(0, 5).map((u) => (
                  <Link key={u.id} href={`/resource/${u.id}`}>
                    <div className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#2D333B]/40 px-2 rounded cursor-pointer">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#CDD9E5] truncate">{u.title}</p>
                        {u.rejectionReason && (
                          <p className="text-[11px] text-[#F47067] truncate">Reason: {u.rejectionReason}</p>
                        )}
                      </div>
                      <Badge
                        variant={
                          u.status === "approved"
                            ? "success"
                            : u.status === "rejected"
                              ? "destructive"
                              : "secondary"
                        }
                        className="text-[10px] shrink-0"
                      >
                        {u.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Exam Countdown & Syllabus Tracker */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Exam Countdown */}
          <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-4">
            <h2 className="text-base font-semibold text-[#CDD9E5] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#F78166]" />
              Exam Countdown
            </h2>
            <form onSubmit={addCountdown} className="flex flex-col sm:flex-row gap-2">
              <Input
                placeholder="Exam title (e.g. OS Endsem)"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="flex-1 h-9"
              />
              <Input
                type="date"
                aria-label="Exam Date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="sm:w-40 h-9"
              />
              <Button type="submit" size="sm" variant="outline" aria-label="Add exam countdown">
                <Plus className="w-4 h-4" />
              </Button>
            </form>
            <div className="space-y-2">
              {data?.countdowns?.length === 0 && (
                <p className="text-xs text-[#768390] text-center py-3">Add your upcoming exam dates to track days left.</p>
              )}
              {data?.countdowns?.map((c) => {
                const days = differenceInDays(new Date(c.examDate), new Date());
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 rounded-md bg-[#1C2128] border border-[#444C56]"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#CDD9E5]">{c.title}</p>
                      <p className="text-xs text-[#768390]">
                        {format(new Date(c.examDate), "MMM d, yyyy")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={days <= 7 ? "destructive" : "default"} className="font-mono">
                        {days >= 0 ? `${days}d left` : "Completed"}
                      </Badge>
                      <button
                        onClick={() => deleteCountdown(c.id)}
                        aria-label="Delete exam countdown"
                        className="text-[#768390] hover:text-[#F47067] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Syllabus Tracker */}
          <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-4">
            <h2 className="text-base font-semibold text-[#CDD9E5] flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-[#3FB950]" />
              Syllabus Tracker
            </h2>
            <form onSubmit={addSyllabus} className="flex flex-col sm:flex-row gap-2">
              <Input
                placeholder="Subject (e.g. DBMS)"
                value={sylSubject}
                onChange={(e) => setSylSubject(e.target.value)}
                className="sm:w-36 h-9"
              />
              <Input
                placeholder="Unit / Topic (e.g. Normalization)"
                value={sylTopic}
                onChange={(e) => setSylTopic(e.target.value)}
                className="flex-1 h-9"
              />
              <Button type="submit" size="sm" variant="outline" aria-label="Add syllabus topic">
                <Plus className="w-4 h-4" />
              </Button>
            </form>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {data?.syllabusProgress?.length === 0 && (
                <p className="text-xs text-[#768390] text-center py-3">Add syllabus units to track completion.</p>
              )}
              {data?.syllabusProgress?.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2.5 rounded-md bg-[#1C2128] border border-[#444C56]"
                >
                  <button
                    onClick={() => toggleSyllabus(item)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    {item.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#3FB950] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-[#768390] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm truncate ${
                          item.completed ? "line-through text-[#768390]" : "text-[#CDD9E5]"
                        }`}
                      >
                        {item.topic}
                      </p>
                      <p className="text-[11px] text-[#768390]">{item.subjectName}</p>
                    </div>
                  </button>
                  <button
                    onClick={() => deleteSyllabus(item.id)}
                    aria-label="Delete syllabus item"
                    className="text-[#768390] hover:text-[#F47067] ml-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Community Resource Requests */}
        <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#CDD9E5] flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#E3B341]" />
              Student Resource Requests
            </h2>
            <Link href="/ai-chat" className="text-xs text-[#539BF5] hover:underline">
              Ask AI Assistant to draft a request →
            </Link>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reqTitle.trim()) return;
              const res = await fetch("/api/resource-requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ title: reqTitle.trim(), subject: reqSubject.trim() || null }),
              });
              if (res.ok) {
                setReqTitle("");
                setReqSubject("");
                loadDashboard();
              }
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <Input
              placeholder="Request title (e.g. SPPU Sem 4 DBMS Solved PYQ)"
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              className="flex-1 h-9"
            />
            <Input
              placeholder="Subject"
              value={reqSubject}
              onChange={(e) => setReqSubject(e.target.value)}
              className="sm:w-44 h-9"
            />
            <Button type="submit" size="sm" variant="primary">
              Request
            </Button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {requests.length === 0 ? (
              <p className="text-xs text-[#768390] py-2">No open resource requests yet.</p>
            ) : (
              requests.slice(0, 6).map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-lg bg-[#1C2128] border border-[#444C56] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#CDD9E5] truncate">{req.title}</p>
                    <p className="text-xs text-[#768390] mt-0.5">
                      {req.subject || "General"}{req.semester ? ` • Sem ${req.semester}` : ""} • by {req.requesterName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/resource-requests/${req.id}/upvote`, { method: "POST", credentials: "include" });
                      loadDashboard();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#444C56] bg-[#22272E] text-xs text-[#ADBAC7] hover:border-[#539BF5] hover:text-[#539BF5] shrink-0 cursor-pointer"
                  >
                    <ThumbsUp className="w-3 h-3" />
                    {req.upvotes}
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </Layout>
  );
}
