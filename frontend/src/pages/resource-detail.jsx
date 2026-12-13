import { useParams, Link } from "wouter";
import { useState, useEffect } from "react";
import {
  useGetResource,
  useIncrementDownload,
  useAddBookmark,
  useRemoveBookmark,
  useCreateComment,
  useDeleteComment,
  useRateResource,
  getGetResourceQueryKey,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, Button, Badge, Input, Select } from "@/components/ui-elements";
import { formatBytes, getFileIconColor } from "@/lib/utils";
import {
  Download,
  Bookmark,
  Star,
  ArrowLeft,
  FileText,
  User,
  Calendar,
  Eye,
  MessageSquare,
  Trash2,
  Send,
  ThumbsUp,
  Flag,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  ExternalLink,
  AlertTriangle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function ResourceDetail() {
  const { id } = useParams();
  const resourceId = Number(id);
  const { user, isAuthenticated, isAdmin, isContributor } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [commentText, setCommentText] = useState("");
  const [ratingHover, setRatingHover] = useState(0);

  // PDF Viewer controls
  const [zoom, setZoom] = useState(100);
  const [pdfPage, setPdfPage] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewError, setPreviewError] = useState(false);

  // Bookmark folders, Likes, Report, PYQ extraction
  const [folders, setFolders] = useState([]);
  const [selectedFolderId, setSelectedFolderId] = useState("");
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isReporting, setIsReporting] = useState(false);
  const [isExtractingPyq, setIsExtractingPyq] = useState(false);

  const { data: resource, isLoading, error } = useGetResource(resourceId, {
    query: { enabled: !!resourceId },
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    fetch("/api/bookmarks/folders", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => Array.isArray(data) && setFolders(data))
      .catch(() => {});
  }, [isAuthenticated]);

  const { mutate: addBookmark } = useAddBookmark({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) });
        toast({ title: "Bookmarked" });
      },
    },
  });
  const { mutate: removeBookmark } = useRemoveBookmark({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) });
        toast({ title: "Bookmark removed" });
      },
    },
  });
  const { mutate: incrementDownload } = useIncrementDownload({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) }),
    },
  });
  const { mutate: createComment, isPending: isCommenting } = useCreateComment({
    mutation: {
      onSuccess: () => {
        setCommentText("");
        queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) });
        toast({ title: "Comment added" });
      },
    },
  });
  const { mutate: deleteComment } = useDeleteComment({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) }),
    },
  });
  const { mutate: rateResource } = useRateResource({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) });
        toast({ title: "Rating submitted" });
      },
    },
  });

  if (isLoading)
    return (
      <Layout>
        <div className="flex justify-center py-20">
          <div className="animate-spin w-7 h-7 border-2 border-[#539BF5] border-t-transparent rounded-full"></div>
        </div>
      </Layout>
    );

  if (error || !resource)
    return (
      <Layout>
        <div className="text-center py-20 bg-[#22272E] border border-[#444C56] rounded-lg max-w-lg mx-auto my-8 p-6">
          <AlertTriangle className="w-10 h-10 text-[#E3B341] mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-[#CDD9E5] mb-1">
            Resource unavailable
          </h2>
          <p className="text-sm text-[#768390] mb-5">
            This resource may have been deleted, archived, or is still pending moderation.
          </p>
          <Link href="/">
            <Button variant="outline">Back to Browse</Button>
          </Link>
        </div>
      </Layout>
    );

  const isLocalApiFile = resource.fileUrl?.startsWith("/api/files/");
  const downloadUrl = isLocalApiFile
    ? `${resource.fileUrl}${resource.fileUrl.includes("?") ? "&" : "?"}download=1`
    : resource.fileUrl;

  const isPdf =
    resource.fileType?.toUpperCase() === "PDF" ||
    resource.fileUrl?.toLowerCase().endsWith(".pdf") ||
    isLocalApiFile;
  const isImage =
    resource.fileType?.toUpperCase() === "IMAGE" ||
    resource.fileType?.toLowerCase().includes("image");

  const pdfViewerSrc = isPdf
    ? `${resource.fileUrl}#page=${pdfPage}&zoom=${zoom}`
    : resource.fileUrl;

  const handleDownload = () => {
    incrementDownload({ id: resourceId });
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = resource.fileName || "resource";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleBookmark = () => {
    if (!isAuthenticated)
      return toast({ title: "Login required", variant: "destructive" });
    if (resource.isBookmarked) removeBookmark({ resourceId });
    else addBookmark({ resourceId });
  };

  const handleAssignFolder = async (folderId) => {
    setSelectedFolderId(folderId);
    if (!isAuthenticated) return;
    try {
      await fetch(`/api/bookmarks/${resourceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ folderId: folderId ? Number(folderId) : null }),
      });
      queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) });
      toast({ title: "Saved to bookmark folder" });
    } catch {}
  };

  const handleLikeToggle = async () => {
    if (!isAuthenticated) {
      return toast({ title: "Login required", variant: "destructive" });
    }
    try {
      const res = await fetch(`/api/resources/${resourceId}/like`, {
        method: resource.isLiked ? "DELETE" : "POST",
        credentials: "include",
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: getGetResourceQueryKey(resourceId) });
      }
    } catch {}
  };

  const handleComment = (e) => {
    e.preventDefault();
    if (!isAuthenticated)
      return toast({ title: "Login required", variant: "destructive" });
    if (!commentText.trim()) return;
    createComment({ id: resourceId, data: { content: commentText } });
  };

  const handleRate = (stars) => {
    if (!isAuthenticated)
      return toast({ title: "Login required", variant: "destructive" });
    rateResource({ id: resourceId, data: { rating: stars } });
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setIsReporting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          type: "resource",
          targetId: resourceId,
          reason: reportReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to report");
      toast({ title: "Report submitted", description: "Admins will review this resource." });
      setReportReason("");
      setShowReportModal(false);
    } catch (err) {
      toast({ title: "Report failed", description: err.message, variant: "destructive" });
    } finally {
      setIsReporting(false);
    }
  };

  const handleExtractPyq = async () => {
    setIsExtractingPyq(true);
    try {
      const res = await fetch(`/api/pyq/extract/${resourceId}`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Extraction failed");
      toast({
        title: "PYQ Questions Extracted",
        description: `Extracted ${data.extractedCount} questions into PYQ Intelligence.`,
      });
    } catch (err) {
      toast({ title: "Extraction notice", description: err.message, variant: "destructive" });
    } finally {
      setIsExtractingPyq(false);
    }
  };

  return (
    <Layout>
      <Link
        href="/"
        className="inline-flex items-center text-sm text-[#768390] hover:text-[#539BF5] mb-5 transition-colors font-medium"
      >
        <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Browse
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sidebar */}
        <div className="space-y-4 lg:space-y-5 lg:col-span-1 lg:order-2">
          {/* Rating Card */}
          <Card className="p-5 sm:p-6 border border-[#444C56] bg-[#22272E]">
            <h3 className="font-semibold text-base text-[#CDD9E5] mb-3 text-center">
              Rate this resource
            </h3>
            <div className="flex justify-center gap-1.5 mb-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (ratingHover || resource.userRating || 0) >= star;
                return (
                  <button
                    key={star}
                    onMouseEnter={() => setRatingHover(star)}
                    onMouseLeave={() => setRatingHover(0)}
                    onClick={() => handleRate(star)}
                    className="p-1 transition-transform active:scale-110 focus:outline-none cursor-pointer"
                  >
                    <Star
                      className="w-6 h-6 sm:w-7 sm:h-7 transition-colors"
                      fill={active ? "#E3B341" : "transparent"}
                      color={active ? "#E3B341" : "#444C56"}
                    />
                  </button>
                );
              })}
            </div>
            <p className="text-center text-[#768390] text-xs mt-2.5">
              {resource.averageRating
                ? `Average: ${resource.averageRating.toFixed(1)}/5 (${resource.ratingCount} ratings)`
                : "No ratings yet"}
            </p>
          </Card>

          {/* Details Card */}
          <Card className="p-5 sm:p-6 border border-[#444C56] bg-[#22272E]">
            <h3 className="font-semibold text-sm text-[#CDD9E5] mb-4 pb-2.5 border-b border-[#373E47] uppercase tracking-wider">
              Academic Metadata
            </h3>
            <dl className="space-y-3 text-sm">
              {resource.universityName && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390] shrink-0">University</dt>
                  <dd className="font-medium text-[#CDD9E5] text-right">{resource.universityName}</dd>
                </div>
              )}
              {resource.collegeName && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390] shrink-0">College</dt>
                  <dd className="font-medium text-[#CDD9E5] text-right">{resource.collegeName}</dd>
                </div>
              )}
              {resource.course && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390]">Course</dt>
                  <dd className="font-medium text-[#CDD9E5] text-right">{resource.course}</dd>
                </div>
              )}
              {resource.branch && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390]">Branch</dt>
                  <dd className="font-medium text-[#CDD9E5] text-right">{resource.branch}</dd>
                </div>
              )}
              {resource.semester && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390]">Semester</dt>
                  <dd className="font-medium text-[#CDD9E5]">Sem {resource.semester}</dd>
                </div>
              )}
              {resource.subject && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390]">Subject</dt>
                  <dd className="font-medium text-[#CDD9E5] text-right">
                    {resource.subject}
                    {resource.subjectCode ? ` (${resource.subjectCode})` : ""}
                  </dd>
                </div>
              )}
              {(resource.examYear || resource.academicYear) && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390]">Exam / Year</dt>
                  <dd className="font-medium text-[#CDD9E5]">
                    {resource.examYear || resource.academicYear}
                  </dd>
                </div>
              )}
              {resource.categoryName && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#768390]">Category</dt>
                  <dd className="font-medium text-[#CDD9E5] text-right">{resource.categoryName}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-[#768390]">Verification</dt>
                <dd>
                  <Badge
                    variant={
                      resource.status === "approved"
                        ? "success"
                        : resource.status === "rejected"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {resource.status}
                  </Badge>
                </dd>
              </div>
            </dl>

            {isAuthenticated && folders.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[#373E47] space-y-1.5">
                <label className="text-xs font-medium text-[#768390] block">
                  Save to Folder
                </label>
                <Select
                  value={selectedFolderId}
                  onChange={(e) => handleAssignFolder(e.target.value)}
                  className="h-9 text-xs"
                >
                  <option value="">Default Bookmarks</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </Card>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6 lg:order-1">
          <Card className="p-5 sm:p-7 border border-[#444C56] bg-[#22272E]">
            <div className="flex items-start justify-between mb-5 gap-3">
              <Badge className={`px-2.5 py-1 font-mono text-xs ${getFileIconColor(resource.fileType)}`}>
                <FileText className="w-3.5 h-3.5 mr-1.5" />
                {resource.fileType} • {formatBytes(resource.fileSize)}
              </Badge>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLikeToggle}
                  className={
                    resource.isLiked
                      ? "border-[#B083F0] text-[#B083F0] bg-[#B083F0]/15"
                      : ""
                  }
                >
                  <ThumbsUp className="w-4 h-4 mr-1.5" />
                  {resource.likesCount || 0}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className={
                    resource.isBookmarked
                      ? "border-[#E3B341] text-[#E3B341] bg-[#E3B341]/15"
                      : ""
                  }
                  onClick={handleBookmark}
                  aria-label="Toggle bookmark"
                >
                  <Bookmark className="w-4 h-4" fill={resource.isBookmarked ? "currentColor" : "none"} />
                </Button>
                {isAuthenticated && (
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShowReportModal(true)}
                    title="Report incorrect or broken document"
                    className="hover:border-[#E5534B]/50 hover:text-[#F47067]"
                  >
                    <Flag className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#CDD9E5] mb-3 leading-tight">
              {resource.title}
            </h1>

            <p className="text-sm sm:text-base text-[#ADBAC7] mb-6 whitespace-pre-wrap leading-relaxed">
              {resource.description || "No description provided."}
            </p>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 sm:gap-5 text-xs sm:text-sm text-[#768390] bg-[#1C2128] p-3.5 rounded-lg mb-6 border border-[#444C56]">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#539BF5] shrink-0" />
                <span className="font-medium text-[#CDD9E5] truncate">
                  {resource.uploaderName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#539BF5] shrink-0" />
                <span>{format(new Date(resource.createdAt), "MMM d, yyyy")}</span>
              </div>
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#539BF5] shrink-0" />
                <span>{resource.viewCount} views</span>
              </div>
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-[#3FB950] shrink-0" />
                <span>{resource.downloadCount} downloads</span>
              </div>
            </div>

            {resource.tags && resource.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-6">
                {resource.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="font-mono text-[11px]">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button size="lg" className="w-full sm:w-auto" onClick={handleDownload}>
                <Download className="w-4 h-4 mr-2" />
                Download Resource
              </Button>
              {(isAdmin || isContributor || user?.id === resource.uploaderId) &&
                isLocalApiFile && (
                  <Button
                    variant="outline"
                    size="lg"
                    isLoading={isExtractingPyq}
                    onClick={handleExtractPyq}
                    className="w-full sm:w-auto"
                  >
                    <Sparkles className="w-4 h-4 mr-2 text-[#B083F0]" />
                    Extract PYQ Questions
                  </Button>
                )}
            </div>

            {/* Embedded File Viewer with Zoom, Page Nav & Fullscreen */}
            {resource.fileUrl && (
              <div
                className={
                  isFullscreen
                    ? "fixed inset-0 z-50 bg-[#1C2128] flex flex-col p-4"
                    : "mt-7 pt-6 border-t border-[#373E47]"
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-[#CDD9E5] uppercase tracking-wider">
                    Document Preview
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPdf && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                          title="Previous page"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </Button>
                        <span className="text-xs font-mono text-[#ADBAC7] px-1.5">
                          Pg {pdfPage}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPdfPage((p) => p + 1)}
                          title="Next page"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setZoom((z) => Math.max(50, z - 25))}
                          title="Zoom out"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </Button>
                        <span className="text-xs font-mono text-[#ADBAC7] px-1">
                          {zoom}%
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setZoom((z) => Math.min(200, z + 25))}
                          title="Zoom in"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsFullscreen(!isFullscreen)}
                      title={isFullscreen ? "Exit fullscreen" : "Fullscreen reading"}
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-3.5 h-3.5" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5" />
                      )}
                    </Button>
                    <a
                      href={resource.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border border-[#444C56] bg-[#2D333B] text-xs text-[#539BF5] hover:border-[#539BF5]"
                      title="Open in new tab"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div
                  className={`bg-[#1C2128] rounded-lg border border-[#444C56] overflow-hidden flex items-center justify-center ${
                    isFullscreen ? "flex-1" : "min-h-[420px]"
                  }`}
                >
                  {previewError ? (
                    <div className="text-center p-8 text-[#768390]">
                      <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-[#E3B341]" />
                      <p className="font-medium text-[#CDD9E5]">
                        Unable to render inline preview
                      </p>
                      <p className="text-xs mt-1.5 mb-4">
                        The file may be external or blocked from embedding. Use the download button to view it.
                      </p>
                      <Button size="sm" onClick={handleDownload}>
                        <Download className="w-3.5 h-3.5 mr-1.5" /> Download PDF
                      </Button>
                    </div>
                  ) : isImage ? (
                    <img
                      src={resource.fileUrl}
                      alt={resource.title}
                      onError={() => setPreviewError(true)}
                      style={{ transform: `scale(${zoom / 100})` }}
                      className="max-w-full max-h-[800px] object-contain transition-transform"
                    />
                  ) : isPdf ? (
                    <iframe
                      key={`${pdfPage}-${zoom}`}
                      src={pdfViewerSrc}
                      onError={() => setPreviewError(true)}
                      className={isFullscreen ? "w-full h-full" : "w-full h-[600px]"}
                      title="PDF Preview"
                    />
                  ) : (
                    <div className="text-center p-8 text-[#768390]">
                      <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p className="font-medium text-[#ADBAC7]">
                        Preview not available for {resource.fileType || "this file type"}
                      </p>
                      <p className="text-xs mt-1.5">
                        Click Download Resource above to view this file.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>

          {/* Comments Section */}
          <Card className="p-5 sm:p-7 border border-[#444C56] bg-[#22272E]">
            <h3 className="text-lg font-semibold text-[#CDD9E5] mb-5 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#539BF5]" />
              Comments ({resource.comments?.length || 0})
            </h3>

            {isAuthenticated ? (
              <form onSubmit={handleComment} className="flex gap-3 mb-6">
                <div className="w-9 h-9 rounded-full bg-[#2D333B] border border-[#444C56] text-[#539BF5] flex items-center justify-center font-semibold shrink-0 text-sm">
                  {user?.name?.charAt(0)}
                </div>
                <div className="flex-1 flex gap-2">
                  <Input
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!commentText.trim()}
                    isLoading={isCommenting}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </form>
            ) : (
              <div className="bg-[#1C2128] p-4 rounded-lg mb-6 text-center border border-[#444C56] text-[#768390] text-sm">
                Please{" "}
                <Link href="/login" className="text-[#539BF5] hover:underline font-medium">
                  log in
                </Link>{" "}
                to join the discussion.
              </div>
            )}

            <div className="space-y-4">
              {resource.comments?.map((comment) => (
                <div key={comment.id} className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#2D333B] border border-[#444C56] text-[#ADBAC7] flex items-center justify-center font-semibold shrink-0 text-xs">
                    {comment.userName.charAt(0)}
                  </div>
                  <div className="flex-1 bg-[#1C2128] p-3.5 rounded-lg border border-[#444C56] min-w-0">
                    <div className="flex justify-between items-start mb-1 gap-2">
                      <span className="font-semibold text-[#CDD9E5] text-sm truncate">
                        {comment.userName}
                      </span>
                      <span className="text-xs text-[#768390] shrink-0">
                        {format(new Date(comment.createdAt), "MMM d, yyyy")}
                      </span>
                    </div>
                    <p className="text-[#ADBAC7] text-sm break-words leading-relaxed">
                      {comment.content}
                    </p>
                    {(user?.id === comment.userId || isAdmin) && (
                      <button
                        onClick={() => deleteComment({ id: comment.id })}
                        className="text-xs text-[#F47067] mt-2 flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {resource.comments?.length === 0 && (
                <p className="text-center text-[#768390] py-4 text-sm">
                  No comments yet. Be the first to share your thoughts!
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-[#1C2128]/80 flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 border border-[#444C56] bg-[#22272E]">
            <h3 className="text-base font-semibold text-[#CDD9E5] mb-1.5 flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#F47067]" />
              Report Resource
            </h3>
            <p className="text-xs text-[#768390] mb-4">
              Let administrators know if this file is corrupted, mislabeled, or violates guidelines.
            </p>
            <form onSubmit={handleReportSubmit} className="space-y-4">
              <textarea
                required
                minLength={5}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe the issue (e.g., wrong subject, corrupted PDF, incomplete pages)..."
                className="w-full min-h-[96px] rounded-md border border-[#444C56] bg-[#1C2128] px-3 py-2 text-sm text-[#ADBAC7] placeholder:text-[#768390] focus:outline-none focus:border-[#539BF5]"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowReportModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" isLoading={isReporting}>
                  Submit Report
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </Layout>
  );
}
