import { useState } from "react";
import { useListResources } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { ResourceCard, ResourceCardSkeleton } from "@/components/resource-card";
import { Button } from "@/components/ui-elements";
import {
  Layers,
  BookOpen,
  ChevronDown,
  ChevronRight,
  GraduationCap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";

const BRANCHES = [
  {
    name: "Computer Science",
    short: "CS",
    color: "bg-[#539BF5]/15 text-[#539BF5] border-[#539BF5]/30",
  },
  {
    name: "Electronics",
    short: "ECE",
    color: "bg-[#B083F0]/15 text-[#B083F0] border-[#B083F0]/30",
  },
  {
    name: "Mechanical",
    short: "ME",
    color: "bg-[#F78166]/15 text-[#F78166] border-[#F78166]/30",
  },
  {
    name: "Civil",
    short: "CE",
    color: "bg-[#3FB950]/15 text-[#3FB950] border-[#3FB950]/30",
  },
  {
    name: "Electrical",
    short: "EE",
    color: "bg-[#E3B341]/15 text-[#E3B341] border-[#E3B341]/30",
  },
  {
    name: "Information Technology",
    short: "IT",
    color: "bg-[#39C5CF]/15 text-[#39C5CF] border-[#39C5CF]/30",
  },
  {
    name: "Chemical",
    short: "CHE",
    color: "bg-[#F47067]/15 text-[#F47067] border-[#F47067]/30",
  },
  {
    name: "Biotechnology",
    short: "BT",
    color: "bg-[#E275AD]/15 text-[#E275AD] border-[#E275AD]/30",
  },
];

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

function SemesterSection({ branch, semester }) {
  const [open, setOpen] = useState(semester <= 2);
  const { data, isLoading } = useListResources({
    page: 1,
    limit: 10,
    branch,
    semester,
    sortBy: "newest",
  });

  const count = data?.total ?? 0;

  return (
    <div className="border border-[#444C56] rounded-lg overflow-hidden bg-[#1C2128]">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 bg-[#1C2128] hover:bg-[#2D333B]/60 transition-colors text-left cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-[#22272E] border border-[#444C56] text-[#539BF5] flex items-center justify-center text-xs font-mono font-bold shrink-0">
            {semester}
          </div>
          <div>
            <p className="font-semibold text-[#CDD9E5] text-sm">
              Semester {semester}
            </p>
            <p className="text-xs text-[#768390]">
              {isLoading ? "..." : `${count} resource${count !== 1 ? "s" : ""}`}
            </p>
          </div>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[#768390]" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[#768390]" />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#373E47]"
          >
            <div className="p-4">
              {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[1, 2].map((i) => (
                    <ResourceCardSkeleton key={i} />
                  ))}
                </div>
              ) : count === 0 ? (
                <div className="text-center py-6 text-[#768390]">
                  <BookOpen className="w-7 h-7 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">
                    No resources yet for Semester {semester}
                  </p>
                  <Link href="/upload">
                    <button className="mt-2 text-xs text-[#539BF5] hover:underline font-medium cursor-pointer">
                      Upload the first one
                    </button>
                  </Link>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data?.resources.slice(0, 4).map((r) => (
                      <ResourceCard key={r.id} resource={r} />
                    ))}
                  </div>
                  {count > 4 && (
                    <div className="mt-3 text-center">
                      <Link
                        href={`/?branch=${encodeURIComponent(branch)}&semester=${semester}`}
                      >
                        <Button variant="outline" size="sm">
                          View all {count} resources
                        </Button>
                      </Link>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function BranchPanel({ branch }) {
  const [open, setOpen] = useState(false);

  const { data } = useListResources({
    page: 1,
    limit: 1,
    branch: branch.name,
    sortBy: "newest",
  });
  const total = data?.total ?? 0;

  return (
    <div className="bg-[#22272E] rounded-lg border border-[#444C56] overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-4 p-4 sm:p-5 hover:bg-[#2D333B]/50 transition-colors text-left cursor-pointer"
      >
        <div
          className={`shrink-0 w-11 h-11 rounded-md border flex items-center justify-center font-mono font-bold text-xs ${branch.color}`}
        >
          {branch.short}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[#CDD9E5]">{branch.name}</p>
          <p className="text-xs sm:text-sm text-[#768390]">
            {total} resources across 8 semesters
          </p>
        </div>
        <div
          className={`shrink-0 w-8 h-8 rounded-md border flex items-center justify-center transition-colors ${
            open
              ? "bg-[#539BF5]/15 border-[#539BF5] text-[#539BF5]"
              : "bg-[#2D333B] border-[#444C56] text-[#768390]"
          }`}
        >
          {open ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-4 sm:px-5 pb-4 sm:pb-5 space-y-2.5 border-t border-[#373E47] pt-4">
              {SEMESTERS.map((sem) => (
                <SemesterSection
                  key={sem}
                  branch={branch.name}
                  semester={sem}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function PapersPage() {
  return (
    <Layout>
      {/* Hero */}
      <div className="rounded-xl overflow-hidden mb-6 bg-[#22272E] border border-[#444C56] gh-dot-grid">
        <div className="px-5 py-7 sm:px-8 sm:py-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-4 bg-[#1C2128] text-[#539BF5] border border-[#444C56]">
            <Layers className="w-3.5 h-3.5" />
            Semester Papers
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#CDD9E5] mb-2 leading-tight">
            Semester-wise Paper Library
          </h1>
          <p className="text-[#768390] text-sm sm:text-base max-w-2xl leading-relaxed">
            Browse all study materials organized by branch and semester. Click
            any branch to expand and explore resources semester by semester.
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        {[
          { label: "Branches", value: BRANCHES.length, color: "text-[#539BF5]" },
          { label: "Semesters", value: 8, color: "text-[#B083F0]" },
          { label: "Categories", value: "7+", color: "text-[#F78166]" },
          { label: "Updates", value: "Daily", color: "text-[#3FB950]" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[#22272E] rounded-lg border border-[#444C56] p-4 text-center"
          >
            <p className={`text-xl sm:text-2xl font-mono font-bold ${stat.color}`}>
              {stat.value}
            </p>
            <p className="text-xs sm:text-sm text-[#768390] font-medium mt-0.5">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* Branch Accordion List */}
      <div className="space-y-3">
        {BRANCHES.map((branch) => (
          <BranchPanel key={branch.name} branch={branch} />
        ))}
      </div>

      {/* Upload CTA */}
      <div className="mt-8 bg-[#22272E] rounded-lg p-6 sm:p-8 text-center border border-[#444C56]">
        <div className="w-11 h-11 rounded-md bg-[#2D333B] border border-[#444C56] flex items-center justify-center mx-auto mb-3 text-[#3FB950]">
          <GraduationCap className="w-5 h-5" />
        </div>
        <h3 className="font-semibold text-lg text-[#CDD9E5] mb-1.5">
          Don't see your resources?
        </h3>
        <p className="text-[#768390] text-sm mb-5 max-w-md mx-auto">
          Help your classmates by uploading notes, papers, and assignments for
          your branch and semester.
        </p>
        <Link href="/upload">
          <Button size="lg">Upload a Resource</Button>
        </Link>
      </div>
    </Layout>
  );
}
