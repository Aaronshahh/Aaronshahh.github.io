import { SectionPage } from "@/components/SectionPage";
import { Experience } from "@/components/sections/Experience";
import { getSection } from "@/lib/sections";

export const metadata = { title: "Experience — Aaron Shah" };

export default function ExperiencePage() {
  return (
    <SectionPage section={getSection("experience")!}>
      <Experience />
    </SectionPage>
  );
}
