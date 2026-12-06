import data from "@/content/sections/projects.json";

const VIDEO_RE = /\.(mp4|webm|mov|m4v)$/i;

export function Projects() {
  return (
    <div className="max-w-2xl space-y-10">
      {data.projects.map((p) => (
        <article key={p.name}>
          {p.media &&
            (VIDEO_RE.test(p.media) ? (
              <video
                src={p.media}
                controls
                muted
                loop
                playsInline
                preload="metadata"
                className="mb-3 max-h-64 w-auto rounded border border-ink/15"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={p.media}
                alt=""
                className="mb-3 max-h-56 w-auto rounded border border-ink/15"
              />
            ))}
          <h3 className="font-display text-2xl font-medium tracking-tight">
            {p.link ? (
              <a
                href={p.link}
                className="text-basil underline underline-offset-4"
              >
                {p.name}
              </a>
            ) : (
              p.name
            )}
          </h3>
          {p.stack && (
            <p className="mt-1 font-mono text-xs text-ink/60">{p.stack}</p>
          )}
          <p className="mt-2 whitespace-pre-line leading-relaxed">{p.oneLiner}</p>
        </article>
      ))}
    </div>
  );
}
