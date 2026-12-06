import { SectionPage } from "@/components/SectionPage";
import { About } from "@/components/sections/About";
import { getSection } from "@/lib/sections";

export const metadata = { title: "About — Aaron Shah" };

export default function AboutPage() {
  return (
    <SectionPage section={getSection("about")!}>
      <About />
    </SectionPage>
  );
}
