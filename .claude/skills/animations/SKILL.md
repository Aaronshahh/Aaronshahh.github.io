---
name: animations
description: How to write proper web animations for this site — shared-element tile expansion, springs, choreography, performance, and reduced motion. Read before writing any animation or transition code.
---

# Animations

This site's signature interaction is a tile that expands to fill the frame. Every animation decision should serve that one moment; everything else stays quiet.

## Principles

1. **Animate meaning, not decoration.** Motion exists to show what changed: where a panel came from, where it went, what's now interactive. If removing the animation loses no information, remove it.
2. **One orchestrated moment per view.** The tile→page expansion is the hero. Don't compete with it: no scroll-triggered fade-ups on every section, no hover transitions on every element.
3. **Interruptible and reversible.** A user who clicks mid-animation should never wait. Springs (velocity-preserving) handle interruption naturally; fixed-duration tweens don't. Default to springs for anything the user triggers.

## The tile expansion (shared-element transition)

Two viable implementations — prefer the first:

**Motion (framer-motion) `layoutId`**: give the tile and the expanded page container the same `layoutId`. Motion performs a FLIP under the hood — measures First and Last positions, Inverts with a transform, Plays the spring. Works across components as long as both are mounted under one `LayoutGroup`/`AnimatePresence`. Crossing Next.js route boundaries breaks this; keep the expansion within one client tree and sync the URL with `window.history.pushState` + `popstate` handling (shallow routing), or use intercepting routes carefully.

**View Transitions API**: set matching `view-transition-name` on tile and destination hero, wrap navigation in `document.startViewTransition()`. True cross-route, progressive enhancement (no-op where unsupported), but less control over physics (CSS easing only, no springs) and the default crossfade must be overridden for an expansion feel.

FLIP by hand (measure `getBoundingClientRect`, apply inverted transform, transition to identity) is the fallback if neither fits — know it, because it's what both tools do internally.

## Physics and timing

- **Springs for spatial movement** (position, scale): stiffness ~200–300, damping ~25–35 for the big expansion — settles in ~500–700ms without oscillating. Small elements: stiffer (300–500) and faster.
- **Tweens for opacity/color**: 150–250ms, `ease-out` for entrances (fast start reads as responsive), `ease-in-out` for state changes. Never `linear` except for continuous loops (spinners, marquees).
- **Durations scale with distance.** A full-screen expansion earns 500–700ms; a hover lift gets 150–200ms; a tooltip 100ms. If something feels slow, cut distance before adding speed.
- **Stagger children, don't delay them equally**: 30–60ms between items, max ~6 items of visible stagger (cap total, don't let a 20-item list take 1.2s to appear).
- **Exit faster than enter** (~70% of the duration). Users have finished with the content; don't make them watch it leave.

## Performance rules

- Animate **only `transform` and `opacity`** — they run on the compositor. Animating `width`/`height`/`top`/`left` triggers layout every frame; that's why FLIP exists (fake a size change with `scale`, then snap).
- Beware `scale` distorting children (text, border-radius). Motion's layout animations auto-correct this; hand-rolled FLIP must counter-scale children or crossfade.
- `will-change: transform` only on the element about to animate, removed after. Blanket `will-change` costs memory.
- 60fps budget is ~16ms/frame: no React state updates per frame (use Motion values / CSS, not `useState`-driven ticks).
- Images in tiles: fixed aspect ratio containers so the expansion never waits on layout shift.

## Reduced motion — non-negotiable

Respect `prefers-reduced-motion: reduce` everywhere:
- Shared-element expansion degrades to a fast (~150ms) crossfade. The navigation still happens; only the spatial theatrics go.
- Motion: wrap config with `useReducedMotion()`. CSS: gate transitions in `@media (prefers-reduced-motion: no-preference)` — opt *in* to motion, not out.
- Never remove the state change itself, only the movement.

## Hover (tiles)

Hover is an affordance preview, not a reward: small lift (`translateY(-2px to -6px)` or `scale(1.01–1.02)`), 150–200ms ease-out, plus revealing the tile's one-line teaser. Hover must never reflow neighbors. Provide the same affordance via `:focus-visible` for keyboard users.
