import { Link } from "wouter";
import {
  Download,
  Star,
  Bookmark,
  FileText,
  User,
  ThumbsUp,
  CheckCircle2,
} from "lucide-react";
import { Card, Badge } from "./ui-elements.jsx";
import { getFileIconColor } from "@/lib/utils";
import {
  useAddBookmark,
  useRemoveBookmark,
  getListResourcesQueryKey,
  getListBookmarksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

const GH_LANG_DOTS = [
  "bg-[#539BF5]",
  "bg-[#F78166]",
  "bg-[#3FB950]",
  "bg-[#B083F0]",
  "bg-[#E3B341]",
  "bg-[#39C5CF]",
];

function getSubjectDotColor(text = "") {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }
  return GH_LANG_DOTS[Math.abs(hash) % GH_LANG_DOTS.length];
}

export function ResourceCard({ resource }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { mutate: addBookmark } = useAddBookmark({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListResourcesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListBookmarksQueryKey() });
        toast({
          title: "Bookmarked",
          description: "Resource added to your bookmarks.",
        });
      },
    },
  });

  const { mutate: removeBookmark } = useRemoveBookmark({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListResourcesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListBookmarksQueryKey() });
        toast({
          title: "Removed",
          description: "Resource removed from your bookmarks.",
        });
      },
    },
  });

  const toggleBookmark = (e) => {
    e.preventDefault();
    if (!isAuthenticated)
      return toast({
        title: "Login required",
        description: "Please log in to bookmark resources.",
        variant: "destructive",
      });
    if (resource.isBookmarked) {
      removeBookmark({ resourceId: resource.id });
    } else {
      addBookmark({ resourceId: resource.id });
    }
  };

  const dotColor = getSubjectDotColor(resource.subject || resource.fileType);

  return (
    <Link href={`/resource/${resource.id}`}>
      <motion.div
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        className="h-full"
      >
        <Card className="group h-full flex flex-col border border-[#444C56] bg-[#22272E] hover:border-[#539BF5]/70 hover:bg-[#262C36] transition-colors duration-150 cursor-pointer relative">
          {/* Subtle top accent line visible on mobile & stronger on hover */}
          <div
            className={`h-[2px] w-full ${dotColor} opacity-45 group-hover:opacity-100 transition-opacity duration-200`}
          />

          <div className="p-5 pt-4 flex-1 flex flex-col">
            <div className="flex justify-between items-start mb-3 gap-2">
              <Badge
                className={`font-mono text-[11px] ${getFileIconColor(resource.fileType)}`}
              >
                <FileText className="w-3 h-3 mr-1" />
                {resource.fileType}
              </Badge>
              <motion.button
                whileTap={{ scale: 0.85 }}
                onClick={toggleBookmark}
                aria-label={
                  resource.isBookmarked
                    ? "Remove bookmark"
                    : "Bookmark resource"
                }
                className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                  resource.isBookmarked
                    ? "bg-[#E3B341]/15 border-[#E3B341]/40 text-[#E3B341]"
                    : "bg-[#2D333B] border-[#444C56] text-[#768390] hover:text-[#CDD9E5] hover:border-[#768390]"
                }`}
              >
                <Bookmark
                  className="w-4 h-4"
                  fill={resource.isBookmarked ? "currentColor" : "none"}
                />
              </motion.button>
            </div>

            <h3 className="font-semibold text-base leading-snug mb-2.5 text-[#CDD9E5] group-hover:text-[#539BF5] transition-colors line-clamp-2">
              {resource.title}
            </h3>

            <div className="flex flex-wrap gap-1.5 mb-3.5 items-center">
              {resource.subject && (
                <Badge variant="secondary" className="text-[11px] gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                  {resource.subject}
                </Badge>
              )}
              {resource.semester && (
                <Badge variant="secondary" className="text-[11px]">
                  Sem {resource.semester}
                </Badge>
              )}
              {resource.branch && (
                <Badge variant="outline" className="text-[11px] text-[#768390]">
                  {resource.branch}
                </Badge>
              )}
              {resource.examType && (
                <Badge
                  variant="outline"
                  className="text-[11px] border-[#B083F0]/40 bg-[#B083F0]/10 text-[#B083F0]"
                >
                  {resource.examType}
                </Badge>
              )}
              {resource.academicYear && (
                <Badge variant="outline" className="text-[11px] text-[#768390]">
                  {resource.academicYear}
                </Badge>
              )}
              {resource.status === "approved" && (
                <Badge variant="success" className="ml-auto text-[11px]">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  Verified
                </Badge>
              )}
            </div>

            <p className="text-sm text-[#768390] line-clamp-2 mb-4 flex-1 leading-relaxed">
              {resource.description || "No description provided."}
            </p>

            <div className="flex items-center gap-2.5 text-xs text-[#768390] mt-auto pt-3.5 border-t border-[#373E47] overflow-hidden">
              <div className="flex items-center gap-1.5 shrink-0 text-[#ADBAC7]">
                <User className="w-3.5 h-3.5 text-[#539BF5]" />
                <span className="truncate max-w-[90px]">
                  {resource.uploaderName}
                </span>
              </div>
              <span className="text-[#444C56]">•</span>
              <div className="flex items-center gap-1 shrink-0">
                <Star
                  className="w-3.5 h-3.5 text-[#E3B341]"
                  fill="currentColor"
                />
                <span className="text-[#ADBAC7]">
                  {resource.averageRating
                    ? resource.averageRating.toFixed(1)
                    : "New"}
                </span>
              </div>
              <span className="text-[#444C56]">•</span>
              <div className="flex items-center gap-1 shrink-0">
                <Download className="w-3.5 h-3.5 text-[#3FB950]" />
                <span>{resource.downloadCount}</span>
              </div>
              <span className="text-[#444C56]">•</span>
              <div className="flex items-center gap-1 shrink-0">
                <ThumbsUp className="w-3.5 h-3.5 text-[#B083F0]" />
                <span>{resource.likesCount || 0}</span>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>
    </Link>
  );
}

export function ResourceCardSkeleton() {
  return (
    <Card className="h-[260px] p-5 flex flex-col bg-[#22272E] border-[#444C56]">
      <div className="flex justify-between items-start mb-4">
        <div className="w-16 h-5 gh-shimmer rounded-full"></div>
        <div className="w-7 h-7 gh-shimmer rounded-md"></div>
      </div>
      <div className="w-3/4 h-5 gh-shimmer rounded mb-2"></div>
      <div className="w-1/2 h-5 gh-shimmer rounded mb-4"></div>
      <div className="flex gap-2 mb-4">
        <div className="w-16 h-5 gh-shimmer rounded-full"></div>
        <div className="w-16 h-5 gh-shimmer rounded-full"></div>
      </div>
      <div className="w-full h-10 gh-shimmer rounded mb-4 mt-auto"></div>
      <div className="w-full h-4 gh-shimmer rounded mt-auto pt-3 border-t border-[#373E47]"></div>
    </Card>
  );
}
