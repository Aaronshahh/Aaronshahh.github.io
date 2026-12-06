# aaronshah — personal site storyboard

## Concept: *mise en place*

A maker's table. The homepage is a place setting: the Steve Jobs quote is the
centerpiece, and the four sections sit around it like plates. Tiles behave like
physical cards — they lift when you reach for them and expand to fill the frame
when you pick one up. The food metaphor earns its keep in "Food for Thought,"
where every essay is served with a photo of the meal eaten while writing it.

Inspiration: karinasirqueira.com (full-bleed project tiles, hover → expand
interaction model). We borrow the *interaction*, not the aesthetic.

## The quote (verified)

From Steve Jobs' 1994 interview with the Santa Clara Valley Historical
Association (published as *"Steve Jobs: Secrets of Life"*):

> "When you grow up you tend to get told that the world is the way it is and
> your life is just to live your life inside the world. Try not to bash into
> the walls too much. Try to have a nice family life, have fun, save a little
> money. That's a very limited life. Life can be much broader once you discover
> one simple fact: **Everything around you that you call life was made up by
> people that were no smarter than you. And you can change it, you can
> influence it, you can build your own things that other people can use.**
> Once you learn that, you'll never be the same again."

**Homepage sets the bolded core.** Clicking the attribution ("— Steve Jobs,
1994") unfolds the full passage in place — a small reward for the curious.

## Sitemap

```
/                      home: quote centerpiece + 4 tiles
/about                 expanded About tile
/education             expanded Education tile
/experience            expanded Experience tile (Work + Projects tracks)
/food-for-thought      expanded Food for Thought tile (essay index)
/food-for-thought/[slug]   a single essay + its meal
```

## Storyboard, frame by frame

**Frame 1 — Arrival.** Quiet paper background. The quote is already set, large,
in the upper two-thirds — no entrance animation on the text itself (the words
are the moment; motion would compete). The four tiles rise in once, as a single
orchestrated staggered entrance (~40ms apart), the only non-triggered motion on
the site.

```
┌──────────────────────────────────────────────────┐
│ aaron shah                                       │
│                                                  │
│      Everything around you that you call         │
│      life was made up by people that             │
│      were no smarter than you.                   │
│      And you can change it.                      │
│                                                  │
│                        — Steve Jobs, 1994        │
│                                                  │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐     │
│  │ about  │ │ educa- │ │ exper- │ │ food   │     │
│  │  oat   │ │ tion   │ │ ience  │ │ for    │     │
│  │        │ │ celery │ │ butter │ │thought │     │
│  └────────┘ └────────┘ └────────┘ │ berry  │     │
│                                   └────────┘     │
└──────────────────────────────────────────────────┘
```

Desktop: 4 across. Tablet: 2×2. Mobile: quote shrinks, tiles stack full-width.
All content left-aligned within a centered measure; the quote is the only
element allowed to dominate.

**Frame 2 — Hover / focus.** The tile lifts (−4px, 150ms ease-out), its tint
deepens one step, and a one-line teaser fades in ("the short version", "where I
learned to learn", "work & things I've built", "essays, served with a meal").
Keyboard focus gets the identical treatment via `:focus-visible`.

**Frame 3 — The pick-up.** Click: the tile expands from its grid position to
fill the viewport — a spring (stiffness ~220, damping ~30, settles ~600ms).
The tile's tint becomes the page background, so the card you picked *is* the
page. Title travels with the expansion (shared element). Content fades in
~120ms after the spring settles. URL updates to the section route.

**Frame 4 — Inside a section.** A quiet header: section title (large, serif),
a close affordance (×, top-right) and Esc / browser-back all collapse the tile
back into its grid slot — the same spring, reversed, exit content fade is
faster (~70% duration).

**Frame 5 — Food for Thought index.** Grid of meals: each card is the food
photo (fixed 4:3), essay title, date. Hover lifts + reveals a one-line excerpt.
Clicking expands into the essay (same shared-element pattern, photo → hero).

**Frame 6 — An essay.** The meal photo as hero with a caption ("what I ate
while writing this: …"), then the essay in a ~65ch measure. Serif body, roomy
line-height.

### Section content

| Section | Contents |
|---|---|
| About | Short bio, what I care about, currently building/reading |
| Education | School, degree, the coursework that actually mattered |
| Experience | Two tracks side by side: **Work** (roles) and **Projects** (things built for fun) |
| Food for Thought | MDX essays, each with `title, date, excerpt, food image, foodNote` frontmatter |

## Design tokens

**Color — the market palette** (food-adjacent, quiet):

| Token | Hex | Role |
|---|---|---|
| paper | `#F2F3EE` | page background (faint celery-tinted white) |
| ink | `#1E2420` | text (green-black) |
| basil | `#2E5B3A` | links, focus rings, active states |
| yolk | `#E3A51A` | rare emphasis — one use per view, max |
| oat | `#ECE7DB` | About tile tint |
| celery | `#E3E9D8` | Education tile tint |
| butter | `#F2E7C8` | Experience tile tint |
| berry | `#E9DEE4` | Food for Thought tile tint |

Each section page inherits its tile tint as background — continuity is the
point of the shared-element expansion.

**Type — structural / diagrammatic, with an elegant serif voice for the
quote** (revised 2026-12-05; the original Fraunces direction read too soft,
and a plain grotesk quote read too flat):
- **Cormorant Garamond italic** — the homepage quote only. Large, impactful,
  atelier-elegant against the pencil portrait.
- **Space Grotesk** — titles, body, UI. Rigid, geometric, tight tracking on
  display sizes.
- **IBM Plex Mono** — annotations: dates, captions, tile slugs, teasers, the
  quote attribution (set as `fig. 01 — steve jobs, 1994`). The mono is the
  "pencil notes on a drawing" voice; lowercase, never shouting.
- The dimension-line motif (hairline rule with vertical end ticks) frames the
  quote like a measured elevation. Corner radii near zero; tiles get a thin
  ink border, like cells in a plan.
- Measure ≤ 70ch for essays, line-height 1.7.

**Portrait (homepage focal point):** the homepage pairs Aaron's pencil
portrait (speaking into the podium mic) with the quote beside it, on a
tactile paper ground (`.paper` in globals.css — warm off-white + SVG grain).
`scripts/portrait_sketch.py` converts the artist's drawing
(`assets-src/portrait-drawing-base.png`) into a transparent-ink PNG — paper
→ transparent, graphite → alpha — so the drawing sits directly on the page
grain with no visible rectangle; cropped edges fade, and a few whisper-faint
hand-wobbled strokes continue the drawing's own construction traces into the
margins. Regenerate with `/tmp/sketchenv/bin/python -I
scripts/portrait_sketch.py`. The section tiles are temporarily out of the
homepage while this hero is workshopped — the working tile grid + expansion
overlay is preserved in `components/SectionTiles.tsx`, to be re-added below
the hero.

**Motion** (full spec in `.claude/skills/animations/SKILL.md`):
- Tile expansion: Motion `layoutId` spring, stiffness 220 / damping 30.
- Hovers: 150ms ease-out, transform-only.
- `prefers-reduced-motion`: expansion degrades to a 150ms crossfade.

## Deliberately rejected defaults

- Cream + terracotta + high-contrast serif combo → shifted to celery-tinted
  paper, green-black ink, basil/yolk accents.
- SaaS card kit (identical radii, grey shadows, gradient washes) → tiles are
  flat tinted planes; lift is transform-only, no drop-shadow soup.
- ALL-CAPS eyebrow labels, `→` suffixes on links, middle-dot meta strings → none.
- Scroll-triggered fade-ups everywhere → exactly one entrance moment, then
  only user-triggered motion.

## Architecture

- **Next.js 16 (App Router) + TypeScript + Tailwind 4 + Motion + MDX.**
- Home is a client shell that owns the tile grid and the expanded overlay;
  picking a tile animates with `layoutId` and syncs the URL via
  `history.pushState` (popstate collapses it). Real routes (`/about`, …)
  render the same section components server-side, so direct links and SEO
  work without the animation.
- Essays: `content/food-for-thought/*.mdx`, frontmatter read with
  `gray-matter`; food photos in `public/food/`.

## Content TODOs (Aaron to fill in)

- [ ] About: bio, photo (optional), current interests
- [ ] Education: school, degree, years, highlight coursework
- [ ] Experience: roles (company, title, dates, 1–2 lines each)
- [ ] Projects: 3–6 projects (name, one-liner, link)
- [ ] First essay + a photo of what you ate while writing it
