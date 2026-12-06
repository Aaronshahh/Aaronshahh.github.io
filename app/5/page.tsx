import { Idea5 } from "@/components/ideas/Idea5";
import { getPosts } from "@/lib/posts";

export const metadata = { title: "idea 5 — aaron shah" };

export default function Idea5Page() {
  return <Idea5 posts={getPosts()} />;
}
