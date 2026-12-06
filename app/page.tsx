import { HomeShell } from "@/components/HomeShell";
import { getPosts } from "@/lib/posts";

export default function Home() {
  return <HomeShell posts={getPosts()} />;
}
