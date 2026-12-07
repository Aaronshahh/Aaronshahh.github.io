"use client";

import { useEffect } from "react";
import type { PostMeta } from "@/lib/posts";
import { VIDEO_RE } from "@/components/Media";
import projects from "@/content/sections/projects.json";

/**
 * Warms the browser cache for every image the section overlays will need
 * (food photos, project media), so opening a section shows them instantly
 * instead of filling in over the network. Runs once the homepage is idle,
 * so it never competes with the portrait, fonts, or shape sprites.
 * Videos are skipped — they stream on demand and would waste bandwidth.
 */
export function MediaPreloader({ posts }: { posts: PostMeta[] }) {
  useEffect(() => {
    const urls = [
      ...posts.map((p) => p.food),
      ...projects.projects.map((p) => p.media),
    ].filter((u): u is string => Boolean(u) && !VIDEO_RE.test(u));

    const warm = () => {
      for (const u of new Set(urls)) {
        const img = new window.Image();
        img.decoding = "async";
        img.src = u;
      }
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = setTimeout(warm, 1500);
    return () => clearTimeout(id);
  }, [posts]);

  return null;
}
