import type { NextConfig } from "next";
import createMDX from "@next/mdx";

/**
 * Two build modes:
 * - default (next dev / next build): full server features, cacheComponents.
 * - STATIC_EXPORT=1 (the GitHub Pages workflow): fully static `out/` dir.
 *   The dev-only /api route is removed by the workflow before this build.
 * The site is hosted on GitHub Pages at the domain root (user-site repo),
 * so no basePath is needed and absolute asset paths keep working.
 */
const isExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  ...(isExport
    ? { output: "export" as const, trailingSlash: true }
    : { cacheComponents: true, partialPrefetching: true }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withMDX = createMDX({
  options: {
    // String form keeps the config serializable for Turbopack.
    // remark-breaks: a single Enter in an essay renders as a line break
    // (a blank line still starts a new paragraph).
    remarkPlugins: ["remark-frontmatter", "remark-mdx-frontmatter", "remark-breaks"],
  },
});

export default withMDX(nextConfig);
