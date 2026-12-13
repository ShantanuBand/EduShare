import { useState, useEffect } from "react";
import {
  useGetAdminStats,
  useAdminListUsers,
  useAdminListResources,
  useUpdateResourceStatus,
  useUpdateUserStatus,
  getAdminListResourcesQueryKey,
  getGetAdminStatsQueryKey,
  getAdminListUsersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, Badge, Button, Input, Select } from "@/components/ui-elements";
import {
  Users,
  FileText,
  Download,
  Building,
  CheckCircle,
  XCircle,
  ShieldAlert,
  Ban,
  Unlock,
  GraduationCap,
  Flag,
  Megaphone,
  Archive,
  Trash2,
  Edit3,
  Plus,
} from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { Redirect } from "wouter";

export default function AdminPage() {
  const { isAdmin, isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("stats");

  const { data: stats } = useGetAdminStats({ query: { enabled: isAdmin } });
  const { data: pendingResponse } = useAdminListResources(
    { status: "pending" },
    { query: { enabled: isAdmin && activeTab === "resources" } },
  );
  const { data: allResourcesResponse, refetch: refetchAllResources } = useAdminListResources(
    {},
    { query: { enabled: isAdmin && activeTab === "all-resources" } },
  );
  const { data: usersResponse } = useAdminListUsers(
    {},
    { query: { enabled: isAdmin && activeTab === "users" } },
  );

  // Academic hierarchy state
  const [hierarchy, setHierarchy] = useState({ universities: [], colleges: [], courses: [], branches: [], subjects: [] });
  const [univForm, setUnivForm] = useState({ name: "", shortName: "", city: "" });
  const [colForm, setColForm] = useState({ name: "", city: "", university: "" });
  const [subjForm, setSubjForm] = useState({ name: "", code: "", branchName: "Computer Science", semester: "1" });

  // Reports & Announcements & Edit modal
  const [reports, setReports] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [annForm, setAnnForm] = useState({ title: "", message: "" });
  const [editingResource, setEditingResource] = useState(null);
  const [bulkJson, setBulkJson] = useState("");
  const [pyqQuestions, setPyqQuestions] = useState([]);

  const loadHierarchy = () => {
    fetch("/api/academics/hierarchy")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHierarchy(d))
      .catch(() => {});
  };

  const loadReports = () => {
    fetch("/api/reports", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setReports(d))
      .catch(() => {});
  };

  const loadAnnouncements = () => {
    fetch("/api/admin/announcements", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setAnnouncements(d))
      .catch(() => {});
  };

  const loadPyqQuestions = () => {
    fetch("/api/pyq/analysis", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.questions && setPyqQuestions(d.questions))
      .catch(() => {});
  };

  useEffect(() => {
    if (!isAdmin) return;
    if (activeTab === "academics") loadHierarchy();
    if (activeTab === "reports") loadReports();
    if (activeTab === "announcements") loadAnnouncements();
    if (activeTab === "pyq") loadPyqQuestions();
  }, [activeTab, isAdmin]);

  const { mutate: updateResourceStatus } = useUpdateResourceStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getAdminListResourcesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
        toast({ title: "Resource status updated" });
      },
    },
  });

  const { mutate: updateUserStatus } = useUpdateUserStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
        toast({ title: "User status updated" });
      },
    },
  });

  const handleRoleChange = async (userId, role) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ role }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message || "Role update failed");
      queryClient.invalidateQueries({ queryKey: getAdminListUsersQueryKey() });
      toast({ title: d.message });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleArchiveToggle = async (resource) => {
    await fetch(`/api/admin/resources/${resource.id}/archive`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isArchived: !resource.isArchived }),
    });
    refetchAllResources();
    toast({ title: resource.isArchived ? "Resource restored" : "Resource archived" });
  };

  const handleDeleteResource = async (id) => {
    await fetch(`/api/resources/${id}`, { method: "DELETE", credentials: "include" });
    refetchAllResources();
    queryClient.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
    toast({ title: "Resource deleted" });
  };

  const handleSaveMetadata = async (e) => {
    e.preventDefault();
    if (!editingResource) return;
    const res = await fetch(`/api/resources/${editingResource.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        title: editingResource.title,
        subject: editingResource.subject,
        subjectCode: editingResource.subjectCode,
        branch: editingResource.branch,
        semester: editingResource.semester ? Number(editingResource.semester) : undefined,
      }),
    });
    if (res.ok) {
      setEditingResource(null);
      refetchAllResources();
      toast({ title: "Metadata updated" });
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    try {
      const items = JSON.parse(bulkJson);
      const res = await fetch("/api/admin/resources/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Bulk upload failed");
      toast({ title: `Bulk uploaded ${data.count} resources` });
      setBulkJson("");
      refetchAllResources();
    } catch (err) {
      toast({ title: "Invalid JSON or upload error", description: err.message, variant: "destructive" });
    }
  };

  const handleCreateUniversity = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/academics/universities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(univForm),
    });
    if (res.ok) {
      setUnivForm({ name: "", shortName: "", city: "" });
      loadHierarchy();
      toast({ title: "University added" });
    }
  };

  const handleCreateCollege = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/colleges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...colForm, state: "Maharashtra" }),
    });
    if (res.ok) {
      setColForm({ name: "", city: "", university: "" });
      loadHierarchy();
      toast({ title: "College added" });
    }
  };

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/academics/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...subjForm, semester: Number(subjForm.semester) }),
    });
    if (res.ok) {
      setSubjForm({ name: "", code: "", branchName: "Computer Science", semester: "1" });
      loadHierarchy();
      toast({ title: "Subject added" });
    }
  };

  const handleReportStatus = async (id, status) => {
    await fetch(`/api/reports/${id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    loadReports();
    toast({ title: `Report ${status}` });
  };

  const handleAddAnnouncement = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(annForm),
    });
    if (res.ok) {
      setAnnForm({ title: "", message: "" });
      loadAnnouncements();
      toast({ title: "Announcement posted" });
    }
  };

  const handleVerifyPyq = async (qId, isVerified) => {
    await fetch(`/api/pyq/questions/${qId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isVerified }),
    });
    loadPyqQuestions();
    toast({ title: isVerified ? "Question verified" : "Marked unverified" });
  };

  if (!isAdmin) return <Redirect to="/" />;

  return (
    <Layout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#CDD9E5] flex items-center gap-3">
            <div className="p-2.5 bg-[#22272E] border border-[#444C56] text-[#F47067] rounded-lg">
              <ShieldAlert className="w-5 h-5" />
            </div>
            Admin Control Center
          </h1>
          <p className="text-sm text-[#768390] mt-1">
            Manage Maharashtra universities, colleges, subjects, submissions, reports, and user roles.
          </p>
        </div>
        {isSuperAdmin && <Badge variant="destructive">Super Admin</Badge>}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: "stats", label: "Overview" },
          { id: "resources", label: `Pending (${stats?.pendingResources || 0})` },
          { id: "all-resources", label: "Manage Resources" },
          { id: "academics", label: "Universities & Colleges" },
          { id: "reports", label: `Reports (${stats?.pendingReports || 0})` },
          { id: "users", label: "Users & Roles" },
          { id: "announcements", label: "Announcements" },
          { id: "pyq", label: "PYQ Review" },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={activeTab === tab.id ? "primary" : "outline"}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Overview Stats */}
      {activeTab === "stats" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Users" value={stats?.totalUsers} icon={<Users className="w-5 h-5 text-[#539BF5]" />} />
            <StatCard title="Total Resources" value={stats?.totalResources} icon={<FileText className="w-5 h-5 text-[#B083F0]" />} />
            <StatCard title="Downloads" value={stats?.totalDownloads} icon={<Download className="w-5 h-5 text-[#3FB950]" />} />
            <StatCard title="Universities" value={stats?.totalUniversities} icon={<GraduationCap className="w-5 h-5 text-[#39C5CF]" />} />
            <StatCard title="Colleges" value={stats?.totalColleges} icon={<Building className="w-5 h-5 text-[#E3B341]" />} />
            <StatCard title="Pending Approvals" value={stats?.pendingResources} icon={<ShieldAlert className="w-5 h-5 text-[#F47067]" />} highlight />
            <StatCard title="Pending Reports" value={stats?.pendingReports} icon={<Flag className="w-5 h-5 text-[#F78166]" />} />
            <StatCard title="Uploads (7d)" value={stats?.recentUploads} icon={<FileText className="w-5 h-5 text-[#3FB950]" />} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-5 border border-[#444C56] bg-[#22272E]">
              <h3 className="font-semibold text-sm text-[#CDD9E5] mb-3">Popular Subjects</h3>
              <div className="divide-y divide-[#373E47]">
                {(stats?.popularSubjects || []).map((s) => (
                  <div key={s.subject} className="py-2.5 flex justify-between text-sm">
                    <span className="text-[#CDD9E5]">{s.subject}</span>
                    <span className="text-xs text-[#768390] font-mono">
                      {s.count} docs • {s.downloads} downloads
                    </span>
                  </div>
                ))}
                {(!stats?.popularSubjects || stats.popularSubjects.length === 0) && (
                  <p className="text-xs text-[#768390]">No subject statistics yet.</p>
                )}
              </div>
            </Card>

            <Card className="p-5 border border-[#444C56] bg-[#22272E]">
              <h3 className="font-semibold text-sm text-[#CDD9E5] mb-3">Recent Activity</h3>
              <div className="divide-y divide-[#373E47]">
                {(stats?.recentActivities || []).map((a) => (
                  <div key={a.id} className="py-2.5 flex justify-between items-center text-sm gap-2">
                    <span className="text-[#ADBAC7] truncate">{a.title}</span>
                    <Badge variant={a.status === "approved" ? "success" : "secondary"} className="text-[10px]">
                      {a.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Pending Approvals */}
      {activeTab === "resources" && (
        <Card className="border border-[#444C56] bg-[#22272E] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#444C56] bg-[#2D333B]/40">
            <h2 className="font-semibold text-base text-[#CDD9E5]">Resources Awaiting Approval</h2>
          </div>
          <div className="divide-y divide-[#373E47]">
            {pendingResponse?.resources.map((resource) => (
              <div key={resource.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <h3 className="font-semibold text-base text-[#CDD9E5]">{resource.title}</h3>
                    <Badge variant="secondary" className="font-mono text-[11px]">{resource.fileType}</Badge>
                  </div>
                  <p className="text-sm text-[#768390] line-clamp-1 mb-2">{resource.description}</p>
                  <div className="text-xs text-[#768390] flex flex-wrap gap-4">
                    <span>Uploaded by: {resource.uploaderName}</span>
                    <span>Date: {format(new Date(resource.createdAt), "MMM d, yyyy")}</span>
                    <a href={resource.fileUrl} target="_blank" rel="noreferrer" className="text-[#539BF5] hover:underline font-medium">
                      Preview File
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-[#3FB950]/40 text-[#3FB950] hover:bg-[#3FB950]/15"
                    onClick={() => updateResourceStatus({ id: resource.id, data: { status: "approved" } })}
                  >
                    <CheckCircle className="w-4 h-4 mr-1.5" /> Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-[#E5534B]/40 text-[#F47067] hover:bg-[#E5534B]/15"
                    onClick={() =>
                      updateResourceStatus({
                        id: resource.id,
                        data: { status: "rejected", reason: "Does not meet academic guidelines" },
                      })
                    }
                  >
                    <XCircle className="w-4 h-4 mr-1.5" /> Reject
                  </Button>
                </div>
              </div>
            ))}
            {pendingResponse?.resources.length === 0 && (
              <div className="p-12 text-center text-sm text-[#768390]">
                No resources pending approval. All caught up!
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Manage All Resources + Edit / Archive / Delete / Bulk Upload */}
      {activeTab === "all-resources" && (
        <div className="space-y-6">
          <Card className="border border-[#444C56] bg-[#22272E] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#444C56] bg-[#2D333B]/40">
              <h2 className="font-semibold text-base text-[#CDD9E5]">All Platform Resources</h2>
            </div>
            <div className="divide-y divide-[#373E47]">
              {allResourcesResponse?.resources.map((r) => (
                <div key={r.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-[#CDD9E5] truncate">{r.title}</span>
                      <Badge variant={r.status === "approved" ? "success" : "secondary"}>{r.status}</Badge>
                      {r.isArchived && <Badge variant="destructive">Archived</Badge>}
                    </div>
                    <p className="text-xs text-[#768390]">
                      {r.subject || "No subject"} • {r.branch || "All branches"} • Sem {r.semester || "-"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => setEditingResource({ ...r })}>
                      <Edit3 className="w-3.5 h-3.5 mr-1" /> Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleArchiveToggle(r)}>
                      <Archive className="w-3.5 h-3.5 mr-1" /> {r.isArchived ? "Restore" : "Archive"}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleDeleteResource(r.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-3">
            <h3 className="font-semibold text-sm text-[#CDD9E5]">Bulk Upload Metadata (JSON Array)</h3>
            <form onSubmit={handleBulkSubmit} className="space-y-3">
              <textarea
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                placeholder='[{"title":"SPPU DBMS 2024","fileUrl":"https://example.com/dbms.pdf","subject":"DBMS","subjectCode":"CS402","branch":"Computer Science","semester":4,"examYear":2024}]'
                className="w-full min-h-[100px] rounded-md border border-[#444C56] bg-[#1C2128] p-3 text-xs font-mono text-[#ADBAC7]"
              />
              <Button type="submit" size="sm">
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Run Bulk Import
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* Academic Hierarchy Manager */}
      {activeTab === "academics" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Universities */}
          <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-4">
            <h3 className="font-semibold text-sm text-[#CDD9E5]">Universities ({hierarchy.universities.length})</h3>
            <form onSubmit={handleCreateUniversity} className="space-y-2">
              <Input
                placeholder="University Name"
                value={univForm.name}
                onChange={(e) => setUnivForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Short (SPPU)"
                  value={univForm.shortName}
                  onChange={(e) => setUnivForm((p) => ({ ...p, shortName: e.target.value }))}
                />
                <Input
                  placeholder="City"
                  value={univForm.city}
                  onChange={(e) => setUnivForm((p) => ({ ...p, city: e.target.value }))}
                />
              </div>
              <Button type="submit" size="sm" className="w-full">Add University</Button>
            </form>
            <div className="max-h-60 overflow-y-auto divide-y divide-[#373E47] text-xs">
              {hierarchy.universities.map((u) => (
                <div key={u.id} className="py-2 flex justify-between text-[#ADBAC7]">
                  <span>{u.name}</span>
                  <span className="text-[#768390]">{u.shortName}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Colleges */}
          <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-4">
            <h3 className="font-semibold text-sm text-[#CDD9E5]">Affiliated Colleges ({hierarchy.colleges.length})</h3>
            <form onSubmit={handleCreateCollege} className="space-y-2">
              <Input
                placeholder="College Name"
                value={colForm.name}
                onChange={(e) => setColForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <Input
                placeholder="City (e.g. Pune)"
                value={colForm.city}
                onChange={(e) => setColForm((p) => ({ ...p, city: e.target.value }))}
              />
              <Select
                value={colForm.university}
                onChange={(e) => setColForm((p) => ({ ...p, university: e.target.value }))}
              >
                <option value="">Select Affiliated University</option>
                {hierarchy.universities.map((u) => (
                  <option key={u.id} value={u.name}>{u.name}</option>
                ))}
              </Select>
              <Button type="submit" size="sm" className="w-full">Add College</Button>
            </form>
            <div className="max-h-60 overflow-y-auto divide-y divide-[#373E47] text-xs">
              {hierarchy.colleges.slice(0, 30).map((c) => (
                <div key={c.id} className="py-2 text-[#ADBAC7]">
                  <p className="truncate font-medium">{c.name}</p>
                  <p className="text-[#768390]">{c.city} • {c.university}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* Subjects */}
          <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-4">
            <h3 className="font-semibold text-sm text-[#CDD9E5]">Subjects ({hierarchy.subjects.length})</h3>
            <form onSubmit={handleCreateSubject} className="space-y-2">
              <Input
                placeholder="Subject Name"
                value={subjForm.name}
                onChange={(e) => setSubjForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Code (CS401)"
                  value={subjForm.code}
                  onChange={(e) => setSubjForm((p) => ({ ...p, code: e.target.value }))}
                />
                <Select
                  value={subjForm.semester}
                  onChange={(e) => setSubjForm((p) => ({ ...p, semester: e.target.value }))}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Sem {s}</option>
                  ))}
                </Select>
              </div>
              <Button type="submit" size="sm" className="w-full">Add Subject</Button>
            </form>
            <div className="max-h-60 overflow-y-auto divide-y divide-[#373E47] text-xs">
              {hierarchy.subjects.map((s) => (
                <div key={s.id} className="py-2 flex justify-between text-[#ADBAC7]">
                  <span>{s.name}</span>
                  <span className="text-[#768390] font-mono">{s.code || `Sem ${s.semester}`}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Reports */}
      {activeTab === "reports" && (
        <Card className="border border-[#444C56] bg-[#22272E] divide-y divide-[#373E47]">
          {reports.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#768390]">No user reports found.</p>
          ) : (
            reports.map((rep) => (
              <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline">{rep.type}</Badge>
                    <Badge variant={rep.status === "pending" ? "destructive" : "success"}>{rep.status}</Badge>
                    {rep.targetTitle && <span className="text-sm font-medium text-[#CDD9E5]">{rep.targetTitle}</span>}
                  </div>
                  <p className="text-sm text-[#ADBAC7]">{rep.reason}</p>
                  <p className="text-xs text-[#768390] mt-1">Reported by {rep.reporterName}</p>
                </div>
                {rep.status === "pending" && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => handleReportStatus(rep.id, "resolved")}>
                      Resolve
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleReportStatus(rep.id, "dismissed")}>
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </Card>
      )}

      {/* Users & Roles */}
      {activeTab === "users" && (
        <Card className="border border-[#444C56] bg-[#22272E] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="uppercase tracking-wider border-b border-[#444C56] bg-[#1C2128] text-[#768390] font-semibold text-xs">
                <tr>
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">College</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#373E47]">
                {usersResponse?.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#2D333B]/40 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-[#CDD9E5]">{u.name}</td>
                    <td className="px-5 py-3.5 text-[#768390]">{u.email}</td>
                    <td className="px-5 py-3.5">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="h-8 rounded border border-[#444C56] bg-[#1C2128] px-2 text-xs text-[#ADBAC7]"
                      >
                        <option value="student">student</option>
                        <option value="contributor">contributor</option>
                        {isSuperAdmin && <option value="admin">admin</option>}
                        {isSuperAdmin && <option value="super_admin">super_admin</option>}
                      </select>
                    </td>
                    <td className="px-5 py-3.5 text-[#ADBAC7]">{u.collegeName || "-"}</td>
                    <td className="px-5 py-3.5">
                      {u.isBlocked ? <Badge variant="destructive">Blocked</Badge> : <Badge variant="success">Active</Badge>}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {u.role !== "admin" && u.role !== "super_admin" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className={u.isBlocked ? "text-[#3FB950]" : "text-[#F47067]"}
                          onClick={() => updateUserStatus({ id: u.id, data: { isBlocked: !u.isBlocked } })}
                        >
                          {u.isBlocked ? <Unlock className="w-4 h-4 mr-1.5" /> : <Ban className="w-4 h-4 mr-1.5" />}
                          {u.isBlocked ? "Unblock" : "Block"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Announcements */}
      {activeTab === "announcements" && (
        <div className="space-y-4">
          <Card className="p-5 border border-[#444C56] bg-[#22272E]">
            <h3 className="font-semibold text-sm text-[#CDD9E5] mb-3 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#539BF5]" />
              Post Announcement
            </h3>
            <form onSubmit={handleAddAnnouncement} className="space-y-3">
              <Input
                placeholder="Announcement Title"
                value={annForm.title}
                onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
              <Input
                placeholder="Message..."
                value={annForm.message}
                onChange={(e) => setAnnForm((p) => ({ ...p, message: e.target.value }))}
                required
              />
              <Button type="submit" size="sm">Publish Announcement</Button>
            </form>
          </Card>

          <Card className="border border-[#444C56] bg-[#22272E] divide-y divide-[#373E47]">
            {announcements.map((a) => (
              <div key={a.id} className="p-4 flex justify-between items-center gap-3">
                <div>
                  <p className="font-medium text-sm text-[#CDD9E5]">{a.title}</p>
                  <p className="text-xs text-[#768390]">{a.message}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-[#F47067]"
                  onClick={async () => {
                    await fetch(`/api/admin/announcements/${a.id}`, { method: "DELETE", credentials: "include" });
                    loadAnnouncements();
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* PYQ Review */}
      {activeTab === "pyq" && (
        <Card className="border border-[#444C56] bg-[#22272E] divide-y divide-[#373E47]">
          {pyqQuestions.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#768390]">
              No extracted PYQ questions pending review.
            </p>
          ) : (
            pyqQuestions.map((q) => (
              <div key={q.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-[#CDD9E5]">{q.questionText}</p>
                  <p className="text-xs text-[#768390] mt-1">
                    {q.paperTitle} • Unit {q.unitNumber || 1} • {q.marks ? `${q.marks} Marks` : "Unmarked"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={q.isVerified ? "outline" : "default"}
                  onClick={() => handleVerifyPyq(q.id, !q.isVerified)}
                >
                  {q.isVerified ? "Verified" : "Verify"}
                </Button>
              </div>
            ))
          )}
        </Card>
      )}

      {/* Edit Metadata Modal */}
      {editingResource && (
        <div className="fixed inset-0 z-50 bg-[#1C2128]/80 flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 border border-[#444C56] bg-[#22272E]">
            <h3 className="font-semibold text-base text-[#CDD9E5] mb-4">Edit Resource Metadata</h3>
            <form onSubmit={handleSaveMetadata} className="space-y-3">
              <Input
                placeholder="Title"
                value={editingResource.title || ""}
                onChange={(e) => setEditingResource((p) => ({ ...p, title: e.target.value }))}
              />
              <Input
                placeholder="Subject"
                value={editingResource.subject || ""}
                onChange={(e) => setEditingResource((p) => ({ ...p, subject: e.target.value }))}
              />
              <Input
                placeholder="Subject Code"
                value={editingResource.subjectCode || ""}
                onChange={(e) => setEditingResource((p) => ({ ...p, subjectCode: e.target.value }))}
              />
              <Input
                placeholder="Branch"
                value={editingResource.branch || ""}
                onChange={(e) => setEditingResource((p) => ({ ...p, branch: e.target.value }))}
              />
              <Input
                type="number"
                placeholder="Semester"
                value={editingResource.semester || ""}
                onChange={(e) => setEditingResource((p) => ({ ...p, semester: e.target.value }))}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingResource(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </Layout>
  );
}

function StatCard({ title, value = 0, icon, highlight }) {
  return (
    <Card className={`p-5 flex items-center gap-4 bg-[#22272E] ${highlight ? "border-[#E5534B]/50" : "border-[#444C56]"}`}>
      <div className="p-3 rounded-lg bg-[#1C2128] border border-[#444C56]">{icon}</div>
      <div>
        <p className="text-xs font-semibold text-[#768390] uppercase tracking-wider mb-0.5">{title}</p>
        <p className="text-2xl font-mono font-bold text-[#CDD9E5]">{value}</p>
      </div>
    </Card>
  );
}
