import { useState, useEffect } from "react";
import { useListResources } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { ResourceCard, ResourceCardSkeleton } from "@/components/resource-card";
import { Button, Select } from "@/components/ui-elements";
import {
  Search,
  X,
  Laptop,
  Monitor,
  Cpu,
  Settings,
  HardHat,
  FlaskConical,
  Zap,
  Database,
  Dna,
  Filter,
  GraduationCap,
  FileSearch,
  ChevronDown,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const BRANCH_ICONS = {
  "Computer Science": Monitor,
  Electronics: Cpu,
  Mechanical: Settings,
  Civil: HardHat,
  Chemical: FlaskConical,
  Electrical: Zap,
  "Information Technology": Database,
  Biotechnology: Dna,
};

const BRANCHES = Object.keys(BRANCH_ICONS);

export function SectionPage({
  title,
  subtitle,
  icon: Icon,
  categoryId,
  accentClass,
  bgClass,
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [branch, setBranch] = useState("");
  const [semester, setSemester] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading } = useListResources({
    page: 1,
    limit: 30,
    categoryId,
    search: debouncedSearch || undefined,
    branch: branch || undefined,
    semester: semester ? Number(semester) : undefined,
    sortBy,
  });

  const activeBranches = BRANCHES;
  const activeFilterCount = [branch, semester, debouncedSearch].filter(
    Boolean,
  ).length;

  const clearFilters = () => {
    setBranch("");
    setSemester("");
    setSearch("");
  };

  const titleWords = title.split(" ");
  const lastWord = titleWords.pop();
  const firstPart = titleWords.join(" ");

  const textColorClass =
    accentClass.split(" ").find((c) => c.startsWith("text-")) ||
    "text-[#539BF5]";

  return (
    <Layout>
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className={`relative rounded-xl overflow-hidden mb-6 border border-[#444C56] bg-[#22272E] gh-dot-grid ${bgClass || ""}`}
      >
        <Icon
          className={`absolute -right-6 -top-6 w-44 h-44 opacity-[0.06] ${textColorClass} transform rotate-12 pointer-events-none`}
        />

        <div className="px-5 py-7 sm:px-8 sm:py-10 relative z-10">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-4 border border-[#444C56] bg-[#2D333B] ${textColorClass}`}
          >
            <Icon className="w-3.5 h-3.5" />
            {title}
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#CDD9E5] mb-2.5 leading-tight tracking-tight">
            {firstPart} <span className={textColorClass}>{lastWord}</span>
          </h1>
          <p className="text-[#768390] text-sm sm:text-base mb-6 max-w-2xl leading-relaxed">
            {subtitle}
          </p>

          {/* Search Bar */}
          <div className="relative w-full max-w-3xl mb-4">
            <Search
              className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${textColorClass}`}
            />
            <input
              type="search"
              placeholder={`Search ${title.toLowerCase()}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-lg border border-[#444C56] bg-[#1C2128] text-sm text-[#CDD9E5] placeholder:text-[#768390] focus:outline-none focus:border-[#539BF5] focus:ring-2 focus:ring-[#539BF5]/25 transition-colors"
            />
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap gap-3 max-w-3xl">
            <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
              <GraduationCap
                className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${textColorClass} pointer-events-none`}
              />
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full h-10 pl-9 pr-8 rounded-lg border border-[#444C56] bg-[#1C2128] text-sm font-medium text-[#ADBAC7] appearance-none focus:outline-none focus:border-[#539BF5] cursor-pointer"
              >
                <option value="">Filter by Branch</option>
                {activeBranches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#768390] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              onClick={() => setShowFilters(true)}
              className="flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-[#444C56] bg-[#2D333B] text-sm font-medium text-[#ADBAC7] hover:text-[#CDD9E5] hover:border-[#768390] transition-colors cursor-pointer"
            >
              <Filter className={`w-4 h-4 ${textColorClass}`} />
              More Filters
            </button>
          </div>
        </div>
      </motion.div>

      {/* Branch Horizontal Scroll */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-3 scrollbar-hide -mx-3 px-3 sm:mx-0 sm:px-0">
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => setBranch("")}
          className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors border cursor-pointer ${
            !branch
              ? "bg-[#539BF5]/15 border-[#539BF5] text-[#539BF5]"
              : "bg-[#22272E] border-[#444C56] text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5]"
          }`}
        >
          <Laptop className="w-4 h-4" />
          All Branches
        </motion.button>
        {activeBranches.map((b) => {
          const BranchIcon = BRANCH_ICONS[b] || Laptop;
          const isActive = branch === b;
          return (
            <motion.button
              whileTap={{ scale: 0.95 }}
              key={b}
              onClick={() => setBranch(isActive ? "" : b)}
              className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors border cursor-pointer ${
                isActive
                  ? "bg-[#539BF5]/15 border-[#539BF5] text-[#539BF5]"
                  : "bg-[#22272E] border-[#444C56] text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5]"
              }`}
            >
              <BranchIcon
                className={`w-4 h-4 ${isActive ? "text-[#539BF5]" : textColorClass}`}
              />
              {b}
            </motion.button>
          );
        })}
      </div>

      {/* Semester Horizontal Scroll */}
      <div className="flex gap-2 overflow-x-auto pb-4 mb-6 scrollbar-hide -mx-3 px-3 sm:mx-0 sm:px-0">
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={() => setSemester("")}
          className={`shrink-0 px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-colors border cursor-pointer ${
            !semester
              ? "bg-[#2D333B] border-[#539BF5] text-[#CDD9E5]"
              : "bg-[#22272E] border-[#444C56] text-[#768390] hover:text-[#ADBAC7] hover:bg-[#2D333B]"
          }`}
        >
          All Sems
        </motion.button>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => {
          const isActive = String(s) === semester;
          return (
            <motion.button
              whileTap={{ scale: 0.94 }}
              key={s}
              onClick={() => setSemester(isActive ? "" : String(s))}
              className={`shrink-0 px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-colors border cursor-pointer ${
                isActive
                  ? "bg-[#2D333B] border-[#539BF5] text-[#CDD9E5]"
                  : "bg-[#22272E] border-[#444C56] text-[#768390] hover:text-[#ADBAC7] hover:bg-[#2D333B]"
              }`}
            >
              Sem {s}
            </motion.button>
          );
        })}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <ResourceCardSkeleton key={i} />
          ))}
        </div>
      ) : data?.resources.length === 0 ? (
        <div className="text-center py-16 bg-[#22272E] rounded-lg border border-dashed border-[#444C56] mt-2">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#2D333B] border border-[#444C56] flex items-center justify-center">
            <FileSearch className={`w-7 h-7 ${textColorClass}`} />
          </div>
          <h3 className="text-lg font-semibold text-[#CDD9E5] mb-1.5">
            No {title} found
          </h3>
          <p className="text-[#768390] max-w-sm mx-auto mb-6 text-sm px-4">
            Try changing the branch, semester or filters, or search for a
            different topic.
          </p>
          <Button onClick={clearFilters} variant="outline">
            <Search className="w-4 h-4 mr-2" />
            Reset Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {data?.resources.map((r, idx) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.25), duration: 0.2 }}
            >
              <ResourceCard resource={r} />
            </motion.div>
          ))}
        </div>
      )}

      {/* Filter Sheet Modal */}
      <AnimatePresence>
        {showFilters && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-[#1C2128]/75"
              onClick={() => setShowFilters(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 bg-[#22272E] border-t border-[#444C56] rounded-t-xl p-6 max-h-[85vh] overflow-y-auto"
            >
              <div className="max-w-xl mx-auto">
                <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#373E47]">
                  <h3 className="font-semibold text-base text-[#CDD9E5]">
                    More Filters
                  </h3>
                  <button
                    onClick={() => setShowFilters(false)}
                    className="p-1.5 rounded-md bg-[#2D333B] text-[#768390] hover:text-[#CDD9E5] transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-[#ADBAC7] block mb-2">
                      Sort By
                    </label>
                    <Select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    >
                      <option value="newest">Newest First</option>
                      <option value="topRated">Top Rated</option>
                      <option value="mostDownloaded">Most Downloaded</option>
                      <option value="popular">Most Popular</option>
                    </Select>
                  </div>
                  {activeFilterCount > 0 && (
                    <button
                      onClick={() => {
                        clearFilters();
                        setShowFilters(false);
                      }}
                      className="w-full text-xs text-[#539BF5] font-medium hover:underline text-center py-2 cursor-pointer"
                    >
                      Clear all filters
                    </button>
                  )}
                </div>
                <div className="pt-5">
                  <Button
                    className="w-full h-10"
                    onClick={() => setShowFilters(false)}
                  >
                    Show {data?.total || 0} results
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </Layout>
  );
}
