import { Idea3 } from "@/components/ideas/Idea3";
import { getPosts } from "@/lib/posts";

export const metadata = { title: "idea 3 — aaron shah" };

export default function Idea3Page() {
  return <Idea3 posts={getPosts()} />;
}
