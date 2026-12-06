"use client";

import { useCallback, useEffect, useState } from "react";
import {
  type AdminConfig,
  deleteFile,
  isDev,
  listDir,
  loadConfig,
  normalizeMediaFile,
  readText,
  saveConfig,
  writeBase64,
  writeText,
} from "@/lib/adminClient";
import { SectionEditor } from "@/components/admin/SectionEditor";
import { UploadBar } from "@/components/admin/UploadBar";

/**
 * /admin — reachable only by typing the URL. A soft client-side gate keeps
 * casual visitors out; it is NOT security (the password ships in the JS
 * bundle). The real credential is the GitHub token in Settings, which never
 * leaves this browser. See lib/adminClient.ts for how saves work.
 */

const PASSWORD = "aaronas7";
const GATE_KEY = "aaron-admin-ok";

// --- tiny frontmatter helpers (mirrors what lib/posts.ts reads) -------------

type EssayMeta = {
  title: string;
  date: string;
  excerpt: string;
  food: string;
  foodNote: string;
};

function parseMdx(src: string): { meta: Partial<EssayMeta>; body: string } {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: src };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if (v.startsWith('"')) {
      try {
        v = JSON.parse(v);
      } catch {}
    }
    meta[k] = v;
  }
  return { meta: meta as Partial<EssayMeta>, body: src.slice(m[0].length) };
}

