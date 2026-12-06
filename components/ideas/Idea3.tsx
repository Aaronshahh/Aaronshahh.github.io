"use client";

/**
 * Idea 3 — the figure series. The quote is fig. 01; the sections are
 * fig. 02–05: tick-marked frames floating in the margins like plates
 * awaiting their page. Clicking a frame grows it until the plate is the
 * page itself.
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
  "left-[4%] top-[20%]",
  "right-[5%] top-[16%]",
  "left-[6%] top-[55%]",
  "right-[4%] bottom-[14%]",
];

export function Idea3({ posts }: { posts: PostMeta[] }) {
  const { active, open, close } = useExpandable();

  return (
    <IdeaShell n={3}>
      <HeroCore className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-4 py-4 lg:grid-cols-[21fr_19fr] lg:gap-8" />
      {sections.map((s, i) => (
        <Drift
          key={s.slug}
          index={i}
          className={`absolute z-10 hidden lg:block ${SPOTS[i]}`}
        >
          <button type="button" onClick={() => open(s.slug)} className="group block">
            <motion.span
              layoutId={`b3-${s.slug}`}
              style={{ borderRadius: 1 }}
              className={`relative flex h-28 w-28 items-center justify-center border border-ink/30 transition-colors group-hover:border-ink/60 ${s.tint}`}
            >
              <span aria-hidden className="absolute -left-1 top-1/2 h-px w-2 bg-ink/40" />
              <span aria-hidden className="absolute -right-1 top-1/2 h-px w-2 bg-ink/40" />
              <span aria-hidden className="absolute -top-1 left-1/2 h-2 w-px bg-ink/40" />
              <span aria-hidden className="absolute -bottom-1 left-1/2 h-2 w-px bg-ink/40" />
              <span className="font-quote text-5xl italic text-ink/70 transition-colors group-hover:text-ink">
                {s.title[0].toLowerCase()}
              </span>
            </motion.span>
            <span className="mt-2 block text-center font-mono text-[10px] text-ink/50 transition-colors group-hover:text-ink/80">
              fig. {String(i + 2).padStart(2, "0")} — {s.title.toLowerCase()}
            </span>
          </button>
        </Drift>
      ))}
      <BoxOverlay active={active} close={close} posts={posts} prefix="b3" />
    </IdeaShell>
  );
}
