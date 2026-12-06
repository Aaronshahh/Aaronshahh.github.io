import { SectionPage } from "@/components/SectionPage";
import { Projects } from "@/components/sections/Projects";
import { getSection } from "@/lib/sections";

export const metadata = { title: "Projects — Aaron Shah" };

export default function ProjectsPage() {
  return (
    <SectionPage section={getSection("projects")!}>
      <Projects />
    </SectionPage>
  );
}
