"use client";

/**
 * Idea 5 — the desk edge. Hero sits higher; the sections rest on a thin
 * rule along the bottom like cards laid out on the drafting table. Clicking
 * a card lifts it off the desk and grows it to fill the frame.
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

const TILTS = ["-rotate-2", "rotate-[1.5deg]", "-rotate-1", "rotate-2"];

export function Idea5({ posts }: { posts: PostMeta[] }) {
  const { active, open, close } = useExpandable();

  return (
    <IdeaShell n={5}>
      <HeroCore
        imgClassName="mx-auto h-auto w-full max-w-[440px] lg:max-h-[62vh] lg:w-auto lg:max-w-none"
        quoteClassName="my-6 font-quote text-[clamp(1.8rem,2.9vw,2.7rem)] font-medium italic leading-[1.14] tracking-[-0.01em]"
        className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-4 py-2 lg:grid-cols-[20fr_19fr] lg:gap-8"
      />

      <div className="relative mx-auto mb-10 w-full max-w-5xl pt-8">
        <div aria-hidden className="absolute left-0 right-0 top-0 flex items-center">
          <span className="h-2.5 w-px bg-ink/30" />
          <span className="h-px flex-1 bg-ink/30" />
          <span className="h-2.5 w-px bg-ink/30" />
        </div>
        <div className="flex flex-wrap items-start justify-center gap-5 pt-6">
          {sections.map((s, i) => (
            <div key={s.slug} className={TILTS[i]}>
              <Drift index={i}>
                <motion.button
                  type="button"
                  layoutId={`b5-${s.slug}`}
                  onClick={() => open(s.slug)}
                  style={{ borderRadius: 2 }}
                  className={`block w-40 border border-ink/15 p-3 text-left transition-transform duration-150 ease-out hover:-translate-y-1.5 ${s.tint}`}
                >
                  <span className="font-mono text-[10px] text-ink/45">
                    /{s.slug}
                  </span>
                  <motion.span
                    layoutId={`t5-${s.slug}`}
                    className="mt-4 block font-display text-lg font-medium leading-snug tracking-tight"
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
        </div>
      </div>

      <BoxOverlay
        active={active}
        close={close}
        posts={posts}
        prefix="b5"
        titlePrefix="t5"
      />
    </IdeaShell>
  );
}
