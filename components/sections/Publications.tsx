import data from "@/content/sections/publications.json";

export function Publications() {
  return (
    <div className="max-w-2xl space-y-10">
      {data.publications.map((p) => (
        <article key={p.title}>
          <h3 className="font-display text-2xl font-medium tracking-tight">
            {p.link ? (
              <a
                href={p.link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-basil underline underline-offset-4"
              >
                {p.title}
              </a>
            ) : (
              p.title
            )}
          </h3>
          <p className="mt-1 font-mono text-xs text-ink/60">
            {p.venue} · {p.year}
          </p>
          {p.authors && (
            <p className="mt-2 whitespace-pre-line leading-relaxed">{p.authors}</p>
          )}
        </article>
      ))}
    </div>
  );
}
