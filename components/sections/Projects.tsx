import { Media } from "@/components/Media";
import data from "@/content/sections/projects.json";

export function Projects() {
  return (
    <div className="max-w-2xl space-y-10">
      {data.projects.map((p) => (
        <article key={p.name}>
          <h3 className="font-display text-2xl font-medium tracking-tight">
            {p.link ? (
              <a
                href={p.link}
                target="_blank"
                rel="noopener noreferrer"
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
          {p.media && (
            <Media
              src={p.media}
              className="mt-3 max-h-64 w-auto rounded border border-ink/15"
            />
          )}
        </article>
      ))}
    </div>
  );
}
