import { Idea4 } from "@/components/ideas/Idea4";
import { getPosts } from "@/lib/posts";

export const metadata = { title: "idea 4 — aaron shah" };

export default function Idea4Page() {
  return <Idea4 posts={getPosts()} />;
}
