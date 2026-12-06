import Link from "next/link";
import { notFound } from "next/navigation";
import { Media } from "@/components/Media";
import { Reveal } from "@/components/Reveal";
import { getPost, getPosts } from "@/lib/posts";

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/food-for-thought/[slug]">) {
  const { slug } = await params;
  const post = getPost(slug);
  return { title: post ? `${post.title} — Aaron Shah` : "Not found" };
}

export default async function EssayPage({
  params,
}: PageProps<"/food-for-thought/[slug]">) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const { default: Essay } = await import(
    `@/content/food-for-thought/${slug}.mdx`
  );

  return (
    <main className="min-h-screen bg-berry tx-dots">
      <div className="mx-auto max-w-3xl px-6 py-14 sm:px-10">
        <header className="mb-10 flex items-start justify-between">
          <Link
            href="/food-for-thought"
            className="text-ink/60 transition-colors hover:text-ink"
          >
            ← Food for Thought
          </Link>
          <Link
            href="/"
            aria-label="Back to home"
            className="rounded-full p-2 text-3xl leading-none text-ink/70 transition-colors hover:text-ink"
          >
            ×
          </Link>
        </header>

        <Reveal delay={0.05}>
          <figure>
            <div className="aspect-[4/3] overflow-hidden rounded-sm border border-ink/20 bg-paper sm:aspect-[16/9]">
              <Media
                src={post.food}
                alt={post.foodNote || `Meal served with “${post.title}”`}
                className="h-full w-full object-cover"
              />
            </div>
            {post.foodNote && (
              <figcaption className="mt-3 font-mono text-xs text-ink/60">
                what I ate while writing this: {post.foodNote}
              </figcaption>
            )}
          </figure>
        </Reveal>

        <Reveal delay={0.2}>
          <h1 className="mt-10 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            {post.title}
          </h1>
          <p className="mt-2 font-mono text-xs text-ink/60">{post.date}</p>
        </Reveal>

        <Reveal sketch delay={0.35}>
          <article className="essay mt-10">
            <Essay />
          </article>
        </Reveal>
      </div>
    </main>
  );
}
