import data from "@/content/sections/experience.json";

export function Experience() {
  return (
    <div className="max-w-2xl space-y-8">
      {data.roles.map((r) => (
        <article key={r.org + r.dates}>
          <h4 className="text-lg font-medium">
            {r.title} · {r.org}
          </h4>
          <p className="font-mono text-xs text-ink/60">{r.dates}</p>
          <p className="mt-2 whitespace-pre-line leading-relaxed">{r.blurb}</p>
        </article>
      ))}
    </div>
  );
}
