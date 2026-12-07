"use client";

import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { PostMeta } from "@/lib/posts";
import { EXPAND_SPRING, QUOTE_LINES } from "@/components/ideas/shared";
import { MediaPreloader } from "@/components/MediaPreloader";
import { ShapeField } from "@/components/ShapeField";

/**
 * Homepage: pencil portrait + quote on tactile paper, with hand-drawn solids
 * floating around the page as the navigation (see ShapeField) — draggable,
 * colliding, each expanding into its section with a shape-native animation.
 */

const FULL_PASSAGE =
  "When you grow up you tend to get told that the world is the way it is and your life is just to live your life inside the world. Try not to bash into the walls too much. Try to have a nice family life, have fun, save a little money. That’s a very limited life. Life can be much broader once you discover one simple fact: Everything around you that you call life was made up by people that were no smarter than you. And you can change it, you can influence it, you can build your own things that other people can use. Once you learn that, you’ll never be the same again."

export function HomeShell({ posts }: { posts: PostMeta[] }) {
  const [showFullQuote, setShowFullQuote] = useState(false);

  return (
    <MotionConfig reducedMotion="user" transition={EXPAND_SPRING}>
      <div className="paper flex min-h-screen flex-col px-6 py-6 sm:px-10">
        <header className="flex items-baseline justify-between">
          <span className="font-display text-lg font-medium tracking-tight">
            aaron shah
          </span>
          <span className="font-mono text-xs text-ink/50">developer</span>
        </header>

        <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-6 py-4 lg:grid-cols-[20fr_19fr] lg:gap-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/portrait-sketch.webp"
            alt="Pencil sketch of Aaron Shah speaking into a podium microphone"
            fetchPriority="high"
            className="mx-auto h-auto w-full max-w-[440px] lg:max-h-[68vh] lg:w-auto lg:max-w-none"
          />

          <section className="max-w-lg">
            <blockquote className="font-quote text-[clamp(1.6rem,2.4vw,2.3rem)] font-medium italic leading-[1.16] tracking-[-0.01em]">
              {QUOTE_LINES.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </blockquote>
            <button
              type="button"
              onClick={() => setShowFullQuote((v) => !v)}
              aria-expanded={showFullQuote}
              className="mt-5 font-mono text-sm text-ink/60 transition-colors hover:text-basil"
            >
              fig. 01 — steve jobs, 1994
            </button>
            <AnimatePresence initial={false}>
              {showFullQuote && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="mt-4 overflow-hidden border-l-2 border-ink/30 pl-4 text-sm leading-relaxed text-ink/70"
                >
                  {FULL_PASSAGE}
                </motion.p>
              )}
            </AnimatePresence>

            {/* Fallback navigation for screens without the shape field. */}
            <nav
              aria-label="Sections"
              className="mt-8 flex flex-wrap gap-x-5 gap-y-2 lg:hidden"
            >
              {[
                "about",
                "education",
                "experience",
                "projects",
                "publications",
                "food-for-thought",
              ].map((slug) => (
                  <a
                    key={slug}
                    href={`/${slug}`}
                    className="font-mono text-sm text-ink/60 underline-offset-4 hover:text-ink hover:underline"
                  >
                    /{slug}
                  </a>
                ),
              )}
            </nav>
          </section>
        </main>

        <footer className="flex justify-end">
          <p className="font-mono text-xs text-ink/50">
            aaron.shah436@gmail.com
            <span className="mx-2 text-ink/30">|</span>
            <a
              href="https://www.linkedin.com/in/aaron--shah/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 transition-colors hover:text-ink"
            >
              LinkedIn
            </a>
          </p>
        </footer>
      </div>

      <ShapeField posts={posts} />
      <MediaPreloader posts={posts} />
    </MotionConfig>
  );
}
