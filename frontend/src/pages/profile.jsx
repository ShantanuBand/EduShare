import { useState } from "react";
import {
  useGetUserProfile,
  useGetUserResources,
  useListColleges,
  getGetUserProfileQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { ResourceCard, ResourceCardSkeleton } from "@/components/resource-card";
import { Card, Badge, Button, Input, Label, Select } from "@/components/ui-elements";
import { Mail, GraduationCap, Building2, BookUp, Calendar, KeyRound, Edit3 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function ProfilePage() {
  const { data: profile, isLoading: profileLoading } = useGetUserProfile();
  const { data: resources, isLoading: resourcesLoading } = useGetUserResources(
    profile?.id || 0,
    { query: { enabled: !!profile?.id } },
  );
  const { data: colleges } = useListColleges();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [branch, setBranch] = useState("");
  const [semester, setSemester] = useState("");
  const [collegeId, setCollegeId] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const startEdit = () => {
    setName(profile?.name || "");
    setBranch(profile?.branch || "");
    setSemester(profile?.semester ? String(profile.semester) : "");
    setCollegeId(profile?.collegeId ? String(profile.collegeId) : "");
    setEditing(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          branch: branch || undefined,
          semester: semester ? Number(semester) : undefined,
          collegeId: collegeId ? Number(collegeId) : undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to update profile");
      queryClient.invalidateQueries({ queryKey: getGetUserProfileQueryKey() });
      toast({ title: "Profile updated" });
      setEditing(false);
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update password");
      toast({ title: "Password changed successfully" });
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSavingPw(false);
    }
  };

  if (profileLoading)
    return (
      <Layout>
        <div className="flex justify-center py-20">
          <div className="animate-spin w-7 h-7 border-2 border-[#539BF5] border-t-transparent rounded-full"></div>
        </div>
      </Layout>
    );
  if (!profile)
    return (
      <Layout>
        <div className="text-center py-20 text-[#768390]">Profile not found.</div>
      </Layout>
    );

  return (
    <Layout>
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Profile Header */}
        <Card className="border border-[#444C56] bg-[#22272E] overflow-hidden">
          <div className="h-24 bg-[#2D333B] border-b border-[#444C56] gh-dot-grid"></div>
          <div className="px-6 sm:px-8 pb-7">
            <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 items-start sm:items-end -mt-10 mb-6">
              <div className="w-20 h-20 rounded-xl bg-[#1C2128] border border-[#444C56] flex items-center justify-center text-3xl font-bold text-[#539BF5] shrink-0">
                {profile.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#CDD9E5] truncate">
                  {profile.name}
                </h1>
                <p className="text-sm text-[#768390] flex items-center gap-1.5 mt-1">
                  <Mail className="w-4 h-4" /> {profile.email}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className="bg-[#2D333B] border-[#444C56] text-[#539BF5] px-3 py-1 font-mono text-xs uppercase tracking-wider"
                >
                  {profile.role?.replace("_", " ")}
                </Badge>
                <Button variant="outline" size="sm" onClick={() => (editing ? setEditing(false) : startEdit())}>
                  <Edit3 className="w-3.5 h-3.5 mr-1.5" />
                  {editing ? "Cancel" : "Edit Profile"}
                </Button>
              </div>
            </div>

            {editing ? (
              <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#373E47]">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">Full Name</Label>
                  <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-branch">Branch</Label>
                  <Select id="profile-branch" aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)}>
                    <option value="">Select Branch</option>
                    <option value="Computer Science">Computer Science</option>
                    <option value="Information Technology">Information Technology</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Mechanical">Mechanical</option>
                    <option value="Civil">Civil</option>
                    <option value="Electrical">Electrical</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-semester">Semester</Label>
                  <Select id="profile-semester" aria-label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
                    <option value="">Select Semester</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-college">College</Label>
                  <Select id="profile-college" aria-label="College" value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>
                    <option value="">Select College</option>
                    {(colleges || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" isLoading={savingProfile}>
                    Save Changes
                  </Button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-5 border-t border-[#373E47]">
                <div className="flex items-center gap-3 p-3.5 bg-[#1C2128] rounded-lg border border-[#444C56]">
                  <Building2 className="w-5 h-5 text-[#539BF5] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#768390] font-semibold uppercase tracking-wider">
                      College
                    </p>
                    <p className="text-sm font-medium text-[#CDD9E5] truncate">
                      {profile.collegeName || "Not specified"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3.5 bg-[#1C2128] rounded-lg border border-[#444C56]">
                  <GraduationCap className="w-5 h-5 text-[#539BF5] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#768390] font-semibold uppercase tracking-wider">
                      Branch/Sem
                    </p>
                    <p className="text-sm font-medium text-[#CDD9E5] truncate">
                      {profile.branch || "N/A"}{" "}
                      {profile.semester ? `• Sem ${profile.semester}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3.5 bg-[#1C2128] rounded-lg border border-[#444C56]">
                  <BookUp className="w-5 h-5 text-[#3FB950] shrink-0" />
                  <div>
                    <p className="text-[11px] text-[#768390] font-semibold uppercase tracking-wider">
                      Uploads
                    </p>
                    <p className="text-sm font-medium text-[#CDD9E5]">
                      {profile.uploadCount} Resources
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3.5 bg-[#1C2128] rounded-lg border border-[#444C56]">
                  <Calendar className="w-5 h-5 text-[#539BF5] shrink-0" />
                  <div>
                    <p className="text-[11px] text-[#768390] font-semibold uppercase tracking-wider">
                      Joined
                    </p>
                    <p className="text-sm font-medium text-[#CDD9E5]">
                      {format(new Date(profile.createdAt), "MMM yyyy")}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Change Password */}
        <Card className="p-5 sm:p-6 border border-[#444C56] bg-[#22272E]">
          <h2 className="text-base font-semibold text-[#CDD9E5] flex items-center gap-2 mb-4">
            <KeyRound className="w-4 h-4 text-[#E3B341]" />
            Security & Password
          </h2>
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <Label htmlFor="current-pw">Current Password</Label>
              <Input
                id="current-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-pw">New Password (letter + number)</Label>
              <Input
                id="new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" variant="outline" isLoading={savingPw}>
              Update Password
            </Button>
          </form>
        </Card>

        {/* User's Uploads */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-[#CDD9E5] flex items-center gap-2">
            <BookUp className="w-5 h-5 text-[#3FB950]" />
            Your Uploads
          </h2>

          {resourcesLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <ResourceCardSkeleton key={i} />
              ))}
            </div>
          ) : resources?.length === 0 ? (
            <div className="text-center py-14 bg-[#22272E] rounded-lg border border-dashed border-[#444C56]">
              <p className="text-sm text-[#768390]">
                You haven&apos;t uploaded any resources yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {resources?.map((resource) => (
                <ResourceCard key={resource.id} resource={resource} />
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
