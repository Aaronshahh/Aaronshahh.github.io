export type Section = {
  slug: string;
  title: string;
  teaser: string;
  /** Tailwind background class for the tile tint (also the section page bg). */
  tint: string;
};

export const sections: Section[] = [
  {
    slug: "about",
    title: "About",
    teaser: "the short version",
    tint: "bg-oat tx-grain",
  },
  {
    slug: "education",
    title: "Education",
    teaser: "where I learned to learn",
    tint: "bg-celery tx-lines",
  },
  {
    slug: "experience",
    title: "Experience",
    teaser: "work, in roles",
    tint: "bg-butter tx-grid",
  },
  {
    slug: "projects",
    title: "Projects",
    teaser: "things I’ve built",
    tint: "bg-cocoa tx-hatch",
  },
  {
    slug: "publications",
    title: "Publications",
    teaser: "things I’ve written up properly",
    tint: "bg-blueberry tx-laid",
  },
  {
    slug: "food-for-thought",
    title: "Food for Thought",
    teaser: "essays, served with a meal",
    tint: "bg-berry tx-dots",
  },
];

export function getSection(slug: string): Section | undefined {
  return sections.find((s) => s.slug === slug);
}
