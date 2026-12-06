import type { PostMeta } from "@/lib/posts";
import { About } from "./About";
import { Education } from "./Education";
import { Experience } from "./Experience";
import { FoodForThought } from "./FoodForThought";
import { Projects } from "./Projects";
import { Publications } from "./Publications";

export function SectionBody({
  slug,
  posts,
}: {
  slug: string;
  posts: PostMeta[];
}) {
  switch (slug) {
    case "about":
      return <About />;
    case "education":
      return <Education />;
    case "experience":
      return <Experience />;
    case "projects":
      return <Projects />;
    case "publications":
      return <Publications />;
    case "food-for-thought":
      return <FoodForThought posts={posts} />;
    default:
      return null;
  }
}
