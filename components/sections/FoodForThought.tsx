import Link from "next/link";
import type { PostMeta } from "@/lib/posts";

export function FoodForThought({ posts }: { posts: PostMeta[] }) {
  if (posts.length === 0) {
    return (
      <p className="max-w-xl text-lg text-ink/60">
        Nothing on the menu yet. The first essay — and the first meal — are
        coming soon.
      </p>
    );
  }
  return (
    <div className="grid max-w-4xl gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p) => (
        <Link
          key={p.slug}
          href={`/food-for-thought/${p.slug}`}
          className="group block transition-transform duration-150 ease-out hover:-translate-y-1 focus-visible:-translate-y-1"
        >
          <div className="aspect-[4/3] overflow-hidden rounded-sm border border-ink/20 bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={p.food}
              alt={p.foodNote || `Meal served with “${p.title}”`}
              className="h-full w-full object-cover"
            />
          </div>
          <h3 className="mt-3 font-display text-xl font-medium tracking-tight">
            {p.title}
          </h3>
          <p className="mt-1 font-mono text-xs text-ink/60">{p.date}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink/80 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            {p.excerpt}
          </p>
        </Link>
      ))}
    </div>
  );
}