function serializeMdx(meta: EssayMeta, body: string): string {
  const fm = (Object.entries(meta) as [string, string][])
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n");
  return `---\n${fm}\n---\n\n${body.trim()}\n`;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// --- shared UI bits ----------------------------------------------------------

const inputCls =
  "w-full rounded border border-ink/20 bg-white/70 px-3 py-2 text-sm focus:border-basil focus:outline-none";
const labelCls = "mb-1 block font-mono text-xs text-ink/60";
const btnCls =
  "rounded border border-ink/25 bg-white/70 px-4 py-2 font-mono text-sm transition-colors hover:border-basil hover:text-basil disabled:opacity-40";

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <input
        className={inputCls}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

// --- main shell --------------------------------------------------------------

type Tab = "essays" | "sections" | "images" | "settings";

export function AdminShell() {
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState<Tab>("essays");
  const [mode, setMode] = useState<"local" | "github" | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    // restore after mount (storage isn't available during prerender)
    Promise.resolve().then(() =>
      setUnlocked(sessionStorage.getItem(GATE_KEY) === "1"),
    );
    isDev().then((dev) => setMode(dev ? "local" : "github"));
  }, []);

  const flash = useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 5000);
  }, []);

  if (!unlocked) {
    return (
      <Gate
        onUnlock={() => {
          sessionStorage.setItem(GATE_KEY, "1");
          setUnlocked(true);
        }}
      />
    );
  }

  return (
    <div className="paper min-h-screen px-6 py-10 sm:px-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            admin
          </h1>
          <span className="font-mono text-xs text-ink/50">
            {mode === "local"
              ? "saving to local files (dev)"
              : mode === "github"
                ? "saving as commits to GitHub"
                : "…"}
          </span>
        </header>

        <nav className="mb-8 flex gap-2">
          {(["essays", "sections", "images", "settings"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 font-mono text-sm transition-colors ${
                tab === t
                  ? "bg-ink text-paper"
                  : "border border-ink/20 text-ink/70 hover:text-ink"
              }`}
            >
              {t}
            </button>
          ))}
        </nav>

        {msg && (
          <p className="mb-6 rounded border border-basil/40 bg-white/70 px-4 py-2 font-mono text-sm">
            {msg}
          </p>
        )}

        {tab === "essays" && <Essays flash={flash} />}
        {tab === "sections" && <SectionEditor flash={flash} />}
        {tab === "images" && <Images flash={flash} />}
        {tab === "settings" && <Settings flash={flash} />}
      </div>
    </div>
  );
}

function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [pw, setPw] = useState("");
  const [shake, setShake] = useState(false);
  return (
    <div className="paper flex min-h-screen items-center justify-center px-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pw === PASSWORD) onUnlock();
          else {
            setShake(true);
            setTimeout(() => setShake(false), 400);
          }
        }}
        className="w-full max-w-xs"
      >
        <label className={labelCls}>password</label>
        <input
          type="password"
          autoFocus
          className={`${inputCls} ${shake ? "border-ink" : ""}`}
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
      </form>
    </div>
  );
}

// --- essays ------------------------------------------------------------------

const EMPTY_ESSAY: EssayMeta & { slug: string; body: string } = {
  slug: "",
  title: "",
  date: "",
  excerpt: "",
  food: "",
  foodNote: "",
  body: "",
};

function Essays({ flash }: { flash: (m: string) => void }) {
  const [files, setFiles] = useState<string[]>([]);
  const [essay, setEssay] = useState<typeof EMPTY_ESSAY | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const refresh = useCallback(() => {
    listDir("content/food-for-thought")
      .then((f) => setFiles(f.filter((n) => n.endsWith(".mdx"))))
      .catch((e) => flash(String(e)));
  }, [flash]);

  useEffect(refresh, [refresh]);

  const openEssay = async (file: string) => {
    try {
      const src = await readText(`content/food-for-thought/${file}`);
      if (src === null) return flash("Could not read essay.");
      const { meta, body } = parseMdx(src);
      setEssay({
        slug: file.replace(/\.mdx$/, ""),
        title: meta.title ?? "",
        date: meta.date ?? "",
        excerpt: meta.excerpt ?? "",
        food: meta.food ?? "",
        foodNote: meta.foodNote ?? "",
        body,
      });
    } catch (e) {
      flash(String(e));
    }
  };

  const save = async () => {
    if (!essay) return;
    const slug = essay.slug || slugify(essay.title);
    if (!slug) return flash("Give the essay a title or slug first.");
    setBusy(true);
    try {
      const src = serializeMdx(
        {
          title: essay.title,
          date: essay.date || today(),
          excerpt: essay.excerpt,
          food: essay.food || "/food/placeholder.svg",
          foodNote: essay.foodNote,
        },
        essay.body,
      );
      await writeText(
        `content/food-for-thought/${slug}.mdx`,
        src,
        `essay: ${essay.title || slug}`,
      );
      flash(`Saved ${slug}.mdx`);
      setEssay({ ...essay, slug });
      refresh();
    } catch (e) {
      flash(String(e));
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    if (!essay) return;
    if (
      !window.confirm(
        `Delete “${essay.title || essay.slug}”? It disappears from the site after the next rebuild.`,
      )
    )
      return;
    setBusy(true);
    try {
      await deleteFile(
        `content/food-for-thought/${essay.slug}.mdx`,
        `delete essay: ${essay.slug}`,
      );
      // take its food media with it, but never the shared placeholder
      if (essay.food.startsWith(`/food/${essay.slug}.`)) {
        await deleteFile(`public${essay.food}`, `delete food media: ${essay.slug}`);
      }
      flash(`Deleted ${essay.slug}.mdx`);
      setEssay(null);
      refresh();
    } catch (e) {
      flash(String(e));
    } finally {
      setBusy(false);
    }
  };

  const uploadPhoto = async (f: File) => {
    const slug = essay?.slug || slugify(essay?.title ?? "");
    if (!essay || !slug) return flash("Set a title first, then add the photo.");
    f = await normalizeMediaFile(f);
    if (f.size > 60 * 1024 * 1024)
      return flash("Keep files under 60MB — trim or compress the clip.");
    const ext = (f.name.split(".").pop() ?? "jpg").toLowerCase();
    const path = `public/food/${slug}.${ext}`;
    setBusy(true);
    setProgress(0);
    try {
      const b64 = await fileToBase64(f);
      await writeBase64(path, b64, `food photo: ${slug}`, setProgress);
      setEssay({ ...essay, slug, food: `/food/${slug}.${ext}` });
      flash(`Uploaded ${path}`);
    } catch (e) {
      flash(String(e));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  if (!essay) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          className={btnCls}
          onClick={() => setEssay({ ...EMPTY_ESSAY, date: today() })}
        >
          + new essay
        </button>
        <ul className="divide-y divide-ink/10">
          {files.map((f) => (
            <li key={f}>
              <button
                type="button"
                onClick={() => openEssay(f)}
                className="w-full py-3 text-left font-mono text-sm text-ink/80 transition-colors hover:text-basil"
              >
                {f}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="font-mono text-sm text-ink/60 hover:text-ink"
        onClick={() => setEssay(null)}
      >
        ← all essays
      </button>
      <Field
        label="title"
        value={essay.title}
        onChange={(v) =>
          setEssay({ ...essay, title: v, slug: essay.slug || slugify(v) })
        }
      />
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="slug (filename + url)"
          value={essay.slug}
          onChange={(v) => setEssay({ ...essay, slug: slugify(v) })}
        />
        <Field
          label="date"
          value={essay.date}
          onChange={(v) => setEssay({ ...essay, date: v })}
          placeholder="2026-12-06"
        />
      </div>
      <Field
        label="excerpt"
        value={essay.excerpt}
        onChange={(v) => setEssay({ ...essay, excerpt: v })}
      />
      <div className="grid grid-cols-[1fr_auto] items-end gap-4">
        <Field
          label="food photo / video path"
          value={essay.food}
          onChange={(v) => setEssay({ ...essay, food: v })}
          placeholder="/food/placeholder.svg"
        />
        <label className={`${btnCls} cursor-pointer`}>
          upload photo / video
          <input
            type="file"
            accept="image/*,.heic,.heif,video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadPhoto(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <UploadBar progress={progress} />
      <Field
        label="food note (what you ate while writing)"
        value={essay.foodNote}
        onChange={(v) => setEssay({ ...essay, foodNote: v })}
      />
      <div>
        <label className={labelCls}>body (markdown / mdx)</label>
        <textarea
          className={`${inputCls} min-h-[20rem] font-mono`}
          value={essay.body}
          onChange={(e) => setEssay({ ...essay, body: e.target.value })}
        />
      </div>
      <div className="flex items-center justify-between">
        <button type="button" className={btnCls} disabled={busy} onClick={save}>
          {busy ? "saving…" : "save essay"}
        </button>
        {files.includes(`${essay.slug}.mdx`) && (
          <button
            type="button"
            disabled={busy}
            onClick={del}
            className="rounded border border-[#8a2b2b]/40 px-4 py-2 font-mono text-sm text-[#8a2b2b] transition-colors hover:border-[#8a2b2b] disabled:opacity-40"
          >
            delete essay
          </button>
        )}
      </div>
    </div>
  );
}

// --- images ------------------------------------------------------------------

function Images({ flash }: { flash: (m: string) => void }) {
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const upload = async (f: File) => {
    f = await normalizeMediaFile(f);
    if (f.size > 60 * 1024 * 1024) {
      return flash("Keep files under 60MB — trim or compress the clip.");
    }
    const name = slugify(f.name.replace(/\.[^.]+$/, ""));
    const ext = (f.name.split(".").pop() ?? "png").toLowerCase();
    const path = `public/uploads/${name}.${ext}`;
    setBusy(true);
    setProgress(0);
    try {
      await writeBase64(
        path,
        await fileToBase64(f),
        `media: ${name}.${ext}`,
        setProgress,
      );
      setLast(`/uploads/${name}.${ext}`);
      flash(`Uploaded ${path}`);
    } catch (e) {
      flash(String(e));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm leading-relaxed text-ink/70">
        Images and videos land in{" "}
        <code className="font-mono">public/uploads/</code>. Use the path below
        in essays like{" "}
        <code className="font-mono">![alt](/uploads/name.jpg)</code>. Essay
        food photos have their own upload button in the essay editor.
      </p>
      <label className={`${btnCls} inline-block cursor-pointer`}>
        {busy ? "uploading…" : "upload image / video"}
        <input
          type="file"
          accept="image/*,.heic,.heif,video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = "";
          }}
        />
      </label>
      <UploadBar progress={progress} />
      {last && (
        <p className="font-mono text-sm">
          path: <span className="text-basil">{last}</span>
        </p>
      )}
    </div>
  );
}

// --- settings ----------------------------------------------------------------

function Settings({ flash }: { flash: (m: string) => void }) {
  const [cfg, setCfg] = useState<AdminConfig | null>(null);

  useEffect(() => {
    // restore after mount (storage isn't available during prerender)
    Promise.resolve().then(() => setCfg(loadConfig()));
  }, []);

  if (!cfg) return null;

  return (
    <div className="max-w-md space-y-4">
      <p className="text-sm leading-relaxed text-ink/70">
        In production, saves become commits in your GitHub repo and the host
        redeploys automatically. Create a fine-grained personal access token
        (GitHub → Settings → Developer settings) scoped to just this repo with
        read/write permission on <em>Contents</em>. It is stored only in this
        browser.
      </p>
      <Field
        label="github owner (username)"
        value={cfg.owner}
        onChange={(v) => setCfg({ ...cfg, owner: v.trim() })}
      />
      <Field
        label="repo name"
        value={cfg.repo}
        onChange={(v) => setCfg({ ...cfg, repo: v.trim() })}
      />
      <Field
        label="branch"
        value={cfg.branch}
        onChange={(v) => setCfg({ ...cfg, branch: v.trim() })}
      />
      <div>
        <label className={labelCls}>fine-grained personal access token</label>
        <input
          type="password"
          className={inputCls}
          value={cfg.token}
          onChange={(e) => setCfg({ ...cfg, token: e.target.value.trim() })}
        />
      </div>
      <button
        type="button"
        className={btnCls}
        onClick={() => {
          saveConfig(cfg);
          flash("Settings saved to this browser.");
        }}
      >
        save settings
      </button>
    </div>
  );
}

// --- misc --------------------------------------------------------------------

function fileToBase64(f: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });
}
