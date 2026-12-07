"use client";

/**
 * Shared scaffolding for the homepage ideation pages (/1 … /5). Each idea
 * floats the four section objects around the sketch + quote hero, and every
 * one expands on click to fill the screen (karinasirqueira.com-style):
 *
 * - Box objects use a Motion `layoutId` FLIP — the box *is* the page in
 *   miniature, so it grows into the page (BoxOverlay).
 * - Text/marker objects have no surface to grow, so the paper floods from
 *   the clicked point — a circular clip-path wash (FloodOverlay).
 *
 * URL syncs via pushState so Esc, ×, and browser-back all collapse cleanly.
 */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import { sections as allSections, getSection } from "@/lib/sections";
import type { PostMeta } from "@/lib/posts";
import { SectionBody } from "@/components/sections/SectionBody";

/** The idea pages (/1 … /5) were built around the original four sections;
 *  their hand-placed layouts don't know about the newer ones. */
export const sections = allSections.slice(0, 4);

export const QUOTE_LINES = [
  "Everything around you that you",
  "call life was made up by people",
  "that were no smarter than you.",
  "And you can change it.",
];

export const EXPAND_SPRING = {
  type: "spring",
  stiffness: 220,
  damping: 30,
} as const;

export type Origin = { x: number; y: number }; // viewport %

