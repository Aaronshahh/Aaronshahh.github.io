"use client";

/**
 * Floating hand-drawn solids: the site's navigation objects.
 *
 * - Idle: each drifts gently around its home spot (spring + slow wander).
 * - Drag: pointer grabs it, it carries momentum and spin when thrown,
 *   collides with the others, and sketch motion-lines trail it while fast.
 * - Rotation: full 360° from four drawings — continuous in-plane rotation
 *   (quantized to stop-motion ticks) composed with a swap to the next
 *   rotation-sheet pose every 45° of spin traveled.
 * - Feedback: motion trails bow in the direction of spin, a fast-spinning
 *   shape gets short arcs hugging its silhouette, and hard impacts throw
 *   tiny sketch sparks at the contact point.
 * - Click: the shape flies at the camera, tumbling through its rotation
 *   poses, and dissolves into its section (see FlightPlayer).
 * - Mass scales with size (m ∝ w²): collisions conserve momentum, so a big
 *   sphere plows through a small pyramid and barely shrugs.
 *
 * Physics runs in a rAF loop mutating DOM transforms via refs (no React
 * state per frame). Initial homes avoid the portrait and the text.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { TargetAndTransition } from "motion/react";
import { getSection } from "@/lib/sections";
import type { PostMeta } from "@/lib/posts";
import { OverlayFrame, useExpandable } from "@/components/ideas/shared";

type Kind = "sphere" | "cube" | "cone" | "cylinder" | "octahedron" | "pyramid";

type ShapeDef = {
  kind: Kind;
  slug: string;
  w: number; // rendered size (px, square box)
  hx: number; // home position, fraction of viewport
  hy: number;
};

// Sizes vary deliberately — a big hero sphere down to a small pyramid —
// so the field reads like a scattered desk of models, not a sticker sheet.
const SHAPES: ShapeDef[] = [
  { kind: "sphere", slug: "about", w: 210, hx: 0.4, hy: 0.1 },
  { kind: "cube", slug: "experience", w: 180, hx: 0.07, hy: 0.2 },
  { kind: "cone", slug: "food-for-thought", w: 150, hx: 0.89, hy: 0.12 },
  { kind: "cylinder", slug: "education", w: 165, hx: 0.06, hy: 0.55 },
  { kind: "pyramid", slug: "projects", w: 130, hx: 0.1, hy: 0.84 },
  { kind: "octahedron", slug: "publications", w: 195, hx: 0.91, hy: 0.85 },
];

type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number; // collision radius
  hw: number; // half of the rendered box — keeps the drawing on-screen
  m: number; // mass ∝ w², so big shapes carry more momentum
  homeX: number;
  homeY: number;
  phase: number;
  dragging: boolean;
  grabX: number;
  grabY: number;
  lastT: number;
  moved: number;
  frame: number; // current pose from the rotation sheet (0..3)
  ang: number; // in-plane rotation, degrees — unbounded, full 360° range
  angV: number; // spin, deg/s
  turn: number; // degrees tumbled since the last pose swap
};

/** Frame f of a shape's 3D tumble (0 = base pose, 1..3 = the rotation sheet). */
function frameSrc(kind: Kind, f: number): string {
  return f === 0 ? `/shapes/${kind}.png` : `/shapes/${kind}-r${f}.png`;
}

type Flight = {
  x: number; // shape center, px
  y: number;
  w: number; // rendered sprite width, px
  scale: number; // scale needed to overfill the viewport
  kind: Kind;
  ang: number; // in-plane angle at takeoff, deg
  frame: number; // pose at takeoff (0..3)
};

