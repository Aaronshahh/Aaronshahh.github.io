import { SectionPage } from "@/components/SectionPage";
import { Publications } from "@/components/sections/Publications";
import { getSection } from "@/lib/sections";

export const metadata = { title: "Publications — Aaron Shah" };

export default function PublicationsPage() {
  return (
    <SectionPage section={getSection("publications")!}>
      <Publications />
    </SectionPage>
  );
}
