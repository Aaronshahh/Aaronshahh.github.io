"use client";

/**
 * The four section tiles + expanding overlay (Motion shared-element spring,
 * URL synced via pushState). Temporarily removed from the homepage while the
 * sketch + quote hero is being workshopped — re-add <SectionTiles posts={…}/>
 * below the hero when sections return.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { sections, getSection } from "@/lib/sections";
import type { PostMeta } from "@/lib/posts";
import { SectionBody } from "@/components/sections/SectionBody";

const EXPAND_SPRING = { type: "spring", stiffness: 220, damping: 30 } as const;

export function SectionTiles({ posts }: { posts: PostMeta[] }) {
  const [active, setActive] = useState<string | null>(null);
  // Tracks whether `active` came from our own pushState (so × can use history.back()).
  const pushedRef = useRef(false);

  const open = useCallback((slug: string) => {
    setActive(slug);
    pushedRef.current = true;
    window.history.pushState(null, "", `/${slug}`);
  }, []);

  const close = useCallback(() => {
    if (pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
    } else {
      setActive(null);
      window.history.pushState(null, "", "/");
    }
  }, []);

  // Back/forward buttons drive the overlay too.
  useEffect(() => {
    const onPop = () => {
      const seg = window.location.pathname.split("/")[1] || null;
      setActive(seg && getSection(seg) ? seg : null);
      if (!seg) pushedRef.current = false;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Esc closes; lock body scroll while a tile is expanded.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [active, close]);

  const activeSection = active ? getSection(active) : undefined;

  return (
    <MotionConfig reducedMotion="user" transition={EXPAND_SPRING}>
      {/* The place settings. One staggered entrance, then only user-triggered motion. */}
      <motion.nav
        aria-label="Sections"
        className="grid grid-cols-1 gap-4 pb-10 sm:grid-cols-2 lg:grid-cols-4"
        initial="hidden"
        animate="shown"
        variants={{
          shown: { transition: { staggerChildren: 0.04 } },
        }}
      >
        {sections.map((s) => (
          <motion.div
            key={s.slug}
            variants={{
              hidden: { opacity: 0, y: 12 },
              shown: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.35, ease: "easeOut" },
              },
            }}
          >
            <motion.button
              type="button"
              layoutId={`tile-${s.slug}`}
              onClick={() => open(s.slug)}
              style={{ borderRadius: 4 }}
              className={`group flex aspect-[4/3] w-full flex-col justify-between border border-ink/25 p-5 text-left transition-transform duration-150 ease-out hover:-translate-y-1 focus-visible:-translate-y-1 lg:aspect-[4/5] ${s.tint}`}
            >
              <span className="font-mono text-xs text-ink/50">/{s.slug}</span>
              <span className="flex flex-col">
                <motion.span
                  layoutId={`title-${s.slug}`}
                  className="font-display text-2xl font-medium tracking-tight"
                >
                  {s.title}
                </motion.span>
                <span className="mt-1 font-mono text-xs text-ink/55 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                  {s.teaser}
                </span>
              </span>
            </motion.button>
          </motion.div>
        ))}
      </motion.nav>

      {/* The pick-up: the chosen tile becomes the page. */}
      <AnimatePresence>
        {active && activeSection && (
          <motion.div
            key={active}
            layoutId={`tile-${active}`}
            style={{ borderRadius: 0 }}
            className={`fixed inset-0 z-50 overflow-y-auto ${activeSection.tint}`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: { duration: 0.25, delay: 0.2, ease: "easeOut" },
              }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="mx-auto max-w-5xl px-6 py-14 sm:px-10"
            >
              <header className="mb-12 flex items-start justify-between">
                <motion.h1
                  layoutId={`title-${active}`}
                  className="font-display text-4xl font-semibold tracking-tight sm:text-5xl"
                >
                  {activeSection.title}
                </motion.h1>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="rounded-full p-2 text-3xl leading-none text-ink/70 transition-colors hover:text-ink"
                >
                  ×
                </button>
              </header>
              <SectionBody slug={active} posts={posts} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
