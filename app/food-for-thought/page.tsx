import { SectionPage } from "@/components/SectionPage";
import { FoodForThought } from "@/components/sections/FoodForThought";
import { getSection } from "@/lib/sections";
import { getPosts } from "@/lib/posts";

export const metadata = { title: "Food for Thought — Aaron Shah" };

export default function FoodForThoughtPage() {
  return (
    <SectionPage section={getSection("food-for-thought")!}>
      <FoodForThought posts={getPosts()} />
    </SectionPage>
  );
}
