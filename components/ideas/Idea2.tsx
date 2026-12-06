"use client";

/**
 * Idea 2 — paper scraps. Sections are small tinted swatches pinned loosely
 * around the drawing board. The scrap is the page in miniature: clicking it
 * grows it (shared-element spring) until its tint is the page, the title
 * gliding into the header.
 */

import { motion } from "motion/react";
import type { PostMeta } from "@/lib/posts";
import {
  BoxOverlay,
  Drift,
  HeroCore,
  IdeaShell,
  sections,
  useExpandable,
} from "./shared";

const SPOTS = [
  "left-[7%] top-[10%] -rotate-[5deg]",
  "right-[8%] top-[9%] rotate-[4deg]",
  "left-[10%] bottom-[12%] rotate-[2.5deg]",
  "right-[7%] bottom-[11%] -rotate-[3.5deg]",
];

export function Idea2({ posts }: { posts: PostMeta[] }) {
  const { active, open, close } = useExpandable();

  return (
    <IdeaShell n={2}>
      <HeroCore className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-4 py-4 lg:grid-cols-[21fr_19fr] lg:gap-8" />
      {sections.map((s, i) => (
        <div key={s.slug} className={`absolute z-10 hidden lg:block ${SPOTS[i]}`}>
          <Drift index={i}>
            <motion.button
              type="button"
              layoutId={`b2-${s.slug}`}
              onClick={() => open(s.slug)}
              style={{ borderRadius: 2 }}
              className={`block w-44 border border-ink/15 p-3 text-left transition-shadow duration-150 ease-out hover:shadow-[0_2px_0_rgba(30,36,32,0.18)] ${s.tint}`}
            >
              <span className="font-mono text-[10px] text-ink/45">
                /{s.slug}
              </span>
              <motion.span
                layoutId={`t2-${s.slug}`}
                className="mt-1 block font-display text-lg font-medium leading-snug tracking-tight"
              >
                {s.title}
              </motion.span>
              <span className="mt-1 block font-mono text-[10px] leading-relaxed text-ink/55">
                {s.teaser}
              </span>
            </motion.button>
          </Drift>
        </div>
      ))}
      <BoxOverlay
        active={active}
        close={close}
        posts={posts}
        prefix="b2"
        titlePrefix="t2"
      />
    </IdeaShell>
  );
}
