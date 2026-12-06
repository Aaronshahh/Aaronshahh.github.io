"use client";

/**
 * Idea 1 — figure callouts. Sections are margin annotations with leader
 * lines and anchor dots, like labels on a plate in a reference book.
 * Clicking floods the page from the anchor point (there is no box to grow,
 * so the paper itself washes in from where you touched).
 */

import type { PostMeta } from "@/lib/posts";
import {
  Drift,
  FloodOverlay,
  HeroCore,
  IdeaShell,
  sections,
  useExpandable,
} from "./shared";

const SPOTS = [
  { pos: "left-[4%] top-[16%]", lean: "right" },
  { pos: "right-[4%] top-[13%]", lean: "left" },
  { pos: "left-[5%] bottom-[16%]", lean: "right" },
  { pos: "right-[4%] bottom-[22%]", lean: "left" },
] as const;

export function Idea1({ posts }: { posts: PostMeta[] }) {
  const { active, origin, open, close } = useExpandable();

  return (
    <IdeaShell n={1}>
      <HeroCore />
      {sections.map((s, i) => {
        const spot = SPOTS[i];
        return (
          <Drift
            key={s.slug}
            index={i}
            className={`absolute z-10 hidden lg:block ${spot.pos}`}
          >
            <button
              type="button"
              onClick={(e) =>
                open(s.slug, {
                  x: (e.clientX / window.innerWidth) * 100,
                  y: (e.clientY / window.innerHeight) * 100,
                })
              }
              className={`group flex items-center gap-3 ${
                spot.lean === "left" ? "flex-row-reverse" : ""
              }`}
            >
              <span className={spot.lean === "left" ? "text-left" : "text-right"}>
                <span className="block font-mono text-[11px] text-ink/45">
                  /{s.slug}
                </span>
                <span className="block font-display text-xl font-medium tracking-tight text-ink/80 transition-colors group-hover:text-ink">
                  {s.title}
                </span>
              </span>
              <span
                aria-hidden
                className={`flex items-center ${
                  spot.lean === "left" ? "flex-row-reverse" : ""
                }`}
              >
                <span className="h-px w-16 bg-ink/30 transition-colors group-hover:bg-ink/60" />
                <span className="h-1.5 w-1.5 rounded-full border border-ink/40 bg-transparent transition-colors group-hover:border-ink" />
              </span>
            </button>
          </Drift>
        );
      })}
      <FloodOverlay active={active} origin={origin} close={close} posts={posts} />
    </IdeaShell>
  );
}
