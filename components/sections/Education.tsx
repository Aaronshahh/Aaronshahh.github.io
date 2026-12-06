import data from "@/content/sections/education.json";

export function Education() {
  return (
    <div className="max-w-xl space-y-10">
      {data.entries.map((e) => (
        <article key={e.school}>
          <h3 className="font-display text-2xl font-medium tracking-tight">
            {e.school}
          </h3>
          <p className="mt-1 font-mono text-sm text-ink/70">
            {e.degree}, {e.years}
          </p>
          <ul className="mt-4 space-y-2 text-lg leading-relaxed">
            {e.notes.map((n) => (
              <li key={n} className="whitespace-pre-line">
                {n}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
