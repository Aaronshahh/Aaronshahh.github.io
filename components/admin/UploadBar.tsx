"use client";

/** Progress bar for uploads. `progress` is 0–1, or null when idle. */
export function UploadBar({ progress }: { progress: number | null }) {
  if (progress === null) return null;
  const pct = Math.min(Math.round(progress * 100), 100);
  return (
    <div className="mt-2 flex items-center gap-3">
      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-ink/10">
        <div
          className="h-full rounded-full bg-basil transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="shrink-0 font-mono text-xs text-ink/60">
        {pct >= 100 ? "finishing…" : `${pct}%`}
      </span>
    </div>
  );
}
