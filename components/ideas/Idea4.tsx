"use client";

/**
 * Idea 4 — plotted points. Sections are crosshair markers surveyed onto the
 * page, tied to the drawing by faint dotted construction lines. Clicking a
 * marker floods the page outward from that exact point — the survey point
 * becomes the territory.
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

// Marker positions in % of the page (shared with the dotted lines).
const POINTS = [
  { x: 10, y: 24 },
  { x: 89, y: 18 },
  { x: 12, y: 76 },
  { x: 90, y: 72 },
];
const ORIGIN = { x: 46, y: 46 }; // near the drawing's head

export function Idea4({ posts }: { posts: PostMeta[] }) {
  const { active, origin, open, close } = useExpandable();

  return (
    <IdeaShell n={4}>
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full lg:block"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {POINTS.map((p, i) => (
          <line
            key={i}
            x1={ORIGIN.x}
            y1={ORIGIN.y}
            x2={p.x}
            y2={p.y}
            stroke="#1e2420"
            strokeOpacity="0.16"
            strokeWidth="1"
            strokeDasharray="1.5 4"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      <HeroCore />

      {sections.map((s, i) => {
        const p = POINTS[i];
        return (
          <div
            key={s.slug}
            className="absolute z-10 hidden -translate-x-1/2 -translate-y-1/2 lg:block"
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
          >
            <Drift index={i}>
              <button
                type="button"
                onClick={(e) =>
                  open(s.slug, {
                    x: (e.clientX / window.innerWidth) * 100,
                    y: (e.clientY / window.innerHeight) * 100,
                  })
                }
                className="group flex items-center gap-2.5"
              >
                <span aria-hidden className="relative block h-5 w-5 shrink-0">
                  <span className="absolute left-1/2 top-0 h-5 w-px -translate-x-1/2 bg-ink/50 transition-colors group-hover:bg-ink" />
                  <span className="absolute left-0 top-1/2 h-px w-5 -translate-y-1/2 bg-ink/50 transition-colors group-hover:bg-ink" />
                  <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/40 transition-transform duration-150 group-hover:scale-125" />
                </span>
                <span className="text-left">
                  <span className="block font-mono text-[10px] text-ink/45">
                    {String.fromCharCode(97 + i)}.
                  </span>
                  <span className="block font-display text-lg font-medium tracking-tight text-ink/80 transition-colors group-hover:text-ink">
                    {s.title}
                  </span>
                </span>
              </button>
            </Drift>
          </div>
        );
      })}

      <FloodOverlay active={active} origin={origin} close={close} posts={posts} />
    </IdeaShell>
  );
}
