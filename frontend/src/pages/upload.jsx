import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { MAHARASHTRA_CITIES } from "../lib/constants";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useCreateResource,
  useListCategories,
  useListColleges,
  getListResourcesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, Input, Button, Label, Select } from "@/components/ui-elements";
import {
  Upload as UploadIcon,
  FileUp,
  Link as LinkIcon,
  Info,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";

const uploadSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().optional(),
  fileType: z.string().min(1, "File type is required"),
  fileUrl: z.string().min(1, "Please upload a file or provide a valid URL"),
  fileName: z.string().min(1, "File name is required"),
  fileSize: z.coerce.number().min(1, "File size must be greater than 0"),
  fileHash: z.string().optional(),
  subject: z.string().min(2, "Subject name is required"),
  subjectCode: z.string().optional(),
  course: z.string().optional(),
  branch: z.string().optional(),
  semester: z.coerce.number().optional(),
  categoryId: z.coerce.number().optional(),
  universityName: z.string().optional(),
  collegeId: z.coerce.number().optional(),
  tags: z.string().optional(),
  topic: z.string().optional(),
  academicYear: z.coerce.number().optional(),
  examYear: z.coerce.number().optional(),
  examType: z.string().optional(),
});

export default function UploadPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isAdmin } = useAuth();
  const { data: categories } = useListCategories();
  const { data: colleges } = useListColleges();

  const [selectedCity, setSelectedCity] = useState("");
  const [selectedUniversity, setSelectedUniversity] = useState("");
  const [hierarchy, setHierarchy] = useState({ universities: [], courses: [], branches: [] });
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [isAiAssisting, setIsAiAssisting] = useState(false);
  const [aiDupResults, setAiDupResults] = useState([]);

  useEffect(() => {
    fetch("/api/academics/hierarchy")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHierarchy(d))
      .catch(() => {});
  }, []);

  const cities = MAHARASHTRA_CITIES;
  const universities = [
    ...new Set([
      ...hierarchy.universities.map((u) => u.name),
      ...(colleges || [])
        .filter((c) => !selectedCity || c.city === selectedCity)
        .map((c) => c.university)
        .filter(Boolean),
    ]),
  ].sort();

  const filteredColleges =
    colleges?.filter(
      (c) =>
        (!selectedCity || c.city === selectedCity) &&
        (!selectedUniversity || c.university === selectedUniversity),
    ) || [];

  const form = useForm({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      fileSize: 0,
      fileType: "PDF",
      course: "B.E. / B.Tech",
    },
  });

  const { mutate: createResource, isPending } = useCreateResource({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListResourcesQueryKey() });
        toast({
          title: isAdmin ? "Resource published!" : "Submitted for approval!",
          description: isAdmin
            ? "Resource is now live."
            : "Your submission is pending administrator review.",
        });
        setLocation(`/resource/${data.id}`);
      },
      onError: (err) => {
        toast({
          title: "Upload failed",
          description: err.message,
          variant: "destructive",
        });
      },
    },
  });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum allowed file size is 10MB.",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    setDuplicateWarning(null);
    setIsUploadingFile(true);
    setUploadProgress(0);

    try {
      const data = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload");
        xhr.withCredentials = true;

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };

        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.error || parsed.message || "Upload failed"));
            }
          } catch {
            reject(new Error("Upload failed"));
          }
        };

        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.send(formData);
      });

      form.setValue("fileUrl", data.url);
      form.setValue("fileName", data.fileName);
      form.setValue("fileSize", data.fileSize);
      form.setValue("fileHash", data.fileHash || "");

      const mime = (data.fileType || "").toLowerCase();
      if (mime.includes("pdf")) form.setValue("fileType", "PDF");
      else if (mime.includes("image")) form.setValue("fileType", "IMAGE");

      if (data.duplicateResource) {
        setDuplicateWarning(data.duplicateResource);
        toast({
          title: "Duplicate file detected",
          description: `Matches existing resource "${data.duplicateResource.title}".`,
          variant: "destructive",
        });
      } else {
        toast({ title: "File verified and attached!" });
      }
    } catch (err) {
      toast({
        title: "Failed to upload file",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsUploadingFile(false);
    }
  };

  const onSubmit = (data) => {
    createResource({
      data: {
        ...data,
        universityName: selectedUniversity || data.universityName || undefined,
        tags: data.tags ? data.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      },
    });
  };

  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="text-center py-20 text-[#768390]">
          Please log in to upload resources.
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#CDD9E5] flex items-center gap-3">
            <div className="p-2.5 bg-[#22272E] border border-[#444C56] text-[#3FB950] rounded-lg">
              <UploadIcon className="w-5 h-5" />
            </div>
            Upload Academic Resource
          </h1>
          <p className="text-sm text-[#768390] mt-1.5">
            Share verified notes, PYQs, question banks, and lab manuals across Maharashtra campuses.
          </p>
        </div>

        <Card className="p-5 sm:p-7 border border-[#444C56] bg-[#22272E]">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {/* File Info Section */}
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#CDD9E5] border-b border-[#373E47] pb-2">
                1. File Upload & Verification
              </h3>

              <div className="bg-[#539BF5]/10 text-[#ADBAC7] p-3.5 rounded-lg flex items-start gap-3 border border-[#539BF5]/30">
                <Info className="w-4 h-4 text-[#539BF5] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm leading-relaxed">
                  {isAdmin
                    ? "Admin uploads are published immediately. PDF files are automatically checked for integrity and duplicate hashes."
                    : "Student & contributor uploads undergo moderation review before appearing in public search results."}
                </p>
              </div>

              {duplicateWarning && (
                <div className="bg-[#E3B341]/15 text-[#E3B341] p-3.5 rounded-lg flex items-start gap-3 border border-[#E3B341]/40">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm">
                    Duplicate detected: This exact file already exists as{" "}
                    <a
                      href={`/resource/${duplicateWarning.id}`}
                      className="underline font-semibold"
                    >
                      {duplicateWarning.title} (#{duplicateWarning.id})
                    </a>
                    .
                  </p>
                </div>
              )}

              <div className="space-y-3 bg-[#1C2128] p-6 rounded-lg border border-dashed border-[#444C56] hover:border-[#539BF5]/60 transition-colors text-center">
                <Label className="text-sm font-semibold text-[#CDD9E5] block">
                  Upload PDF or Image (Max 10MB)
                </Label>
                <p className="text-xs text-[#768390] max-w-md mx-auto">
                  Supports valid PDFs and PNG/JPG scans. Corrupted or unsupported files are rejected automatically.
                </p>
                <div className="flex justify-center pt-1">
                  <label
                    className={`cursor-pointer inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors bg-[#2D333B] text-[#CDD9E5] border border-[#444C56] hover:border-[#539BF5] hover:text-[#539BF5] h-10 px-6 ${
                      isUploadingFile ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                  >
                    {isUploadingFile ? `Uploading ${uploadProgress}%...` : "Select File"}
                    <input
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleFileUpload}
                      disabled={isUploadingFile}
                    />
                  </label>
                </div>

                {isUploadingFile && (
                  <div className="max-w-xs mx-auto pt-2">
                    <div className="h-1.5 w-full bg-[#2D333B] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3FB950] transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {!isUploadingFile && form.watch("fileUrl") && (
                  <p className="text-xs text-[#3FB950] flex items-center justify-center gap-1.5 pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Attached: {form.watch("fileName")}
                  </p>
                )}
              </div>

              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-[#373E47]" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-[#22272E] px-2.5 text-[#768390] font-semibold">
                    Or provide external document link
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-full">
                  <Label>File URL</Label>
                  <Input
                    icon={<LinkIcon className="w-4 h-4" />}
                    placeholder="https://example.com/file.pdf"
                    {...form.register("fileUrl")}
                  />
                  {form.formState.errors.fileUrl && (
                    <p className="text-xs text-[#F47067]">{form.formState.errors.fileUrl.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Display File Name</Label>
                  <Input
                    icon={<FileUp className="w-4 h-4" />}
                    placeholder="operating_systems_notes.pdf"
                    {...form.register("fileName")}
                  />
                  {form.formState.errors.fileName && (
                    <p className="text-xs text-[#F47067]">{form.formState.errors.fileName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>File Type</Label>
                  <Select aria-label="File Type" {...form.register("fileType")}>
                    <option value="PDF">PDF Document</option>
                    <option value="PPT">PowerPoint</option>
                    <option value="DOC">Word Document</option>
                    <option value="IMAGE">Image / Scan</option>
                  </Select>
                </div>
              </div>
            </div>

            {/* Content Section */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#373E47] pb-2">
                <h3 className="text-base font-semibold text-[#CDD9E5]">
                  2. Document Details
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={isAiAssisting}
                  onClick={async () => {
                    setIsAiAssisting(true);
                    setAiDupResults([]);
                    try {
                      const res = await fetch("/api/ai/contributor-assist", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify({
                          title: form.getValues("title") || form.getValues("fileName"),
                          subject: form.getValues("subject"),
                          semester: form.getValues("semester"),
                          branch: form.getValues("branch"),
                          notesSummary: form.getValues("description"),
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || "AI assist failed");
                      if (data.suggestions) {
                        if (data.suggestions.suggestedTitle) form.setValue("title", data.suggestions.suggestedTitle);
                        if (data.suggestions.suggestedDescription) form.setValue("description", data.suggestions.suggestedDescription);
                        if (data.suggestions.suggestedSubject && !form.getValues("subject")) form.setValue("subject", data.suggestions.suggestedSubject);
                        if (data.suggestions.suggestedSemester && !form.getValues("semester")) form.setValue("semester", data.suggestions.suggestedSemester);
                        if (data.suggestions.suggestedCategoryId) form.setValue("categoryId", data.suggestions.suggestedCategoryId);
                        if (Array.isArray(data.suggestions.suggestedTags) && data.suggestions.suggestedTags.length > 0) {
                          form.setValue("tags", data.suggestions.suggestedTags.join(", "));
                        }
                      }
                      if (Array.isArray(data.potentialDuplicates) && data.potentialDuplicates.length > 0) {
                        setAiDupResults(data.potentialDuplicates);
                      }
                      toast({ title: "AI Metadata Applied", description: "Review the suggested title, description, tags, and duplicate check." });
                    } catch (err) {
                      toast({ title: "AI Helper Notice", description: err.message, variant: "destructive" });
                    } finally {
                      setIsAiAssisting(false);
                    }
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-[#B083F0]" />
                  AI Auto-fill & Duplicate Check
                </Button>
              </div>

              {aiDupResults.length > 0 && (
                <div className="bg-[#E3B341]/10 border border-[#E3B341]/40 rounded-lg p-3 text-xs text-[#E3B341] space-y-1">
                  <p className="font-semibold">Potential Similar Resources Already on EduShare:</p>
                  {aiDupResults.map((d) => (
                    <a key={d.id} href={d.viewUrl} className="block underline text-[#CDD9E5]">
                      {d.title} ({d.subject || "General"}{d.semester ? ` • Sem ${d.semester}` : ""})
                    </a>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Document Title</Label>
                <Input
                  placeholder="E.g., SPPU OS Unit 1-6 Notes (2024 Pattern)"
                  {...form.register("title")}
                />
                {form.formState.errors.title && (
                  <p className="text-xs text-[#F47067]">{form.formState.errors.title.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Description</Label>
                <textarea
                  className="flex w-full rounded-md border border-[#444C56] bg-[#1C2128] px-3 py-2.5 text-sm text-[#ADBAC7] placeholder:text-[#768390] focus-visible:outline-none focus-visible:border-[#539BF5] focus-visible:ring-2 focus-visible:ring-[#539BF5]/25 transition-colors min-h-[90px]"
                  placeholder="Describe syllabus coverage, units, or key exam topics..."
                  {...form.register("description")}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5 md:col-span-2">
                  <Label>Subject Name</Label>
                  <Input placeholder="E.g., Operating Systems" {...form.register("subject")} />
                  {form.formState.errors.subject && (
                    <p className="text-xs text-[#F47067]">{form.formState.errors.subject.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>Subject Code</Label>
                  <Input placeholder="E.g., CS401" {...form.register("subjectCode")} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Tags (comma separated)</Label>
                <Input placeholder="notes, pyq, sppu, unit-1" {...form.register("tags")} />
              </div>
            </div>

            {/* Academic Classification */}
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#CDD9E5] border-b border-[#373E47] pb-2">
                3. Maharashtra Academic Classification
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="up-univ">University</Label>
                  <Select
                    id="up-univ"
                    aria-label="University"
                    value={selectedUniversity}
                    onChange={(e) => {
                      setSelectedUniversity(e.target.value);
                      form.setValue("collegeId", "");
                    }}
                  >
                    <option value="">Select University</option>
                    {universities.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-city">City</Label>
                  <Select
                    id="up-city"
                    aria-label="City"
                    value={selectedCity}
                    onChange={(e) => {
                      setSelectedCity(e.target.value);
                      form.setValue("collegeId", "");
                    }}
                  >
                    <option value="">All Cities</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-college">Affiliated College (Optional)</Label>
                  <Select id="up-college" aria-label="Affiliated College" {...form.register("collegeId")}>
                    <option value="">Any College</option>
                    {filteredColleges.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-cat">Resource Category</Label>
                  <Select id="up-cat" aria-label="Resource Category" {...form.register("categoryId")}>
                    <option value="">Select Category</option>
                    {categories?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-course">Course</Label>
                  <Select id="up-course" aria-label="Course" {...form.register("course")}>
                    <option value="">Select Course</option>
                    {hierarchy.courses.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-branch">Branch</Label>
                  <Select id="up-branch" aria-label="Branch" {...form.register("branch")}>
                    <option value="">Select Branch</option>
                    {hierarchy.branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-sem">Semester</Label>
                  <Select id="up-sem" aria-label="Semester" {...form.register("semester")}>
                    <option value="">Select Semester</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-ex-type">Exam Type</Label>
                  <Select id="up-ex-type" aria-label="Exam Type" {...form.register("examType")}>
                    <option value="">Select Exam Type</option>
                    <option value="Insem / Midterm">Insem / Midterm</option>
                    <option value="Endsem / Final">Endsem / Final</option>
                    <option value="Unit Test">Unit Test</option>
                    <option value="Practical / Oral">Practical / Oral</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-acad-yr">Academic Year</Label>
                  <Select id="up-acad-yr" aria-label="Academic Year" {...form.register("academicYear")}>
                    <option value="">Select Year</option>
                    {[2026, 2025, 2024, 2023, 2022, 2021].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="up-exam-yr">Exam Year (if PYQ / Solved Paper)</Label>
                  <Select id="up-exam-yr" aria-label="Exam Year" {...form.register("examYear")}>
                    <option value="">Select Exam Year</option>
                    {[2026, 2025, 2024, 2023, 2022, 2021, 2020].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" isLoading={isPending}>
              {isAdmin ? "Publish Resource" : "Submit for Approval"}
            </Button>
          </form>
        </Card>
      </div>
    </Layout>
  );
}
