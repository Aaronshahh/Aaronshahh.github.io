"use client";

/**
 * Storage layer for the admin page. Two backends, picked automatically:
 *
 * - Local (next dev): the /api/admin/save route writes straight into the
 *   working tree. Available only in development.
 * - GitHub (production): reads and writes files in the repo via the GitHub
 *   contents API, using a fine-grained personal access token the owner
 *   pastes into Settings. Every save is a commit; the host (Vercel)
 *   redeploys on push, so edits go live in about a minute.
 *
 * The token and repo coordinates live in localStorage on this browser only.
 */

export type AdminConfig = {
  owner: string;
  repo: string;
  branch: string;
  token: string;
};

const CONFIG_KEY = "aaron-admin-config";

export function loadConfig(): AdminConfig {
  try {
    return {
      owner: "",
      repo: "",
      branch: "main",
      token: "",
      ...JSON.parse(localStorage.getItem(CONFIG_KEY) ?? "{}"),
    };
  } catch {
    return { owner: "", repo: "", branch: "main", token: "" };
  }
}

export function saveConfig(cfg: AdminConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

let devMode: boolean | null = null;

export async function isDev(): Promise<boolean> {
  if (devMode !== null) return devMode;
  try {
    const r = await fetch("/api/admin/save?ping=1");
    devMode = r.ok;
  } catch {
    devMode = false;
  }
  return devMode;
}

// --- base64 helpers (UTF-8 safe) -------------------------------------------

function encodeText(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function decodeText(b64: string): string {
  const bin = atob(b64.replace(/\n/g, ""));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// --- GitHub contents API ----------------------------------------------------

function ghUrl(cfg: AdminConfig, path: string): string {
  return `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`;
}

function ghHeaders(cfg: AdminConfig): HeadersInit {
  return {
    Authorization: `Bearer ${cfg.token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function assertConfigured(cfg: AdminConfig) {
  if (!cfg.owner || !cfg.repo || !cfg.token) {
    throw new Error(
      "GitHub is not configured — open Settings and fill in owner, repo, and token.",
    );
  }
}

async function ghGetSha(cfg: AdminConfig, path: string): Promise<string | null> {
  const r = await fetch(`${ghUrl(cfg, path)}?ref=${cfg.branch}`, {
    headers: ghHeaders(cfg),
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub read failed (${r.status})`);
  const j = await r.json();
  return j.sha ?? null;
}

/** Request via XHR so big uploads can report real byte progress (fetch can't). */
function xhrReq(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string,
  onProgress?: (fraction: number) => void,
): Promise<{ ok: boolean; status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(e.loaded / e.total);
      };
    }
    xhr.onload = () =>
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        text: xhr.responseText ?? "",
      });
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(body);
  });
}

function ghErr(step: string, r: { status: number; text: string }): Error {
  let detail = "";
  try {
    detail = JSON.parse(r.text).message ?? "";
  } catch {
    detail = r.text.slice(0, 120);
  }
  return new Error(`${step} failed (${r.status})${detail ? `: ${detail}` : ""}`);
}

async function ghPut(
  cfg: AdminConfig,
  path: string,
  base64: string,
  message: string,
  onProgress?: (fraction: number) => void,
) {
  const sha = await ghGetSha(cfg, path);
  const r = await xhrReq(
    "PUT",
    ghUrl(cfg, path),
    { ...(ghHeaders(cfg) as Record<string, string>), "Content-Type": "application/json" },
    JSON.stringify({
      message,
      content: base64,
      branch: cfg.branch,
      ...(sha ? { sha } : {}),
    }),
    onProgress,
  );
  if (!r.ok) throw ghErr("GitHub write", r);
}

/**
 * Large files (videos) through the contents API are unreliable — it caps
 * around 50MB and rejects big payloads. The git-data flow is built for
 * this: upload a blob (the big transfer, with progress), then graft it
 * into a tree, commit, and advance the branch.
 */
