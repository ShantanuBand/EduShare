// @vitest-environment jsdom
import "@testing-library/dom";
import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AiMessageContent } from "../components/ai/AiMessageContent.jsx";
import { AiQuizPanel } from "../components/ai/AiQuizPanel.jsx";

afterEach(() => {
  cleanup();
});

function renderWithQuery(ui) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("Component Tests: AI Assistant UI", () => {
  it("renders markdown, resource cards, citations, and verified navigation links safely", () => {
    const msg = {
      id: 10,
      role: "assistant",
      content: "Here are **DBMS Semester 4 Notes**:\n```sql\nSELECT * FROM Students;\n```",
      metadata: {
        resources: [
          {
            id: 42,
            title: "DBMS Complete Unit 1-5 Notes",
            subject: "Database Management Systems",
            semester: 4,
            categoryName: "Notes",
            description: "ER diagrams, normalization, and transactions.",
            averageRating: 4.9,
            downloadCount: 25,
            viewUrl: "/resource/42",
            downloadUrl: "/api/files/99?download=1",
            createdAt: "2026-10-01T10:00:00.000Z",
          },
        ],
        citations: [{ title: "DBMS Complete Unit 1-5 Notes", pageNumber: 3, viewUrl: "/resource/42" }],
        navLinks: [{ label: "Upload Resource", path: "/upload" }],
        suggestions: ["Generate 5 practice MCQs on this subject"],
      },
    };

    let followUpPicked = "";
    renderWithQuery(
      <AiMessageContent
        message={msg}
        isLastAssistant={true}
        onFollowUpClick={(s) => {
          followUpPicked = s;
        }}
      />,
    );

    expect(screen.getByText("DBMS Complete Unit 1-5 Notes")).toBeTruthy();
    expect(screen.getByText("Sem 4")).toBeTruthy();
    expect(screen.getByText("4.9")).toBeTruthy();
    expect(screen.getByText(/DBMS Complete Unit 1-5 Notes • p\.3/i)).toBeTruthy();
    expect(screen.getByText("Upload Resource")).toBeTruthy();
    expect(screen.getByText("View")).toBeTruthy();
    expect(screen.getByText("Download")).toBeTruthy();

    fireEvent.click(screen.getByText("Generate 5 practice MCQs on this subject"));
    expect(followUpPicked).toBe("Generate 5 practice MCQs on this subject");
  });

  it("renders resource request confirmation card without auto-submitting", () => {
    const msg = {
      id: 11,
      role: "assistant",
      content: "That resource is currently unavailable on EduShare.",
      metadata: {
        requestDraft: {
          title: "SPPU Sem 5 TOC Notes",
          description: "Looking for Theory of Computation unit 1-4 notes",
          subject: "Theory of Computation",
          semester: 5,
        },
      },
    };

    renderWithQuery(<AiMessageContent message={msg} />);
    expect(screen.getByText("Confirm Resource Request")).toBeTruthy();
    expect(screen.getByDisplayValue("SPPU Sem 5 TOC Notes")).toBeTruthy();
    expect(screen.getByRole("button", { name: /confirm & submit/i })).toBeTruthy();
  });

  it("renders Interactive Exam Prep Quiz setup form", () => {
    renderWithQuery(<AiQuizPanel />);
    expect(screen.getByText("Interactive Exam Prep Quiz")).toBeTruthy();
    expect(screen.getByRole("button", { name: /start practice quiz/i })).toBeTruthy();
  });
});
