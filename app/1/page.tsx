import { Idea1 } from "@/components/ideas/Idea1";
import { getPosts } from "@/lib/posts";

export const metadata = { title: "idea 1 — aaron shah" };

export default function Idea1Page() {
  return <Idea1 posts={getPosts()} />;
}
