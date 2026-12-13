import { Sparkles } from "lucide-react";
import { SectionPage } from "./section-page.jsx";

export default function ImportantTopicsPage() {
  return (
    <SectionPage
      title="Important Topics"
      subtitle="Curated lists of high-weightage topics, must-read concepts, and frequently asked areas shared by toppers and faculty."
      icon={Sparkles}
      categoryId={6}
      accentClass="text-[#3FB950]"
      bgClass=""
    />
  );
}