export function ShapeField({ posts }: { posts: PostMeta[] }) {
  const { active, open, close } = useExpandable();
  const [flight, setFlight] = useState<Flight | null>(null);
  const activeRef = useRef<string | null>(null);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const els = useRef<(HTMLDivElement | null)[]>([]);
  const imgEls = useRef<(HTMLImageElement | null)[]>([]);
  // 0..2 translational trails, 3..4 rotation arcs
  const lineEls = useRef<(SVGPathElement | null)[][]>(
    SHAPES.map(() => [null, null, null, null, null]),
  );
  const sparkEls = useRef<(SVGPathElement | null)[]>([]);
  const sparkMeta = useRef(
    Array.from({ length: 8 }, () => ({
      born: -1,
      x: 0,
      y: 0,
      str: 0,
      angs: [] as number[],
    })),
  );
  const sparkCursor = useRef(0);
  const sparkLast = useRef(0);
  const bodies = useRef<Body[]>([]);

  // Preload the tumble frames so src swaps never flash.
  useEffect(() => {
    for (const d of SHAPES) {
      for (let f = 1; f <= 3; f++) {
        const img = new window.Image();
        img.src = frameSrc(d.kind, f);
      }
    }
  }, []);

  // --- physics -------------------------------------------------------------
  useEffect(() => {
    const W = () => window.innerWidth;
    const H = () => window.innerHeight;

    bodies.current = SHAPES.map((d, i) => ({
      x: d.hx * W(),
      y: d.hy * H(),
      vx: 0,
      vy: 0,
      r: d.w * 0.42,
      hw: d.w / 2,
      m: (d.w / 150) ** 2,
      homeX: d.hx * W(),
      homeY: d.hy * H(),
      phase: i * 1.7,
      dragging: false,
      grabX: 0,
      grabY: 0,
      lastT: 0,
      moved: 0,
      frame: 0,
      ang: 0,
      angV: 0,
      turn: 0,
    }));

    const onResize = () => {
      // Shapes keep whatever spot the user left them in; just keep them
      // inside the new viewport.
      bodies.current.forEach((b) => {
        b.homeX = Math.min(Math.max(b.homeX, b.hw), W() - b.hw);
        b.homeY = Math.min(Math.max(b.homeY, b.hw), H() - b.hw - 24);
        b.x = Math.min(Math.max(b.x, b.hw), W() - b.hw);
        b.y = Math.min(Math.max(b.y, b.hw), H() - b.hw - 24);
      });
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    let last = performance.now();

    // a small burst of radiating strokes at an impact point
    const spark = (x: number, y: number, impact: number) => {
      const t = performance.now();
      if (t - sparkLast.current < 60) return;
      sparkLast.current = t;
      const m = sparkMeta.current[sparkCursor.current];
      sparkCursor.current =
        (sparkCursor.current + 1) % sparkMeta.current.length;
      m.born = t;
      m.x = x;
      m.y = y;
      m.str = Math.min(0.25 + impact / 2000, 0.8);
      const base = Math.random() * Math.PI * 2;
      m.angs = Array.from(
        { length: 5 },
        (_, k) => base + (k * Math.PI * 2) / 5 + (Math.random() - 0.5) * 0.5,
      );
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      const t = now / 1000;
      const bs = bodies.current;

      for (let i = 0; i < bs.length; i++) {
        const b = bs[i];
        if (!b.dragging) {
          // gentle wander (heavier shapes drift less) + soft home spring
          b.vx +=
            ((b.homeX - b.x) * 1.1 +
              (Math.sin(t * 0.55 + b.phase) * 16) / b.m) *
            dt;
          b.vy +=
            ((b.homeY - b.y) * 1.1 +
              (Math.cos(t * 0.42 + b.phase * 1.3) * 14) / b.m) *
            dt;
          const damp = Math.exp(-1.15 * dt);
          b.vx *= damp;
          b.vy *= damp;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          // Home trails the shape, so thrown or bumped shapes settle where
          // they land instead of springing back to their old spot.
          const follow = 1 - Math.exp(-2.5 * dt);
          b.homeX += (b.x - b.homeX) * follow;
          b.homeY += (b.y - b.homeY) * follow;
          // slow angular wander; friction bleeds off throw spin
          b.angV += (Math.sin(t * 0.35 + b.phase * 2.1) * 3 * dt) / b.m;
          b.angV *= Math.exp(-0.8 * dt);
        } else {
          // held: spin eases toward a rolling feel from the drag speed
          b.angV += (b.vx * 0.25 - b.angV) * (1 - Math.exp(-5 * dt));
        }
        b.ang += b.angV * dt;
        // walls — clamp the full drawn box on-screen, with room for the
        // section label below the shape
        if (b.x < b.hw) {
          if (b.vx < -320) spark(2, b.y, -b.vx);
          b.x = b.hw;
          b.vx = Math.abs(b.vx) * 0.75;
        }
        if (b.x > W() - b.hw) {
          if (b.vx > 320) spark(W() - 2, b.y, b.vx);
          b.x = W() - b.hw;
          b.vx = -Math.abs(b.vx) * 0.75;
        }
        if (b.y < b.hw) {
          if (b.vy < -320) spark(b.x, 2, -b.vy);
          b.y = b.hw;
          b.vy = Math.abs(b.vy) * 0.75;
        }
        if (b.y > H() - b.hw - 24) {
          if (b.vy > 320) spark(b.x, H() - 26, b.vy);
          b.y = H() - b.hw - 24;
          b.vy = -Math.abs(b.vy) * 0.75;
        }
      }

      // pairwise collisions
      for (let i = 0; i < bs.length; i++) {
        for (let j = i + 1; j < bs.length; j++) {
          const a = bs[i];
          const b = bs[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const minD = a.r + b.r;
          if (dist < minD) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minD - dist;
            // sliding contact rubs spin into both shapes (lighter spins more)
            const tang = (a.vx - b.vx) * -ny + (a.vy - b.vy) * nx;
            a.angV -= (tang * 0.18) / a.m;
            b.angV -= (tang * 0.18) / b.m;
            const rel = Math.hypot(a.vx - b.vx, a.vy - b.vy);
            if (a.dragging && !b.dragging) {
              // a dragged shape is pinned to the pointer (infinite mass);
              // the push scales with how heavy it is vs. what it hits
              const push = Math.min(a.m / b.m, 3);
              if (rel > 480) spark(a.x + nx * a.r, a.y + ny * a.r, rel);
              b.x += nx * overlap;
              b.y += ny * overlap;
              b.vx += nx * 220 * push + a.vx * 0.35;
              b.vy += ny * 220 * push + a.vy * 0.35;
            } else if (b.dragging && !a.dragging) {
              const push = Math.min(b.m / a.m, 3);
              if (rel > 480) spark(a.x + nx * a.r, a.y + ny * a.r, rel);
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              a.vx -= nx * 220 * push - b.vx * 0.35;
              a.vy -= ny * 220 * push - b.vy * 0.35;
            } else {
              // separation and impulse split by mass: momentum is conserved
              const mt = a.m + b.m;
              a.x -= nx * overlap * (b.m / mt);
              a.y -= ny * overlap * (b.m / mt);
              b.x += nx * overlap * (a.m / mt);
              b.y += ny * overlap * (a.m / mt);
              const rvn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
              if (rvn > 0) {
                if (rvn > 240) spark(a.x + nx * a.r, a.y + ny * a.r, rvn);
                // j = (1+e)·rvn / (1/mₐ + 1/m_b), restitution e ≈ 0.85
                const j = (1.85 * rvn) / (1 / a.m + 1 / b.m);
                a.vx -= (j / a.m) * nx;
                a.vy -= (j / a.m) * ny;
                b.vx += (j / b.m) * nx;
                b.vy += (j / b.m) * ny;
              }
            }
          }
        }
      }

      // apply transforms + motion lines
      for (let i = 0; i < bs.length; i++) {
        const b = bs[i];
        const el = els.current[i];
        if (el)
          el.style.transform = `translate(${b.x - b.hw}px, ${b.y - b.hw}px)`;

        const speed = Math.hypot(b.vx, b.vy);

        // Full 360° tumble from four drawings: continuous in-plane rotation
        // (quantized to 9° stop-motion ticks) composed with a swap to the
        // next rotation-sheet pose every 45° of spin traveled.
        const img = imgEls.current[i];
        if (img) {
          b.angV = Math.max(-720, Math.min(720, b.angV));
          if (Math.abs(b.angV) > 60) {
            b.turn += Math.abs(b.angV) * dt;
            if (b.turn >= 45) {
              b.turn = 0;
              b.frame = (b.frame + 1) % 4;
              img.src = frameSrc(SHAPES[i].kind, b.frame);
            }
          }
          img.style.transform = `rotate(${Math.round(b.ang / 9) * 9}deg)`;
        }
        // Trails bow in the spin direction (a thrown, spinning shape leaves
        // curved wake lines); fast spin alone draws short arcs hugging the
        // silhouette — the comic-book cue for rotation.
        const lines = lineEls.current[i];
        const spinMag = Math.abs(b.angV);
        if (lines) {
          if (speed > 130) {
            const ux = b.vx / speed;
            const uy = b.vy / speed;
            const px = -uy;
            const py = ux;
            const len = Math.min(26 + speed * 0.09, 110);
            const op = Math.min((speed - 130) / 700, 0.42);
            const bow = Math.max(-9, Math.min(9, b.angV * 0.012));
            for (let k = 0; k < 3; k++) {
              const line = lines[k];
              if (!line) continue;
              const off = (k - 1) * b.r * 0.5;
              const j = () => (Math.random() - 0.5) * 3;
              const sx = b.x - ux * (b.r + 6) + px * off + j();
              const sy = b.y - uy * (b.r + 6) + py * off + j();
              const L = len * (1 - Math.abs(k - 1) * 0.3);
              const ex = sx - ux * L + j();
              const ey = sy - uy * L + j();
              const mx = (sx + ex) / 2 + px * bow + j();
              const my = (sy + ey) / 2 + py * bow + j();
              line.setAttribute("d", `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`);
              line.setAttribute("stroke-opacity", String(op));
            }
          } else {
            for (let k = 0; k < 3; k++)
              lines[k]?.setAttribute("stroke-opacity", "0");
          }
          if (spinMag > 160) {
            const arcOp = Math.min((spinMag - 160) / 900, 0.38);
            const sweepFlag = b.angV > 0 ? 1 : 0;
            const sweep =
              (b.angV > 0 ? 1 : -1) * (0.8 + Math.min(spinMag / 1440, 0.5));
            for (let k = 3; k < 5; k++) {
              const el = lines[k];
              if (!el) continue;
              const a0 = (k === 3 ? -1.1 : 2.04) + (Math.random() - 0.5) * 0.12;
              const a1 = a0 + sweep;
              const R = b.r * 1.12 + (Math.random() - 0.5) * 2;
              const x0 = b.x + Math.cos(a0) * R;
              const y0 = b.y + Math.sin(a0) * R;
              const x1 = b.x + Math.cos(a1) * R;
              const y1 = b.y + Math.sin(a1) * R;
              el.setAttribute(
                "d",
                `M ${x0} ${y0} A ${R} ${R} 0 0 ${sweepFlag} ${x1} ${y1}`,
              );
              el.setAttribute("stroke-opacity", String(arcOp));
            }
          } else {
            for (let k = 3; k < 5; k++)
              lines[k]?.setAttribute("stroke-opacity", "0");
          }
        }
      }

      // impact sparks: radiating strokes that grow and fade in four
      // stop-motion frames
      for (let k = 0; k < sparkMeta.current.length; k++) {
        const m = sparkMeta.current[k];
        const el = sparkEls.current[k];
        if (!el || m.born < 0) continue;
        const p = (now - m.born) / 260;
        if (p >= 1) {
          m.born = -1;
          el.setAttribute("stroke-opacity", "0");
          continue;
        }
        const pq = Math.floor(p * 4) / 4;
        const r0 = 2 + pq * 9;
        const len = (6 + m.str * 16) * (1 - pq * 0.5);
        let d = "";
        for (const a of m.angs) {
          d += `M ${m.x + Math.cos(a) * r0} ${m.y + Math.sin(a) * r0} L ${
            m.x + Math.cos(a) * (r0 + len)
          } ${m.y + Math.sin(a) * (r0 + len)} `;
        }
        el.setAttribute("d", d);
        el.setAttribute("stroke-opacity", String(m.str * (1 - pq)));
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // --- pointer interaction -------------------------------------------------
  const openShape = useCallback(
    (i: number) => {
      const d = SHAPES[i];
      const b = bodies.current[i];
      // farthest viewport corner decides how big the shape must grow
      const dist = Math.max(
        Math.hypot(b.x, b.y),
        Math.hypot(window.innerWidth - b.x, b.y),
        Math.hypot(b.x, window.innerHeight - b.y),
        Math.hypot(window.innerWidth - b.x, window.innerHeight - b.y),
      );
      setFlight({
        x: b.x,
        y: b.y,
        w: d.w,
        scale: dist / (d.w * 0.33),
        kind: d.kind,
        ang: Math.round(b.ang / 9) * 9, // match the displayed tick angle
        frame: b.frame,
      });
      open(d.slug);
    },
    [open],
  );

  const onPointerDown = (i: number) => (e: React.PointerEvent) => {
    if (activeRef.current) return;
    const b = bodies.current[i];
    if (!b) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    b.dragging = true;
    b.grabX = e.clientX - b.x;
    b.grabY = e.clientY - b.y;
    b.lastT = performance.now();
    b.moved = 0;
  };

  const onPointerMove = (i: number) => (e: React.PointerEvent) => {
    const b = bodies.current[i];
    if (!b?.dragging) return;
    const now = performance.now();
    const dt = Math.max((now - b.lastT) / 1000, 0.008);
    const nx = e.clientX - b.grabX;
    const ny = e.clientY - b.grabY;
    b.vx = b.vx * 0.72 + ((nx - b.x) / dt) * 0.28;
    b.vy = b.vy * 0.72 + ((ny - b.y) / dt) * 0.28;
    b.moved += Math.abs(nx - b.x) + Math.abs(ny - b.y);
    b.x = nx;
    b.y = ny;
    b.lastT = now;
  };

  const onPointerUp = (i: number) => (e: React.PointerEvent) => {
    const b = bodies.current[i];
    if (!b?.dragging) return;
    b.dragging = false;
    const cap = 1400;
    const s = Math.hypot(b.vx, b.vy);
    if (s > cap) {
      b.vx = (b.vx / s) * cap;
      b.vy = (b.vy / s) * cap;
    }
    b.homeX = Math.min(Math.max(b.x, b.hw), window.innerWidth - b.hw);
    b.homeY = Math.min(
      Math.max(b.y, b.hw),
      window.innerHeight - b.hw - 24,
    );
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    if (b.moved < 8) openShape(i);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 hidden lg:block">
      <svg aria-hidden className="absolute inset-0 h-full w-full">
        {SHAPES.map((d, i) => (
          <g key={d.kind}>
            {[0, 1, 2, 3, 4].map((k) => (
              <path
                key={k}
                ref={(el) => {
                  lineEls.current[i][k] = el;
                }}
                fill="none"
                stroke="#1e2420"
                strokeWidth={k < 3 ? 1.4 : 1.25}
                strokeLinecap="round"
                strokeOpacity="0"
              />
            ))}
          </g>
        ))}
        {Array.from({ length: 8 }, (_, k) => (
          <path
            key={`spark-${k}`}
            ref={(el) => {
              sparkEls.current[k] = el;
            }}
            fill="none"
            stroke="#1e2420"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeOpacity="0"
          />
        ))}
      </svg>

      {SHAPES.map((d, i) => (
        <div
          key={d.kind}
          ref={(el) => {
            els.current[i] = el;
          }}
          role={d.slug ? "button" : undefined}
          tabIndex={d.slug ? 0 : -1}
          aria-label={d.slug ? getSection(d.slug)?.title : undefined}
          onPointerDown={onPointerDown(i)}
          onPointerMove={onPointerMove(i)}
          onPointerUp={onPointerUp(i)}
          onPointerCancel={onPointerUp(i)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openShape(i);
            }
          }}
          className={`group pointer-events-auto absolute left-0 top-0 cursor-grab touch-none select-none transition-opacity duration-200 active:cursor-grabbing ${
            active === d.slug ? "opacity-0" : ""
          }`}
          style={{ width: d.w, height: d.w }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={(el) => {
              imgEls.current[i] = el;
            }}
            src={`/shapes/${d.kind}.png`}
            alt=""
            draggable={false}
            className="h-full w-full object-contain"
          />
          <span className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap font-mono text-[13px] font-medium text-ink/90 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            /{d.slug}
          </span>
        </div>
      ))}

      <ShapeOverlay active={active} flight={flight} close={close} posts={posts} />
    </div>
  );
}

/**
 * The selected shape flies at the camera in 3D (60 FPS, rAF-driven):
 * - Scale grows geometrically (s = S^p) — true perspective for a constant-
 *   speed approach, so it accelerates toward the lens instead of inflating.
 * - It glides toward screen center as it nears, like an object passing
 *   in front of the viewer.
 * - Rotation is carried entirely by the rotation-sheet poses stepping at a
 *   steady stop-motion cadence — the object turns on its own axis, with no
 *   flat 2D spin.
 * Nothing changes behind it: the homepage stays put until the sprite alone
 * has overfilled the viewport (`onAdvance(1)` — the solid ground swaps in
 * unseen behind it), then the strokes dissolve into the flat body color and
 * `onAdvance(2)` lets the texture and content flood in.
 */
function FlightPlayer({
  flight,
  onAdvance,
}: {
  flight: Flight;
  onAdvance: (stage: number) => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [frame, setFrame] = useState(flight.frame);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const DUR = 900; // ms
    const S = flight.scale * 2.6; // final scale, well past the viewport
    // progress at which s = S^p first overfills the viewport on its own
    const COVER = Math.min(Math.log(flight.scale) / Math.log(S), 0.8);
    const SOLID = Math.min(COVER + 0.05, 0.86); // then strokes dissolve
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min((now - t0) / DUR, 1);
      const s = Math.pow(S, p); // perspective approach
      const g = p * p * (3 - 2 * p); // smoothstep glide toward center
      const tx = (cx - flight.x) * g;
      const ty = (cy - flight.y) * g;
      const img = imgRef.current;
      if (img) {
        img.style.transform = `translate(${tx}px, ${ty}px) rotate(${flight.ang}deg) scale(${s})`;
        img.style.opacity =
          p < SOLID ? "1" : String(1 - (p - SOLID) / (1 - SOLID));
      }
      if (p >= COVER) onAdvance(1);
      // axial tumble: two full pose cycles across the flight
      setFrame((flight.frame + Math.floor(p * 8)) % 4);
      if (p >= 1) {
        onAdvance(2);
        setDone(true);
      } else {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [flight, onAdvance]);

  if (done) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={frameSrc(flight.kind, frame)}
      alt=""
      className="pointer-events-none fixed z-[60] object-contain"
      style={{
        left: flight.x - flight.w / 2,
        top: flight.y - flight.w / 2,
        width: flight.w,
        height: flight.w,
        transform: `rotate(${flight.ang}deg)`,
      }}
    />
  );
}


/**
 * How each section's texture arrives once the flown-in shape has turned the
 * whole screen its color: a wipe running parallel to the texture's own
 * grain. Grid: top down. Ruled lines: across. Laid paper: across, the other
 * way. Crosshatch: along the diagonal, downward. Dots: a spreading drop.
 * Grain has no direction, so it settles in as a fade.
 */
const REVEAL: Record<
  string,
  { hidden: TargetAndTransition; shown: TargetAndTransition }
> = {
  "tx-grain": { hidden: { opacity: 0 }, shown: { opacity: 1 } },
  "tx-lines": {
    hidden: { clipPath: "inset(0% 100% 0% 0%)" },
    shown: { clipPath: "inset(0% 0% 0% 0%)" },
  },
  "tx-grid": {
    hidden: { clipPath: "inset(0% 0% 100% 0%)" },
    shown: { clipPath: "inset(0% 0% 0% 0%)" },
  },
  "tx-dots": {
    hidden: { clipPath: "circle(0% at 50% 45%)" },
    shown: { clipPath: "circle(142% at 50% 45%)" },
  },
  "tx-hatch": {
    hidden: { clipPath: "polygon(100% 0%, 100% 0%, 100% 0%)" },
    shown: { clipPath: "polygon(-200% 0%, 100% 0%, 100% 300%)" },
  },
  "tx-laid": {
    hidden: { clipPath: "inset(0% 0% 0% 100%)" },
    shown: { clipPath: "inset(0% 0% 0% 0%)" },
  },
};

function ShapeOverlay({
  active,
  flight,
  close,
  posts,
}: {
  active: string | null;
  flight: Flight | null;
  close: () => void;
  posts: PostMeta[];
}) {
  const reduce = useReducedMotion();
  const section = active ? getSection(active) : undefined;
  const fly = !reduce && flight !== null;

  // Stage 0: shape in flight — the homepage stays visible around it.
  // Stage 1: the sprite alone covers the screen — solid ground swaps in
  //          behind it, unseen (same color).
  // Stage 2: landed — texture and content flood in.
  const [s, setS] = useState({ key: active, stage: 2 });
  if (s.key !== active) setS({ key: active, stage: active && fly ? 0 : 2 });
  const stage = s.stage;
  const advance = useCallback((to: number) => {
    setS((prev) => (prev.stage < to ? { ...prev, stage: to } : prev));
  }, []);

  const [bg, tx] = (section ? section.tint : "").split(" ");
  const reveal = REVEAL[tx] ?? { hidden: { opacity: 0 }, shown: { opacity: 1 } };

  return (
    <AnimatePresence>
      {active && section && (
        <motion.div
          key={active}
          className="pointer-events-auto fixed inset-0 z-50 overflow-y-auto"
          initial={{ opacity: fly ? 1 : 0 }}
          animate={{ opacity: 1, transition: { duration: 0.3, ease: "easeOut" } }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
        >
          {/* solid ground — the screen is already this exact color from the
              flown-in shape, so this swap is invisible */}
          <div
            aria-hidden
            className={`pointer-events-none fixed inset-0 ${bg}`}
            style={{ opacity: stage >= 1 ? 1 : 0 }}
          />
          {/* texture floods in along its own grain after landing */}
          <motion.div
            aria-hidden
            className={`pointer-events-none fixed inset-0 ${tx}`}
            initial={fly ? reveal.hidden : false}
            animate={stage >= 2 ? reveal.shown : reveal.hidden}
            transition={{ duration: 0.6, ease: [0.3, 0.8, 0.3, 1] }}
          />
          <div className="relative">
            <OverlayFrame
              slug={section.slug}
              posts={posts}
              close={close}
              delay={fly ? 0.95 : 0}
            />
          </div>
        </motion.div>
      )}
      {active && section && fly && flight && (
        <FlightPlayer
          key={`fly-${active}`}
          flight={flight}
          onAdvance={advance}
        />
      )}
    </AnimatePresence>
  );
}
