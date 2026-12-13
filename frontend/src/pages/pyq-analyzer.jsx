import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Layout } from "@/components/layout";
import { Card, Badge, Button, Input, Select } from "@/components/ui-elements";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart3,
  FileQuestion,
  Repeat,
  Layers,
  GitCompare,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function PyqAnalyzerPage() {
  const { isAdmin, isContributor } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("papers");
  const [analysis, setAnalysis] = useState({
    papers: [],
    questions: [],
    repeatedQuestions: [],
    marksDistribution: [],
    marksBuckets: [],
  });
  const [loading, setLoading] = useState(true);
  const [extractingId, setExtractingId] = useState(null);

  const [filters, setFilters] = useState({
    university: "",
    branch: "",
    semester: "",
    subject: "",
    examYear: "",
  });

  const [compareYearA, setCompareYearA] = useState("");
  const [compareYearB, setCompareYearB] = useState("");

  const loadAnalysis = () => {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    fetch(`/api/pyq/analysis?${params.toString()}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setAnalysis(d);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAnalysis();
  }, [filters.university, filters.branch, filters.semester, filters.examYear]);

  const handleExtract = async (paperId) => {
    setExtractingId(paperId);
    try {
      const res = await fetch(`/api/pyq/extract/${paperId}`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Extraction failed");
      toast({
        title: "Extraction Complete",
        description: `Extracted ${data.extractedCount} questions from paper #${paperId}.`,
      });
      loadAnalysis();
    } catch (err) {
      toast({ title: "Extraction notice", description: err.message, variant: "destructive" });
    } finally {
      setExtractingId(null);
    }
  };

  // Group papers year-wise
  const papersByYear = {};
  for (const p of analysis.papers) {
    const yr = p.examYear || p.academicYear || "Other";
    if (!papersByYear[yr]) papersByYear[yr] = [];
    papersByYear[yr].push(p);
  }
  const availableYears = Object.keys(papersByYear).sort((a, b) => Number(b) - Number(a));

  // Group questions unit-wise
  const questionsByUnit = {};
  for (const q of analysis.questions) {
    const unit = q.unitName || `Unit ${q.unitNumber || 1}`;
    if (!questionsByUnit[unit]) questionsByUnit[unit] = [];
    questionsByUnit[unit].push(q);
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="rounded-xl border border-[#444C56] bg-[#22272E] p-6 sm:p-8 gh-dot-grid">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-3 bg-[#1C2128] text-[#B083F0] border border-[#444C56]">
            <BarChart3 className="w-3.5 h-3.5" />
            PYQ Intelligence Module
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#CDD9E5] mb-2">
            Previous Year Question Analysis
          </h1>
          <p className="text-sm text-[#768390] max-w-2xl">
            Explore Maharashtra university question papers year-wise and unit-wise, inspect real repeated question frequency backed by source papers, and view marks distribution.
          </p>
        </div>

        {/* Filters */}
        <Card className="p-4 border border-[#444C56] bg-[#22272E]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Input
              placeholder="Subject or code..."
              value={filters.subject}
              onChange={(e) => setFilters((p) => ({ ...p, subject: e.target.value }))}
            />
            <Input
              placeholder="University..."
              value={filters.university}
              onChange={(e) => setFilters((p) => ({ ...p, university: e.target.value }))}
            />
            <Select
              value={filters.branch}
              onChange={(e) => setFilters((p) => ({ ...p, branch: e.target.value }))}
            >
              <option value="">All Branches</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Information Technology">Information Technology</option>
              <option value="Electronics">Electronics</option>
              <option value="Mechanical">Mechanical</option>
              <option value="Civil">Civil</option>
              <option value="Electrical">Electrical</option>
            </Select>
            <Select
              value={filters.semester}
              onChange={(e) => setFilters((p) => ({ ...p, semester: e.target.value }))}
            >
              <option value="">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Sem {s}
                </option>
              ))}
            </Select>
            <Button onClick={loadAnalysis}>Apply Filter</Button>
          </div>
        </Card>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "papers", label: `Year-wise Papers (${analysis.papers.length})`, icon: FileQuestion },
            { id: "units", label: `Unit-wise Questions (${analysis.questions.length})`, icon: Layers },
            { id: "repeated", label: `Repeated Questions (${analysis.repeatedQuestions.length})`, icon: Repeat },
            { id: "marks", label: "Marks Distribution", icon: BarChart3 },
            { id: "compare", label: "Compare Years", icon: GitCompare },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <Button
                key={tab.id}
                variant={activeTab === tab.id ? "primary" : "outline"}
                size="sm"
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon className="w-3.5 h-3.5 mr-1.5" />
                {tab.label}
              </Button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin w-7 h-7 border-2 border-[#539BF5] border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            {/* Year-wise Papers */}
            {activeTab === "papers" && (
              <div className="space-y-4">
                {availableYears.length === 0 ? (
                  <Card className="p-10 text-center border border-dashed border-[#444C56] bg-[#22272E]">
                    <p className="text-sm text-[#768390]">No PYQ or exam papers matched your filters.</p>
                  </Card>
                ) : (
                  availableYears.map((yr) => (
                    <Card key={yr} className="p-5 border border-[#444C56] bg-[#22272E]">
                      <h3 className="text-base font-semibold text-[#CDD9E5] mb-3 flex items-center gap-2">
                        <Badge variant="default" className="font-mono">
                          {yr}
                        </Badge>
                        <span>{papersByYear[yr].length} Paper(s)</span>
                      </h3>
                      <div className="divide-y divide-[#373E47]">
                        {papersByYear[yr].map((p) => (
                          <div
                            key={p.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <Link href={`/resource/${p.id}`}>
                                <span className="font-medium text-sm text-[#539BF5] hover:underline cursor-pointer">
                                  {p.title}
                                </span>
                              </Link>
                              <p className="text-xs text-[#768390] mt-0.5">
                                {p.subject || "General"} {p.subjectCode ? `(${p.subjectCode})` : ""}{" "}
                                {p.universityName ? `• ${p.universityName}` : ""}{" "}
                                {p.semester ? `• Sem ${p.semester}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {(isAdmin || isContributor) && p.fileUrl?.includes("/api/files/") && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  isLoading={extractingId === p.id}
                                  onClick={() => handleExtract(p.id)}
                                >
                                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-[#B083F0]" />
                                  Extract Questions
                                </Button>
                              )}
                              <Link href={`/resource/${p.id}`}>
                                <Button size="sm" variant="secondary">
                                  Open <ExternalLink className="w-3 h-3 ml-1.5" />
                                </Button>
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))
                )}
              </div>
            )}

            {/* Unit-wise Questions */}
            {activeTab === "units" && (
              <div className="space-y-4">
                {Object.keys(questionsByUnit).length === 0 ? (
                  <Card className="p-10 text-center border border-dashed border-[#444C56] bg-[#22272E]">
                    <p className="text-sm text-[#768390]">
                      No extracted questions yet. Open any uploaded PYQ paper or click &ldquo;Extract Questions&rdquo; in the Year-wise tab to analyze selectable PDF text.
                    </p>
                  </Card>
                ) : (
                  Object.entries(questionsByUnit).map(([unit, qs]) => (
                    <Card key={unit} className="p-5 border border-[#444C56] bg-[#22272E]">
                      <h3 className="text-base font-semibold text-[#CDD9E5] mb-3">{unit}</h3>
                      <div className="space-y-2.5">
                        {qs.map((q) => (
                          <div key={q.id} className="p-3.5 rounded-md bg-[#1C2128] border border-[#444C56]">
                            <p className="text-sm text-[#CDD9E5] leading-relaxed">{q.questionText}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-[#768390]">
                              {q.marks && <Badge variant="secondary">{q.marks} Marks</Badge>}
                              {q.examYear && <Badge variant="outline">{q.examYear}</Badge>}
                              {q.isVerified ? (
                                <Badge variant="success">
                                  <CheckCircle2 className="w-3 h-3 mr-1" /> Verified
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="border-[#E3B341]/40 text-[#E3B341]">
                                  <AlertCircle className="w-3 h-3 mr-1" />{" "}
                                  {q.isAiGenerated ? "AI-Extracted (Unverified)" : "Unverified"}
                                </Badge>
                              )}
                              <Link href={`/resource/${q.resourceId}`} className="text-[#539BF5] hover:underline ml-auto">
                                Source: {q.paperTitle}
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))
                )}
              </div>
            )}

            {/* Repeated Questions */}
            {activeTab === "repeated" && (
              <div className="space-y-3">
                {analysis.repeatedQuestions.length === 0 ? (
                  <Card className="p-10 text-center border border-dashed border-[#444C56] bg-[#22272E]">
                    <p className="text-sm text-[#768390]">
                      No extracted question frequency data available yet. Extract questions from uploaded PDF papers to view real repetition counts.
                    </p>
                  </Card>
                ) : (
                  analysis.repeatedQuestions.map((rq) => (
                    <Card key={rq.normalizedHash} className="p-4 border border-[#444C56] bg-[#22272E]">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-[#CDD9E5] leading-relaxed">
                            {rq.questionText}
                          </p>
                          <div className="flex flex-wrap gap-2 text-xs">
                            <Badge variant="default" className="font-mono">
                              Asked {rq.frequency}x
                            </Badge>
                            {rq.marks && <Badge variant="secondary">{rq.marks} Marks</Badge>}
                            {rq.years.map((y) => (
                              <Badge key={y} variant="outline">
                                {y}
                              </Badge>
                            ))}
                            {!rq.isVerified && (
                              <Badge variant="outline" className="border-[#E3B341]/40 text-[#E3B341]">
                                Unverified extraction
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-[#768390] flex flex-wrap gap-3">
                            <span>Sources:</span>
                            {rq.sources.map((s) => (
                              <Link
                                key={s.resourceId}
                                href={`/resource/${s.resourceId}`}
                                className="text-[#539BF5] hover:underline"
                              >
                                {s.title}
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            )}

            {/* Marks Distribution */}
            {activeTab === "marks" && (
              <Card className="p-6 border border-[#444C56] bg-[#22272E]">
                <h3 className="text-base font-semibold text-[#CDD9E5] mb-4">
                  Marks Distribution Across Extracted Units
                </h3>
                {analysis.marksDistribution.length === 0 ? (
                  <p className="text-sm text-[#768390] text-center py-10">
                    No marks metadata extracted yet. Extract questions containing marks (e.g., [5 Marks]) from PDF papers to view distribution.
                  </p>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analysis.marksDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#373E47" />
                        <XAxis dataKey="unit" stroke="#768390" fontSize={12} />
                        <YAxis stroke="#768390" fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#22272E",
                            borderColor: "#444C56",
                            color: "#CDD9E5",
                          }}
                        />
                        <Bar dataKey="totalMarks" fill="#539BF5" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            )}

            {/* Compare Years */}
            {activeTab === "compare" && (
              <Card className="p-5 border border-[#444C56] bg-[#22272E] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select value={compareYearA} onChange={(e) => setCompareYearA(e.target.value)}>
                    <option value="">Select Year A</option>
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Select>
                  <Select value={compareYearB} onChange={(e) => setCompareYearB(e.target.value)}>
                    <option value="">Select Year B</option>
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[compareYearA, compareYearB].map((yr, i) => (
                    <div key={i} className="p-4 rounded-lg bg-[#1C2128] border border-[#444C56] space-y-2">
                      <h4 className="font-semibold text-sm text-[#CDD9E5]">
                        {yr ? `Exam Year ${yr}` : `Select Year ${i === 0 ? "A" : "B"}`}
                      </h4>
                      {yr &&
                        analysis.questions
                          .filter((q) => String(q.examYear || "") === String(yr))
                          .map((q) => (
                            <div key={q.id} className="text-xs text-[#ADBAC7] py-1.5 border-b border-[#373E47] last:border-0">
                              {q.questionText}
                            </div>
                          ))}
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