/** Expansion state: open/close with URL sync, Esc, and body scroll lock. */
export function useExpandable() {
  const [active, setActive] = useState<string | null>(null);
  const [origin, setOrigin] = useState<Origin>({ x: 50, y: 50 });
  const pushedRef = useRef(false);

  const open = useCallback((slug: string, from?: Origin) => {
    if (from) setOrigin(from);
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

  useEffect(() => {
    const onPop = () => {
      const seg = window.location.pathname.split("/")[1] || null;
      setActive(seg && getSection(seg) ? seg : null);
      if (!seg) pushedRef.current = false;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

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

  return { active, origin, open, close };
}

/** Stop-motion ease: value arrives in discrete pencil-pass steps. */
export const sketchSteps = (n: number) => (t: number) =>
  Math.floor(t * n) / n;

/** Header, close affordance, and section content inside an open overlay.
 *  `delay` postpones the whole entrance (e.g. until a flight animation has
 *  dissolved into the section color). */
export function OverlayFrame({
  slug,
  posts,
  close,
  titleLayoutId,
  delay = 0,
}: {
  slug: string;
  posts: PostMeta[];
  close: () => void;
  titleLayoutId?: string;
  delay?: number;
}) {
  const section = getSection(slug)!;
  return (
    <div className="mx-auto max-w-5xl px-6 py-14 sm:px-10">
      <header className="mb-12 flex items-start justify-between">
        {titleLayoutId ? (
          <motion.h1
            layoutId={titleLayoutId}
            className="font-display text-4xl font-semibold tracking-tight sm:text-5xl"
          >
            {section.title}
          </motion.h1>
        ) : (
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: {
                delay: delay + 0.15,
                duration: 0.25,
                ease: "easeOut",
              },
            }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="font-display text-4xl font-semibold tracking-tight sm:text-5xl"
          >
            {section.title}
          </motion.h1>
        )}
        <motion.button
          type="button"
          onClick={close}
          aria-label="Close"
          initial={{ opacity: 0 }}
          animate={{
            opacity: 1,
            transition: { delay: delay + 0.25, duration: 0.2 },
          }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          className="rounded-full p-2 text-3xl leading-none text-ink/70 transition-colors hover:text-ink"
        >
          ×
        </motion.button>
      </header>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{
          opacity: 1,
          // scribbles in: opacity lands in discrete pencil passes
          transition: { delay: delay + 0.2, duration: 0.4, ease: sketchSteps(5) },
        }}
        exit={{ opacity: 0, transition: { duration: 0.1 } }}
      >
        <SectionBody slug={slug} posts={posts} />
      </motion.div>
    </div>
  );
}

/** Box expansion: the object with layoutId `${prefix}-${slug}` becomes the page. */
export function BoxOverlay({
  active,
  close,
  posts,
  prefix,
  titlePrefix,
}: {
  active: string | null;
  close: () => void;
  posts: PostMeta[];
  prefix: string;
  titlePrefix?: string;
}) {
  const section = active ? getSection(active) : undefined;
  return (
    <AnimatePresence>
      {active && section && (
        <motion.div
          key={active}
          layoutId={`${prefix}-${active}`}
          style={{ borderRadius: 0 }}
          className={`fixed inset-0 z-50 overflow-y-auto ${section.tint}`}
        >
          <OverlayFrame
            slug={active}
            posts={posts}
            close={close}
            titleLayoutId={titlePrefix ? `${titlePrefix}-${active}` : undefined}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Flood expansion: the page washes in from the clicked point. */
export function FloodOverlay({
  active,
  origin,
  close,
  posts,
}: {
  active: string | null;
  origin: Origin;
  close: () => void;
  posts: PostMeta[];
}) {
  const reduce = useReducedMotion();
  const section = active ? getSection(active) : undefined;
  const at = `at ${origin.x}% ${origin.y}%`;
  return (
    <AnimatePresence>
      {active && section && (
        <motion.div
          key={active}
          className={`fixed inset-0 z-50 overflow-y-auto ${section.tint}`}
          initial={
            reduce ? { opacity: 0 } : { clipPath: `circle(0% ${at})` }
          }
          animate={
            reduce
              ? { opacity: 1, transition: { duration: 0.15 } }
              : {
                  clipPath: `circle(141% ${at})`,
                  transition: { duration: 0.6, ease: [0.3, 0.8, 0.3, 1] },
                }
          }
          exit={
            reduce
              ? { opacity: 0, transition: { duration: 0.12 } }
              : {
                  clipPath: `circle(0% ${at})`,
                  transition: { duration: 0.4, ease: [0.55, 0, 0.7, 0.4] },
                }
          }
        >
          <OverlayFrame slug={active} posts={posts} close={close} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Gentle perpetual drift; parameters vary deterministically by index. */
export function Drift({
  children,
  index = 0,
  className,
}: {
  children: React.ReactNode;
  index?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  const dur = 7 + (index % 4) * 1.9;
  const dy = 7 + (index % 3) * 3;
  const dx = (index % 2 ? -1 : 1) * (3 + (index % 3) * 2);
  const rot = (index % 2 ? -1 : 1) * 0.8;
  return (
    <motion.div
      className={className}
      animate={{
        y: [0, -dy, 0, dy * 0.5, 0],
        x: [0, dx, 0],
        rotate: [0, rot, 0],
      }}
      transition={{
        duration: dur,
        repeat: Infinity,
        ease: "easeInOut",
        delay: (index * 1.1) % 3,
      }}
    >
      {children}
    </motion.div>
  );
}

/** Portrait + quote, size-tunable per idea. */
export function HeroCore({
  imgClassName = "mx-auto h-auto w-full max-w-[560px] lg:max-h-[82vh] lg:w-auto lg:max-w-none",
  quoteClassName = "my-8 font-quote text-[clamp(1.9rem,3.2vw,3rem)] font-medium italic leading-[1.14] tracking-[-0.01em]",
  className = "mx-auto grid w-full max-w-6xl flex-1 items-center gap-4 py-4 lg:grid-cols-[21fr_19fr] lg:gap-8",
}: {
  imgClassName?: string;
  quoteClassName?: string;
  className?: string;
}) {
  return (
    <main className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/portrait-sketch.webp"
        alt="Pencil sketch of Aaron Shah speaking into a podium microphone"
        className={imgClassName}
      />
      <section className="max-w-xl">
        <blockquote className={quoteClassName}>
          {QUOTE_LINES.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </blockquote>
        <p className="font-mono text-sm text-ink/60">
          fig. 01 — steve jobs, 1994
        </p>
      </section>
    </main>
  );
}

/** Page chrome: paper ground, header, idea-hopping nav, spring defaults. */
export function IdeaShell({
  n,
  children,
}: {
  n: number;
  children: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user" transition={EXPAND_SPRING}>
      <div className="paper relative flex min-h-screen flex-col overflow-hidden px-6 py-6 sm:px-10">
        <header className="relative z-10 flex items-baseline justify-between">
          <span className="font-display text-lg font-medium tracking-tight">
            aaron shah
          </span>
          <span className="font-mono text-xs text-ink/50">developer</span>
        </header>
        {children}
        <nav className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full border border-ink/15 bg-white/70 px-4 py-1.5 font-mono text-xs backdrop-blur-sm">
          {[1, 2, 3, 4, 5].map((i) => (
            <Link
              key={i}
              href={`/${i}`}
              className={
                i === n
                  ? "text-ink underline underline-offset-4"
                  : "text-ink/45 hover:text-ink"
              }
            >
              {i}
            </Link>
          ))}
          <span className="text-ink/25">·</span>
          <Link href="/" className="text-ink/45 hover:text-ink">
            home
          </Link>
        </nav>
      </div>
    </MotionConfig>
  );
}
