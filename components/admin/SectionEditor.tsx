"use client";

import { useEffect, useState } from "react";
import {
  normalizeMediaFile,
  readText,
  writeBase64,
  writeText,
} from "@/lib/adminClient";
import { UploadBar } from "@/components/admin/UploadBar";

/**
 * Form-based editors for the section content files — no JSON in sight.
 * Each section has a schema describing its fields; the editor renders
 * inputs, lists with add/remove/reorder, and image uploads, then saves the
 * same content/sections/*.json files the site components read.
 */

type ItemField = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "strings" | "media";
  placeholder?: string;
};

const VIDEO_RE = /\.(mp4|webm|mov|m4v)$/i;

type TopField =
  | { kind: "text" | "textarea"; key: string; label: string }
  | { kind: "strings"; key: string; label: string; itemLabel: string }
  | {
      kind: "items";
      key: string;
      label: string;
      itemLabel: string;
      fields: ItemField[];
    };

type Schema = { file: string; title: string; fields: TopField[] };

const SCHEMAS: Schema[] = [
  {
    file: "about",
    title: "about",
    fields: [
      {
        kind: "strings",
        key: "paragraphs",
        label: "paragraphs",
        itemLabel: "paragraph",
      },
      { kind: "text", key: "currently", label: "currently (shown as “Currently: …”)" },
    ],
  },
  {
    file: "education",
    title: "education",
    fields: [
      {
        kind: "items",
        key: "entries",
        label: "schools",
        itemLabel: "school",
        fields: [
          { key: "school", label: "school", kind: "text" },
          { key: "degree", label: "degree", kind: "text" },
          { key: "years", label: "years", kind: "text", placeholder: "2019 – 2023" },
          { key: "notes", label: "notes", kind: "strings" },
        ],
      },
    ],
  },
  {
    file: "experience",
    title: "experience",
    fields: [
      {
        kind: "items",
        key: "roles",
        label: "roles",
        itemLabel: "role",
        fields: [
          { key: "title", label: "title", kind: "text" },
          { key: "org", label: "company / org", kind: "text" },
          { key: "dates", label: "dates", kind: "text", placeholder: "2024 – present" },
          { key: "blurb", label: "what you did", kind: "textarea" },
        ],
      },
    ],
  },
  {
    file: "projects",
    title: "projects",
    fields: [
      {
        kind: "items",
        key: "projects",
        label: "projects",
        itemLabel: "project",
        fields: [
          { key: "name", label: "name", kind: "text" },
          { key: "oneLiner", label: "one-liner", kind: "textarea" },
          { key: "stack", label: "stack", kind: "text", placeholder: "typescript · next.js" },
          { key: "link", label: "link (optional)", kind: "text", placeholder: "https://…" },
          { key: "media", label: "image or video (optional)", kind: "media" },
        ],
      },
    ],
  },
  {
    file: "publications",
    title: "publications",
    fields: [
      {
        kind: "items",
        key: "publications",
        label: "publications",
        itemLabel: "publication",
        fields: [
          { key: "title", label: "title", kind: "text" },
          { key: "venue", label: "venue", kind: "text" },
          { key: "year", label: "year", kind: "text" },
          { key: "authors", label: "authors (optional)", kind: "text" },
          { key: "link", label: "link (optional)", kind: "text" },
        ],
      },
    ],
  },
];

type Item = Record<string, string | string[]>;
type Data = Record<string, string | string[] | Item[]>;

const inputCls =
  "w-full rounded border border-ink/20 bg-white/70 px-3 py-2 text-sm focus:border-basil focus:outline-none";
const labelCls = "mb-1 block font-mono text-xs text-ink/60";
const btnCls =
  "rounded border border-ink/25 bg-white/70 px-4 py-2 font-mono text-sm transition-colors hover:border-basil hover:text-basil disabled:opacity-40";
const tinyBtnCls =
  "rounded border border-ink/20 px-2 py-1 font-mono text-xs text-ink/60 transition-colors hover:border-basil hover:text-basil disabled:opacity-30";

