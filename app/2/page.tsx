import { Idea2 } from "@/components/ideas/Idea2";
import { getPosts } from "@/lib/posts";

export const metadata = { title: "idea 2 — aaron shah" };

export default function Idea2Page() {
  return <Idea2 posts={getPosts()} />;
}
