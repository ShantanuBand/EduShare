import { Layout } from "@/components/layout";
import { Link } from "wouter";
import { Button } from "@/components/ui-elements";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <Layout>
      <div className="flex flex-col items-center justify-center py-28 text-center">
        <div className="w-16 h-16 bg-[#22272E] border border-[#444C56] text-[#539BF5] rounded-full flex items-center justify-center mb-5">
          <Compass className="w-8 h-8" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#CDD9E5] mb-3">
          404 - Page Not Found
        </h1>
        <p className="text-[#768390] max-w-md mx-auto mb-7 text-sm sm:text-base">
          The page or resource you are looking for doesn't exist or has been
          moved.
        </p>
        <Link href="/">
          <Button size="lg">Return Home</Button>
        </Link>
      </div>
    </Layout>
  );
}
