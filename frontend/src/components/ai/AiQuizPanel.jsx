import { useState } from "react";
import { Button, Input, Select } from "../ui-elements";
import { GraduationCap, CheckCircle2, XCircle, Loader2, AlertTriangle, RotateCcw } from "lucide-react";

export function AiQuizPanel({ selectedResources = [], uploadedDocs = [], lightMode = false }) {
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  const generateQuiz = async (e) => {
    e?.preventDefault();
    const effectiveTopic =
      topic.trim() ||
      selectedResources[0]?.title ||
      uploadedDocs[0]?.fileName ||
      "";
    if (!effectiveTopic) {
      setError("Enter a topic or attach a study document first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setAnswers({});

    try {
      const res = await fetch("/api/ai/quiz/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          topic: effectiveTopic,
          difficulty,
          count: Number(count),
          resourceIds: selectedResources.map((r) => r.id).filter(Boolean),
          documentIds: uploadedDocs.map((d) => d.documentId).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate quiz");
      setQuiz(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submitQuiz = async () => {
    if (!quiz) return;
    setSubmitting(true);
    setError("");
    try {
      const answerList = quiz.questions.map((_, idx) =>
        answers[idx] !== undefined ? Number(answers[idx]) : -1,
      );
      const res = await fetch("/api/ai/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ attemptId: quiz.attemptId, answers: answerList }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to grade quiz");
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetQuiz = () => {
    setQuiz(null);
    setResult(null);
    setAnswers({});
    setError("");
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className={`text-base font-semibold flex items-center gap-2 ${lightMode ? "text-slate-900" : "text-[#CDD9E5]"}`}>
            <GraduationCap className="w-5 h-5 text-[#B083F0]" />
            Interactive Exam Prep Quiz
          </h3>
          <p className={`text-xs mt-0.5 ${lightMode ? "text-slate-600" : "text-[#768390]"}`}>
            Generate topic-wise or document-grounded MCQs, submit answers, and get detailed feedback.
          </p>
        </div>
        {quiz && (
          <Button variant="outline" size="sm" onClick={resetQuiz}>
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            New Quiz
          </Button>
        )}
      </div>

      {!quiz ? (
        <form onSubmit={generateQuiz} className="space-y-3 max-w-xl">
          <div>
            <label className="block text-xs font-medium mb-1">Topic or Subject</label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                selectedResources[0]?.title
                  ? `Using attached: ${selectedResources[0].title} (or type subtopic)`
                  : "e.g., DBMS Normalization, Operating Systems Deadlocks, Trees & Graphs"
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Difficulty</label>
              <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="easy">Easy (Foundations)</option>
                <option value="medium">Medium (University Exam)</option>
                <option value="hard">Hard (Conceptual / GATE)</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Questions</label>
              <Select value={count} onChange={(e) => setCount(e.target.value)}>
                <option value="3">3 Questions</option>
                <option value="5">5 Questions</option>
                <option value="8">8 Questions</option>
              </Select>
            </div>
          </div>

          {error && <p className="text-xs text-[#F47067]">{error}</p>}

          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating Quiz...
              </>
            ) : (
              "Start Practice Quiz"
            )}
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#444C56]">
            <div>
              <h4 className={`font-semibold text-sm ${lightMode ? "text-slate-900" : "text-[#CDD9E5]"}`}>
                {quiz.title}
              </h4>
              <p className="text-[11px] text-[#E3B341] flex items-center gap-1 mt-0.5">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                {quiz.disclaimer}
              </p>
            </div>
          </div>

          {result && (
            <div
              className={`rounded-lg border p-4 ${
                result.percentage >= 70
                  ? "border-[#3FB950]/40 bg-[#3FB950]/10"
                  : "border-[#539BF5]/40 bg-[#539BF5]/10"
              }`}
            >
              <p className="text-sm font-bold text-[#CDD9E5]">
                Score: {result.score} / {result.total} ({result.percentage}%)
              </p>
              <p className="text-xs mt-1 text-[#ADBAC7]">{result.suggestion}</p>
            </div>
          )}

          <div className="space-y-3">
            {quiz.questions.map((q, qIdx) => {
              const graded = result?.breakdown?.[qIdx];
              return (
                <div
                  key={q.id || qIdx}
                  className={`rounded-lg border p-4 space-y-2.5 ${
                    lightMode ? "bg-white border-slate-200" : "bg-[#22272E] border-[#444C56]"
                  }`}
                >
                  <p className={`text-sm font-medium ${lightMode ? "text-slate-900" : "text-[#CDD9E5]"}`}>
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="space-y-1.5">
                    {q.options?.map((opt, optIdx) => {
                      const isSelected = answers[qIdx] === optIdx;
                      const isCorrectOpt = graded && graded.correctIndex === optIdx;
                      const isWrongPicked = graded && isSelected && !graded.isCorrect;

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={!!result}
                          onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          className={`w-full text-left px-3 py-2 rounded-md border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isCorrectOpt
                              ? "border-[#3FB950] bg-[#3FB950]/15 text-[#3FB950]"
                              : isWrongPicked
                                ? "border-[#E5534B] bg-[#E5534B]/15 text-[#F47067]"
                                : isSelected
                                  ? "border-[#539BF5] bg-[#539BF5]/15 text-[#539BF5]"
                                  : lightMode
                                    ? "border-slate-200 hover:bg-slate-50 text-slate-700"
                                    : "border-[#444C56] hover:bg-[#2D333B] text-[#ADBAC7]"
                          }`}
                        >
                          <span>
                            <strong className="mr-1.5">{String.fromCharCode(65 + optIdx)}.</strong>
                            {opt}
                          </span>
                          {isCorrectOpt && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                          {isWrongPicked && <XCircle className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {graded?.explanation && (
                    <p className={`text-xs pt-1.5 border-t border-white/10 ${lightMode ? "text-slate-600" : "text-[#768390]"}`}>
                      <strong className="text-[#539BF5]">Explanation:</strong> {graded.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {error && <p className="text-xs text-[#F47067]">{error}</p>}

          {!result && (
            <Button onClick={submitQuiz} disabled={submitting} variant="primary">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Grading...
                </>
              ) : (
                "Submit Answers"
              )}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
