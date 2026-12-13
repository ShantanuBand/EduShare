import { ClipboardList } from "lucide-react";
import { SectionPage } from "./section-page.jsx";

export default function AssignmentsPage() {
  return (
    <SectionPage
      title="Assignments"
      subtitle="Browse assignment solutions, question papers and submissions shared by students across all branches and semesters."
      icon={ClipboardList}
      categoryId={3}
      accentClass="text-[#F78166]"
      bgClass=""
    />
  );
}