function move<T>(arr: T[], i: number, delta: number): T[] {
  const j = i + delta;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function uploadMedia(
  f: File,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  f = await normalizeMediaFile(f);
  if (f.size > 60 * 1024 * 1024) {
    throw new Error(
      "Keep files under 60MB — large videos make the site slow and bloat the repo. Try trimming or compressing the clip.",
    );
  }
  const name = slugify(f.name.replace(/\.[^.]+$/, "")) || "media";
  const ext = (f.name.split(".").pop() ?? "png").toLowerCase();
  const stamp = Date.now().toString(36).slice(-4);
  const rel = `/uploads/${name}-${stamp}.${ext}`;
  const b64 = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });
  await writeBase64(`public${rel}`, b64, `media: ${name}.${ext}`, onProgress);
  return rel;
}

export function SectionEditor({ flash }: { flash: (m: string) => void }) {
  const [schema, setSchema] = useState<Schema>(SCHEMAS[0]);
  const [state, setState] = useState<{ file: string; data: Data | null }>({
    file: SCHEMAS[0].file,
    data: null,
  });
  const [busy, setBusy] = useState(false);

  // reset synchronously when the selected section changes
  if (state.file !== schema.file) setState({ file: schema.file, data: null });
  const data = state.file === schema.file ? state.data : null;
  const setData = (d: Data) => setState({ file: schema.file, data: d });

  useEffect(() => {
    readText(`content/sections/${schema.file}.json`)
      .then((t) =>
        setState((s) =>
          s.file === schema.file && s.data === null
            ? { file: s.file, data: t ? (JSON.parse(t) as Data) : {} }
            : s,
        ),
      )
      .catch((e) => flash(String(e)));
  }, [schema, flash]);

  const save = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await writeText(
        `content/sections/${schema.file}.json`,
        JSON.stringify(data, null, 2) + "\n",
        `content: ${schema.file}`,
      );
      flash(`Saved ${schema.title}.`);
    } catch (e) {
      flash(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {SCHEMAS.map((s) => (
          <button
            key={s.file}
            type="button"
            onClick={() => setSchema(s)}
            className={`rounded-full px-3 py-1 font-mono text-xs transition-colors ${
              schema.file === s.file
                ? "bg-ink text-paper"
                : "border border-ink/20 text-ink/70 hover:text-ink"
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      {data === null ? (
        <p className="font-mono text-sm text-ink/50">loading…</p>
      ) : (
        <>
          {schema.fields.map((f) => (
            <TopFieldEditor
              key={f.key}
              field={f}
              data={data}
              onChange={setData}
              flash={flash}
            />
          ))}
          <button type="button" className={btnCls} disabled={busy} onClick={save}>
            {busy ? "saving…" : `save ${schema.title}`}
          </button>
        </>
      )}
    </div>
  );
}

function TopFieldEditor({
  field,
  data,
  onChange,
  flash,
}: {
  field: TopField;
  data: Data;
  onChange: (d: Data) => void;
  flash: (m: string) => void;
}) {
  if (field.kind === "strings") {
    const value = (data[field.key] as string[]) ?? [];
    return (
      <StringList
        label={field.label}
        itemLabel={field.itemLabel}
        value={value}
        onChange={(v) => onChange({ ...data, [field.key]: v })}
      />
    );
  }

  if (field.kind !== "items") {
    const value = (data[field.key] as string) ?? "";
    return (
      <div>
        <label className={labelCls}>{field.label}</label>
        {field.kind === "text" ? (
          <input
            className={inputCls}
            value={value}
            onChange={(e) => onChange({ ...data, [field.key]: e.target.value })}
          />
        ) : (
          <textarea
            className={`${inputCls} min-h-[6rem]`}
            value={value}
            onChange={(e) => onChange({ ...data, [field.key]: e.target.value })}
          />
        )}
      </div>
    );
  }

  const items = (data[field.key] as Item[]) ?? [];
  const setItems = (v: Item[]) => onChange({ ...data, [field.key]: v });
  const blank = (): Item =>
    Object.fromEntries(
      field.fields.map((f) => [f.key, f.kind === "strings" ? [] : ""]),
    ) as Item;

  return (
    <div className="space-y-4">
      <label className={labelCls}>{field.label}</label>
      {items.map((item, i) => (
        <div
          key={i}
          className="space-y-3 rounded-lg border border-ink/15 bg-white/40 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-ink/50">
              {field.itemLabel} {i + 1}
            </span>
            <span className="flex gap-1">
              <button type="button" className={tinyBtnCls} disabled={i === 0}
                onClick={() => setItems(move(items, i, -1))}>↑</button>
              <button type="button" className={tinyBtnCls} disabled={i === items.length - 1}
                onClick={() => setItems(move(items, i, 1))}>↓</button>
              <button type="button" className={tinyBtnCls}
                onClick={() => setItems(items.filter((_, k) => k !== i))}>
                remove
              </button>
            </span>
          </div>
          {field.fields.map((f) => (
            <ItemFieldEditor
              key={f.key}
              field={f}
              value={item[f.key]}
              onChange={(v) =>
                setItems(items.map((it, k) => (k === i ? { ...it, [f.key]: v } : it)))
              }
              flash={flash}
            />
          ))}
        </div>
      ))}
      <button type="button" className={btnCls}
        onClick={() => setItems([...items, blank()])}>
        + add {field.itemLabel}
      </button>
    </div>
  );
}

function ItemFieldEditor({
  field,
  value,
  onChange,
  flash,
}: {
  field: ItemField;
  value: string | string[] | undefined;
  onChange: (v: string | string[]) => void;
  flash: (m: string) => void;
}) {
  if (field.kind === "strings") {
    return (
      <StringList
        label={field.label}
        itemLabel="note"
        value={(value as string[]) ?? []}
        onChange={onChange}
      />
    );
  }
  if (field.kind === "media") {
    return (
      <MediaField field={field} value={value} onChange={onChange} flash={flash} />
    );
  }
  const v = (value as string) ?? "";
  return (
    <div>
      <label className={labelCls}>{field.label}</label>
      {field.kind === "text" ? (
        <input
          className={inputCls}
          value={v}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <textarea
          className={`${inputCls} min-h-[5rem]`}
          value={v}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

function MediaField({
  field,
  value,
  onChange,
  flash,
}: {
  field: ItemField;
  value: string | string[] | undefined;
  onChange: (v: string | string[]) => void;
  flash: (m: string) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const path = (value as string) ?? "";
  return (
      <div>
        <label className={labelCls}>{field.label}</label>
        <div className="flex items-center gap-3">
          {path ? (
            VIDEO_RE.test(path) ? (
              <video
                src={path}
                muted
                playsInline
                preload="metadata"
                className="h-16 w-24 rounded border border-ink/15 object-cover"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={path} alt="" className="h-16 w-16 rounded border border-ink/15 object-cover" />
            )
          ) : null}
          <label className={`${tinyBtnCls} cursor-pointer`}>
            {path ? "replace" : "upload image / video"}
            <input
              type="file"
              accept="image/*,.heic,.heif,video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  setProgress(0);
                  onChange(await uploadMedia(f, setProgress));
                  flash(
                    /\.(mov|m4v)$/i.test(f.name)
                      ? "Uploaded — now hit save. Note: .mov may not play in every browser; an .mp4 export is safer."
                      : "Uploaded — now hit save to keep it.",
                  );
                } catch (err) {
                  flash(String(err));
                } finally {
                  setProgress(null);
                }
              }}
            />
          </label>
          {path && (
            <button type="button" className={tinyBtnCls} onClick={() => onChange("")}>
              remove
            </button>
          )}
        </div>
        <UploadBar progress={progress} />
      </div>
  );
}

function StringList({
  label,
  itemLabel,
  value,
  onChange,
}: {
  label: string;
  itemLabel: string;
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div className="space-y-2">
      <label className={labelCls}>{label}</label>
      {value.map((s, i) => (
        <div key={i} className="flex items-start gap-2">
          <textarea
            className={`${inputCls} min-h-[3rem]`}
            value={s}
            onChange={(e) =>
              onChange(value.map((x, k) => (k === i ? e.target.value : x)))
            }
          />
          <span className="flex shrink-0 flex-col gap-1">
            <button type="button" className={tinyBtnCls} disabled={i === 0}
              onClick={() => onChange(move(value, i, -1))}>↑</button>
            <button type="button" className={tinyBtnCls} disabled={i === value.length - 1}
              onClick={() => onChange(move(value, i, 1))}>↓</button>
            <button type="button" className={tinyBtnCls}
              onClick={() => onChange(value.filter((_, k) => k !== i))}>✕</button>
          </span>
        </div>
      ))}
      <button type="button" className={tinyBtnCls}
        onClick={() => onChange([...value, ""])}>
        + add {itemLabel}
      </button>
    </div>
  );
}
