import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const POSTS_DIR = path.join(process.cwd(), "content", "food-for-thought");

export type PostMeta = {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  /** Path (under /public) to the photo of the meal eaten while writing. */
  food: string;
  foodNote: string;
};

export function getPosts(): PostMeta[] {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => {
      const slug = f.replace(/\.mdx$/, "");
      const { data } = matter(fs.readFileSync(path.join(POSTS_DIR, f), "utf8"));
      return {
        slug,
        title: data.title ?? slug,
        date: data.date ?? "",
        excerpt: data.excerpt ?? "",
        food: data.food ?? "/food/placeholder.svg",
        foodNote: data.foodNote ?? "",
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPost(slug: string): PostMeta | undefined {
  return getPosts().find((p) => p.slug === slug);
}