async function ghPutLarge(
  cfg: AdminConfig,
  path: string,
  base64: string,
  message: string,
  onProgress?: (fraction: number) => void,
) {
  const api = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}`;
  const h = {
    ...(ghHeaders(cfg) as Record<string, string>),
    "Content-Type": "application/json",
  };

  const blobR = await xhrReq(
    "POST",
    `${api}/git/blobs`,
    h,
    JSON.stringify({ content: base64, encoding: "base64" }),
    onProgress,
  );
  if (!blobR.ok) throw ghErr("GitHub blob upload", blobR);
  const blobSha = JSON.parse(blobR.text).sha as string;

  const refR = await fetch(`${api}/git/ref/heads/${cfg.branch}`, { headers: h });
  if (!refR.ok) throw new Error(`GitHub ref read failed (${refR.status})`);
  const headSha = (await refR.json()).object.sha as string;

  const headCommitR = await fetch(`${api}/git/commits/${headSha}`, { headers: h });
  if (!headCommitR.ok)
    throw new Error(`GitHub commit read failed (${headCommitR.status})`);
  const baseTree = (await headCommitR.json()).tree.sha as string;

  const treeR = await fetch(`${api}/git/trees`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      base_tree: baseTree,
      tree: [{ path, mode: "100644", type: "blob", sha: blobSha }],
    }),
  });
  if (!treeR.ok) throw new Error(`GitHub tree failed (${treeR.status})`);
  const treeSha = (await treeR.json()).sha as string;

  const commitR = await fetch(`${api}/git/commits`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ message, tree: treeSha, parents: [headSha] }),
  });
  if (!commitR.ok) throw new Error(`GitHub commit failed (${commitR.status})`);
  const newSha = (await commitR.json()).sha as string;

  const updR = await fetch(`${api}/git/refs/heads/${cfg.branch}`, {
    method: "PATCH",
    headers: h,
    body: JSON.stringify({ sha: newSha }),
  });
  if (!updR.ok) throw new Error(`GitHub ref update failed (${updR.status})`);
}

// --- public API -------------------------------------------------------------

export async function readText(path: string): Promise<string | null> {
  if (await isDev()) {
    const r = await fetch(`/api/admin/save?path=${encodeURIComponent(path)}`);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Local read failed (${r.status})`);
    return (await r.json()).text as string;
  }
  const cfg = loadConfig();
  assertConfigured(cfg);
  const r = await fetch(`${ghUrl(cfg, path)}?ref=${cfg.branch}`, {
    headers: ghHeaders(cfg),
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub read failed (${r.status})`);
  const j = await r.json();
  return decodeText(j.content as string);
}

export async function writeText(
  path: string,
  text: string,
  message: string,
): Promise<void> {
  if (await isDev()) {
    const r = await fetch("/api/admin/save", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, text }),
    });
    if (!r.ok) throw new Error(`Local save failed (${r.status})`);
    return;
  }
  const cfg = loadConfig();
  assertConfigured(cfg);
  await ghPut(cfg, path, encodeText(text), message);
}

export async function writeBase64(
  path: string,
  base64: string,
  message: string,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  if (await isDev()) {
    const r = await xhrReq(
      "PUT",
      "/api/admin/save",
      { "Content-Type": "application/json" },
      JSON.stringify({ path, base64 }),
      onProgress,
    );
    if (!r.ok) throw new Error(`Local save failed (${r.status})`);
    return;
  }
  const cfg = loadConfig();
  assertConfigured(cfg);
  // small files go through the simple contents API; big ones (videos)
  // need the git-data flow
  if (base64.length > 4_000_000) {
    await ghPutLarge(cfg, path, base64, message, onProgress);
  } else {
    await ghPut(cfg, path, base64, message, onProgress);
  }
}

/**
 * Phone photos are enormous (a 12MP shot is ~3MB and 4000px wide) but the
 * site never renders anything wider than ~1600 CSS px. Downscaling at upload
 * keeps the repo small and the pages fast. JPEG/WebP re-encode as JPEG;
 * PNG stays PNG so transparency survives; anything else (SVG, GIF, video)
 * passes through untouched. If re-encoding doesn't actually shrink the
 * file, the original is kept.
 */
const MAX_EDGE = 1800;

async function compressImage(f: File): Promise<File> {
  const isPng = f.type === "image/png";
  if (!isPng && f.type !== "image/jpeg" && f.type !== "image/webp") return f;
  try {
    const bmp = await createImageBitmap(f);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && f.size < 400 * 1024) {
      bmp.close();
      return f; // already small enough
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return f;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, isPng ? "image/png" : "image/jpeg", 0.85),
    );
    if (!blob || blob.size >= f.size) return f;
    return new File(
      [blob],
      isPng ? f.name : f.name.replace(/\.[^.]+$/, "") + ".jpg",
      { type: blob.type },
    );
  } catch {
    return f; // undecodable in this browser — upload the original
  }
}

/**
 * iPhone photos arrive as HEIC, which most browsers can't display. Convert
 * them to JPEG in the browser before uploading (the converter is ~1MB of
 * wasm, loaded on demand), then downscale/compress like any other photo.
 */
export async function normalizeMediaFile(f: File): Promise<File> {
  const isHeic =
    /\.(heic|heif)$/i.test(f.name) ||
    f.type === "image/heic" ||
    f.type === "image/heif";
  if (isHeic) {
    const { default: heic2any } = await import("heic2any");
    const out = (await heic2any({
      blob: f,
      toType: "image/jpeg",
      quality: 0.9,
    })) as Blob;
    f = new File([out], f.name.replace(/\.(heic|heif)$/i, ".jpg"), {
      type: "image/jpeg",
    });
  }
  return compressImage(f);
}

export async function deleteFile(path: string, message: string): Promise<void> {
  if (await isDev()) {
    const r = await fetch(`/api/admin/save?path=${encodeURIComponent(path)}`, {
      method: "DELETE",
    });
    if (!r.ok && r.status !== 404)
      throw new Error(`Local delete failed (${r.status})`);
    return;
  }
  const cfg = loadConfig();
  assertConfigured(cfg);
  const sha = await ghGetSha(cfg, path);
  if (!sha) return; // already gone
  const r = await fetch(ghUrl(cfg, path), {
    method: "DELETE",
    headers: ghHeaders(cfg),
    body: JSON.stringify({ message, sha, branch: cfg.branch }),
  });
  if (!r.ok) throw new Error(`GitHub delete failed (${r.status})`);
}

export async function listDir(path: string): Promise<string[]> {
  if (await isDev()) {
    const r = await fetch(`/api/admin/save?list=${encodeURIComponent(path)}`);
    if (!r.ok) return [];
    return (await r.json()).files as string[];
  }
  const cfg = loadConfig();
  assertConfigured(cfg);
  const r = await fetch(`${ghUrl(cfg, path)}?ref=${cfg.branch}`, {
    headers: ghHeaders(cfg),
  });
  if (!r.ok) return [];
  const j = await r.json();
  return Array.isArray(j) ? j.map((f: { name: string }) => f.name) : [];
}
