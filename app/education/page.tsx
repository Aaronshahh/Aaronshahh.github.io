import { SectionPage } from "@/components/SectionPage";
import { Education } from "@/components/sections/Education";
import { getSection } from "@/lib/sections";

export const metadata = { title: "Education — Aaron Shah" };

export default function EducationPage() {
  return (
    <SectionPage section={getSection("education")!}>
      <Education />
    </SectionPage>
  );
}
