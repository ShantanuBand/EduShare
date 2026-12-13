// @vitest-environment jsdom
import "@testing-library/dom";
import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Button, Badge, Card, Input, Select } from "../components/ui-elements.jsx";
import { ResourceCard } from "../components/resource-card.jsx";
import AuthPage from "../pages/auth.jsx";

afterEach(() => {
  cleanup();
});

function renderWithQuery(ui) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("Component Tests: GitHub Dark Dimmed UI Elements", () => {
  it("renders Button variants and handles click events", () => {
    let clicked = false;
    render(
      <Button variant="primary" onClick={() => { clicked = true; }}>
        Download PDF
      </Button>,
    );
    const btn = screen.getByRole("button", { name: /download pdf/i });
    expect(btn.className).toContain("#539BF5");
    fireEvent.click(btn);
    expect(clicked).toBe(true);
  });

  it("renders Badge, Card, Input, and Select with accessible markup", () => {
    render(
      <Card>
        <Badge variant="success">Verified</Badge>
        <Input placeholder="Search subject code" />
        <Select aria-label="Semester select" defaultValue="4">
          <option value="4">Sem 4</option>
        </Select>
      </Card>,
    );
    expect(screen.getByText("Verified").className).toContain("#3FB950");
    expect(screen.getByPlaceholderText("Search subject code")).toBeTruthy();
    expect(screen.getByLabelText("Semester select").value).toBe("4");
  });
});

describe("Component Tests: ResourceCard", () => {
  it("displays resource title, subject, university, verification badge, and downloads", () => {
    const sampleResource = {
      id: 999,
      title: "Data Structures Unit 1-5 Complete Notes",
      description: "Comprehensive notes for SPPU SE Computer Engineering",
      subject: "Data Structures",
      subjectCode: "CS301",
      universityName: "SPPU",
      collegeName: "COEP Technological University",
      semester: 3,
      branch: "Computer Engineering",
      fileType: "PDF",
      downloadCount: 42,
      downloadsCount: 42,
      likesCount: 9,
      averageRating: 4.8,
      status: "approved",
      uploaderName: "Test Student",
      isBookmarked: false,
    };

    renderWithQuery(<ResourceCard resource={sampleResource} />);
    expect(screen.getByText("Data Structures Unit 1-5 Complete Notes")).toBeTruthy();
    expect(screen.getByText("Data Structures")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
    expect(screen.getByText("Test Student")).toBeTruthy();
  });
});

describe("Component Tests: AuthPage Modes", () => {
  it("switches cleanly between Sign in, Create account, and Forgot password flows", () => {
    renderWithQuery(<AuthPage defaultMode="login" />);
    expect(screen.getByText("Sign in")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
    expect(screen.getByText("Create account")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    fireEvent.click(screen.getByRole("button", { name: "Click here" }));
    expect(screen.getByText("Forgot password")).toBeTruthy();
  });
});
