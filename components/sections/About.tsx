import data from "@/content/sections/about.json";

export function About() {
  return (
    <div className="max-w-xl space-y-5 text-lg leading-relaxed">
      {data.paragraphs.map((p) => (
        <p key={p} className="whitespace-pre-line">
          {p}
        </p>
      ))}
      {data.currently && (
        <p className="text-ink/60">
          Currently: <em>{data.currently}</em>
        </p>
      )}
    </div>
  );
}
