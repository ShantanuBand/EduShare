import { useState, useEffect, useRef } from "react";
import {
  useListResources,
  useListCategories,
  useListColleges,
} from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Layout } from "@/components/layout";
import { ResourceCard, ResourceCardSkeleton } from "@/components/resource-card";
import { Button, Select, Input } from "@/components/ui-elements";
import {
  Search,
  SlidersHorizontal,
  X,
  ClipboardList,
  FileQuestion,
  Sparkles,
  Layers,
  ArrowRight,
  Zap,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { MAHARASHTRA_CITIES } from "../lib/constants";
import { Link, useSearch } from "wouter";

const QUICK_SECTIONS = [
  {
    href: "/assignments",
    label: "Assignments",
    desc: "Solutions & submissions",
    icon: ClipboardList,
    iconColor: "text-[#F78166]",
    topBar: "bg-[#F78166]",
    hoverBorder: "hover:border-[#F78166]/60",
  },
  {
    href: "/pyq",
    label: "Previous Year Questions",
    desc: "Past exam papers",
    icon: FileQuestion,
    iconColor: "text-[#B083F0]",
    topBar: "bg-[#B083F0]",
    hoverBorder: "hover:border-[#B083F0]/60",
  },
  {
    href: "/important-topics",
    label: "Important Topics",
    desc: "High-weightage areas",
    icon: Sparkles,
    iconColor: "text-[#3FB950]",
    topBar: "bg-[#3FB950]",
    hoverBorder: "hover:border-[#3FB950]/60",
  },
  {
    href: "/papers",
    label: "Semester Papers",
    desc: "Branch & semester wise",
    icon: Layers,
    iconColor: "text-[#539BF5]",
    topBar: "bg-[#539BF5]",
    hoverBorder: "hover:border-[#539BF5]/60",
  },
];

const POPULAR_TAGS = [
  { label: "Notes", dot: "bg-[#539BF5]" },
  { label: "Operating Systems", dot: "bg-[#B083F0]" },
  { label: "Data Structures", dot: "bg-[#F78166]" },
  { label: "DBMS", dot: "bg-[#39C5CF]" },
  { label: "Mathematics", dot: "bg-[#3FB950]" },
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const { t } = useI18n();
  const queryString = useSearch();
  const initialParams = new URLSearchParams(queryString);

  const [search, setSearch] = useState(initialParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(initialParams.get("search") || "");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const searchBoxRef = useRef(null);

  const [hierarchy, setHierarchy] = useState({
    universities: [],
    courses: [],
    branches: [],
  });

  const [filters, setFilters] = useState({
    university: "",
    collegeId: "",
    categoryId: "",
    course: "",
    branch: initialParams.get("branch") || "",
    semester: initialParams.get("semester") || "",
    subjectCode: "",
    examYear: "",
    fileType: "",
    sortBy: "newest",
  });

  const [selectedCity, setSelectedCity] = useState("");
  const { data: categories } = useListCategories();
  const { data: colleges } = useListColleges();

  useEffect(() => {
    fetch("/api/academics/hierarchy")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHierarchy(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
      if (isAuthenticated && search.trim().length >= 2) {
        fetch("/api/dashboard/search-history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ query: search.trim() }),
        }).catch(() => {});
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [search, isAuthenticated]);

  useEffect(() => {
    if (search.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/resources/suggestions?q=${encodeURIComponent(search.trim())}`)
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((d) => setSuggestions(d.suggestions || []))
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: resourcesData, isLoading } = useListResources({
    page,
    limit: 12,
    search: debouncedSearch || undefined,
    university: filters.university || undefined,
    collegeId: filters.collegeId ? Number(filters.collegeId) : undefined,
    categoryId: filters.categoryId ? Number(filters.categoryId) : undefined,
    course: filters.course || undefined,
    branch: filters.branch || undefined,
    semester: filters.semester ? Number(filters.semester) : undefined,
    subjectCode: filters.subjectCode || undefined,
    examYear: filters.examYear ? Number(filters.examYear) : undefined,
    fileType: filters.fileType || undefined,
    sortBy: filters.sortBy,
  });

  const cities = MAHARASHTRA_CITIES;
  const filteredColleges =
    (colleges || []).filter(
      (c) =>
        (!selectedCity || c.city === selectedCity) &&
        (!filters.university || c.university === filters.university),
    ) || [];

  const handleFilterChange = (key, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({
      university: "",
      collegeId: "",
      categoryId: "",
      course: "",
      branch: "",
      semester: "",
      subjectCode: "",
      examYear: "",
      fileType: "",
      sortBy: "newest",
    });
    setSearch("");
    setDebouncedSearch("");
    setSelectedCity("");
    setPage(1);
  };

  const activeFilterCount =
    Object.entries(filters).filter(([k, v]) => v && (k !== "sortBy" || v !== "newest")).length +
    (search ? 1 : 0) +
    (selectedCity ? 1 : 0);

  const FilterPanel = () => (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#ADBAC7] block">Sort By</label>
        <Select aria-label="Sort By" value={filters.sortBy} onChange={(e) => handleFilterChange("sortBy", e.target.value)}>
          <option value="newest">Newest First</option>
          <option value="popular">Most Popular</option>
          <option value="mostDownloaded">Most Downloaded</option>
          <option value="topRated">Top Rated</option>
        </Select>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[#373E47]">
        <label className="text-xs font-semibold text-[#ADBAC7] block">
          University & College
        </label>

        <Select
          aria-label="Filter by University"
          value={filters.university}
          onChange={(e) => {
            handleFilterChange("university", e.target.value);
            handleFilterChange("collegeId", "");
          }}
        >
          <option value="">All Universities</option>
          {hierarchy.universities.map((u) => (
            <option key={u.id} value={u.name}>
              {u.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by City"
          value={selectedCity}
          onChange={(e) => {
            setSelectedCity(e.target.value);
            handleFilterChange("collegeId", "");
          }}
        >
          <option value="">All Cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by College"
          value={filters.collegeId}
          onChange={(e) => handleFilterChange("collegeId", e.target.value)}
        >
          <option value="">All Colleges</option>
          {filteredColleges.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[#373E47]">
        <label className="text-xs font-semibold text-[#ADBAC7] block">
          Course, Branch & Subject
        </label>

        <Select aria-label="Filter by Course" value={filters.course} onChange={(e) => handleFilterChange("course", e.target.value)}>
          <option value="">All Courses</option>
          {hierarchy.courses.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </Select>

        <Select aria-label="Filter by Branch" value={filters.branch} onChange={(e) => handleFilterChange("branch", e.target.value)}>
          <option value="">All Branches</option>
          {hierarchy.branches.map((b) => (
            <option key={b.id} value={b.name}>
              {b.name}
            </option>
          ))}
        </Select>

        <Input
          placeholder="Subject code (e.g. CS401)"
          value={filters.subjectCode}
          onChange={(e) => handleFilterChange("subjectCode", e.target.value)}
          className="h-9 text-xs"
        />
      </div>

      <div className="space-y-1.5 pt-2 border-t border-[#373E47]">
        <label className="text-xs font-semibold text-[#ADBAC7] block">Category</label>
        <Select
          aria-label="Filter by Category"
          value={filters.categoryId}
          onChange={(e) => handleFilterChange("categoryId", e.target.value)}
        >
          <option value="">All Categories</option>
          {Array.isArray(categories) &&
            categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#ADBAC7] block">Semester</label>
          <Select aria-label="Filter by Semester" value={filters.semester} onChange={(e) => handleFilterChange("semester", e.target.value)}>
            <option value="">All</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                Sem {s}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#ADBAC7] block">Exam Year</label>
          <Select aria-label="Filter by Exam Year" value={filters.examYear} onChange={(e) => handleFilterChange("examYear", e.target.value)}>
            <option value="">All</option>
            {[2026, 2025, 2024, 2023, 2022, 2021, 2020].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[#ADBAC7] block">File Type</label>
        <Select aria-label="Filter by File Type" value={filters.fileType} onChange={(e) => handleFilterChange("fileType", e.target.value)}>
          <option value="">All Formats</option>
          <option value="PDF">PDF</option>
          <option value="PPT">PPT</option>
          <option value="DOC">DOC</option>
          <option value="IMAGE">Image</option>
        </Select>
      </div>

      {activeFilterCount > 0 && (
        <button
          onClick={clearFilters}
          className="w-full text-xs text-[#539BF5] font-medium hover:underline text-center pt-2 cursor-pointer"
        >
          Clear all filters ({activeFilterCount})
        </button>
      )}
    </div>
  );

  return (
    <Layout>
      {/* Hero Section */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative overflow-visible rounded-xl border border-[#444C56] bg-[#22272E] mb-8 p-6 sm:p-10 md:p-12 gh-dot-grid"
      >
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-4 bg-[#1C2128] text-[#539BF5] border border-[#444C56]">
            <span className="w-2 h-2 rounded-full bg-[#3FB950]" />
            {t("heroBadge")}
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#CDD9E5] mb-3 leading-tight tracking-tight">
            {t("heroTitle")}{" "}
            <span className="text-[#3FB950]">{t("heroAccent")}</span>
          </h1>

          <p className="text-sm sm:text-base text-[#768390] mb-6 max-w-xl leading-relaxed">
            {t("heroSubtitle")}
          </p>

          <div className="flex flex-col gap-3.5" ref={searchBoxRef}>
            <div className="relative max-w-2xl">
              <div className="flex items-center gap-2 bg-[#1C2128] p-1.5 rounded-lg border border-[#444C56] focus-within:border-[#539BF5] focus-within:ring-2 focus-within:ring-[#539BF5]/20 transition-all">
                <Search className="ml-3 w-4 h-4 text-[#768390] shrink-0" />
                <input
                  type="search"
                  placeholder={t("searchPlaceholder")}
                  value={search}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setShowSuggestions(true);
                  }}
                  className="w-full h-10 px-2 border-none bg-transparent text-sm text-[#CDD9E5] placeholder:text-[#768390] outline-none"
                />
                <Button
                  type="button"
                  onClick={() => {
                    setDebouncedSearch(search);
                    setShowSuggestions(false);
                  }}
                  className="h-9 px-5 shrink-0 hidden sm:inline-flex"
                >
                  {t("searchBtn")}
                </Button>
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#22272E] border border-[#444C56] rounded-lg shadow-xl shadow-black/40 z-30 overflow-hidden divide-y divide-[#373E47]">
                  {suggestions.map((s, idx) => (
                    <button
                      key={`${s.label}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSearch(s.label);
                        setDebouncedSearch(s.label);
                        setShowSuggestions(false);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-sm text-[#ADBAC7] hover:bg-[#2D333B] hover:text-[#CDD9E5] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{s.label}</span>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#1C2128] border border-[#444C56] text-[#768390] shrink-0">
                        {s.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#768390] mr-1">Popular:</span>
              {POPULAR_TAGS.map((tag) => (
                <motion.button
                  key={tag.label}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setSearch(tag.label);
                    setDebouncedSearch(tag.label);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#1C2128] rounded-full text-xs font-medium text-[#ADBAC7] border border-[#444C56] cursor-pointer hover:border-[#539BF5] hover:text-[#CDD9E5] transition-colors"
                >
                  <span className={`w-2 h-2 rounded-full ${tag.dot}`} />
                  {tag.label}
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick Access Section Cards */}
      <div className="mb-8 sm:mb-10">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-[#22272E] border border-[#444C56] flex items-center justify-center text-[#E3B341] shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <h2 className="font-semibold text-lg sm:text-xl text-[#CDD9E5]">
              {t("quickAccess")}
            </h2>
          </div>
          <Link href="/papers">
            <span className="text-xs sm:text-sm font-medium text-[#539BF5] flex items-center gap-1 hover:underline cursor-pointer">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
        <p className="text-sm text-[#768390] mb-4">
          Explore curated academic resource repositories
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICK_SECTIONS.map((section, idx) => {
            const Icon = section.icon;
            return (
              <Link key={section.href} href={section.href}>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05, duration: 0.22 }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className={`group rounded-lg border border-[#444C56] bg-[#22272E] ${section.hoverBorder} hover:bg-[#262C36] overflow-hidden cursor-pointer transition-colors duration-150 h-full flex flex-col`}
                >
                  <div className={`h-[2px] w-full ${section.topBar} opacity-75 group-hover:opacity-100 transition-opacity`} />
                  <div className="p-4 sm:p-5 flex-1 flex flex-col">
                    <div className="w-9 h-9 rounded-md bg-[#2D333B] border border-[#444C56] flex items-center justify-center mb-3.5">
                      <Icon className={`w-4 h-4 ${section.iconColor}`} />
                    </div>
                    <p className="font-semibold text-sm sm:text-base text-[#CDD9E5] group-hover:text-[#539BF5] transition-colors mb-1">
                      {section.label}
                    </p>
                    <div className="flex items-end justify-between mt-auto pt-1">
                      <p className="text-xs text-[#768390] leading-snug">{section.desc}</p>
                      <ArrowRight className="w-4 h-4 text-[#768390] group-hover:text-[#539BF5] group-hover:translate-x-1 transition-all shrink-0" />
                    </div>
                  </div>
                </motion.div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Mobile Filter Sheet */}
      <AnimatePresence>
        {showFilters && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-[#1C2128]/75 lg:hidden"
              onClick={() => setShowFilters(false)}
            />

            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 bg-[#22272E] border-t border-[#444C56] rounded-t-xl p-5 lg:hidden max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#373E47]">
                <h3 className="font-semibold text-base text-[#CDD9E5] flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#539BF5]" />
                  {t("filters")}
                </h3>
                <button
                  onClick={() => setShowFilters(false)}
                  className="p-1.5 rounded-md text-[#768390] hover:text-[#CDD9E5] hover:bg-[#2D333B]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <FilterPanel />
              <div className="pt-5 pb-2">
                <Button className="w-full h-10" onClick={() => setShowFilters(false)}>
                  Show {resourcesData?.total || 0} results
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
        {/* Desktop Filter Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 sticky top-20">
          <div className="bg-[#22272E] rounded-lg border border-[#444C56] p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#373E47]">
              <h3 className="font-semibold text-sm text-[#CDD9E5] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#539BF5]" />
                {t("filters")}
              </h3>
              {activeFilterCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-[#539BF5] font-medium hover:underline cursor-pointer"
                >
                  {t("clearAll")}
                </button>
              )}
            </div>
            <FilterPanel />
          </div>
        </aside>

        {/* Results Grid */}
        <div className="flex-1 w-full min-w-0">
          <div className="flex justify-between items-center mb-4 sm:mb-5 gap-3">
            <h2 className="text-lg sm:text-xl font-semibold text-[#CDD9E5]">
              {isLoading ? t("loading") : `${resourcesData?.total || 0} resources`}
            </h2>
            <motion.div whileTap={{ scale: 0.95 }} className="lg:hidden shrink-0">
              <Button variant="outline" size="sm" onClick={() => setShowFilters(true)}>
                <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5 text-[#539BF5]" />
                {t("filters")}
                {activeFilterCount > 0 && (
                  <span className="ml-1.5 px-1.5 rounded-full text-[10px] bg-[#3FB950]/20 text-[#3FB950] border border-[#3FB950]/40">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </motion.div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <ResourceCardSkeleton key={i} />
              ))}
            </div>
          ) : !resourcesData?.resources || resourcesData?.resources.length === 0 ? (
            <div className="text-center py-16 sm:py-20 bg-[#22272E] rounded-lg border border-dashed border-[#444C56]">
              <div className="w-14 h-14 bg-[#2D333B] border border-[#444C56] rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-6 h-6 text-[#768390]" />
              </div>
              <h3 className="text-base sm:text-lg font-semibold text-[#CDD9E5] mb-1.5">
                {t("noResults")}
              </h3>
              <p className="text-[#768390] max-w-md mx-auto mb-6 px-4 text-sm">
                Try adjusting your filters or search terms to find matching materials.
              </p>
              <Button onClick={clearFilters} variant="outline">
                Clear all filters
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {resourcesData?.resources.map((resource, idx) => (
                  <motion.div
                    key={resource.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.035, 0.3), duration: 0.2 }}
                  >
                    <ResourceCard resource={resource} />
                  </motion.div>
                ))}
              </div>

              {/* Pagination */}
              {(resourcesData?.totalPages || 1) > 1 && (
                <div className="mt-7 flex items-center justify-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" /> Previous
                  </Button>
                  <span className="text-xs text-[#768390] font-mono">
                    Page {resourcesData.page} of {resourcesData.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= resourcesData.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
