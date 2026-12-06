import Link from "next/link";
import type { Section } from "@/lib/sections";

/**
 * Server-rendered section page for direct visits (deep links, SEO).
 * Navigation from the homepage uses HomeShell's animated overlay instead;
 * this is the same content without the expansion theatrics.
 */
export function SectionPage({
  section,
  children,
}: {
  section: Section;
  children: React.ReactNode;
}) {
  return (
    <main className={`min-h-screen ${section.tint}`}>
      <div className="mx-auto max-w-5xl px-6 py-14 sm:px-10">
        <header className="mb-12 flex items-start justify-between">
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            {section.title}
          </h1>
          <Link
            href="/"
            aria-label="Back to home"
            className="rounded-full p-2 text-3xl leading-none text-ink/70 transition-colors hover:text-ink"
          >
            ×
          </Link>
        </header>
        {children}
      </div>
    </main>
  );
}
