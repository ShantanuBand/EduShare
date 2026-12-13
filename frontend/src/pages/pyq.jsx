import { FileQuestion } from "lucide-react";
import { SectionPage } from "./section-page.jsx";

export default function PYQPage() {
  return (
    <SectionPage
      title="Previous Year Questions"
      subtitle="Access previous year exam question papers for all branches and semesters. Perfect for exam preparation and understanding question patterns."
      icon={FileQuestion}
      categoryId={2}
      accentClass="text-[#B083F0]"
      bgClass=""
    />
  );
}
