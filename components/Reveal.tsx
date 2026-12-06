"use client";

import { MotionConfig, motion } from "motion/react";

/** Stop-motion ease: opacity lands in discrete pencil-pass steps. */
const sketchSteps = (n: number) => (t: number) => Math.floor(t * n) / n;

/**
 * Staged entrance for server-rendered pages (e.g. opening an essay):
 * default is a soft rise; `sketch` scribbles in with stepped opacity.
 */
export function Reveal({
  children,
  delay = 0,
  sketch = false,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  sketch?: boolean;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        initial={sketch ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={
          sketch
            ? {
                opacity: 1,
                transition: { delay, duration: 0.45, ease: sketchSteps(5) },
              }
            : {
                opacity: 1,
                y: 0,
                transition: { delay, duration: 0.45, ease: [0.3, 0.8, 0.3, 1] },
              }
        }
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
