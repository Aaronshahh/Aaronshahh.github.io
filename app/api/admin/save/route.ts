import fs from "node:fs/promises";
import path from "node:path";

/**
 * Local content editor backend — DEVELOPMENT ONLY.
 *
 * In production this route refuses everything; the admin page talks to the
 * GitHub contents API instead and the host rebuilds on push. Here in `next
 * dev` it reads/writes the working tree directly so the admin works before
 * the repo is even on GitHub.
 */

const DEV = process.env.NODE_ENV === "development";

/** Only files under content/ or public/ may be touched. */
function resolveSafe(rel: string): string | null {
  const norm = path.normalize(rel).replace(/^[/\\]+/, "");
  if (norm.split(/[/\\]/).includes("..")) return null;
  if (!/^(content|public)[/\\]/.test(norm)) return null;
  return path.join(process.cwd(), norm);
}

export async function GET(req: Request) {
  if (!DEV) return new Response("Not available in production", { status: 403 });
  const url = new URL(req.url);
  if (url.searchParams.get("ping")) return Response.json({ dev: true });

  const list = url.searchParams.get("list");
  if (list) {
    const dir = resolveSafe(list);
    if (!dir) return new Response("Bad path", { status: 400 });
    try {
      const names = await fs.readdir(dir);
      return Response.json({ files: names });
    } catch {
      return Response.json({ files: [] });
    }
  }

  const file = url.searchParams.get("path");
  if (!file) return new Response("Missing path", { status: 400 });
  const abs = resolveSafe(file);
  if (!abs) return new Response("Bad path", { status: 400 });
  try {
    const text = await fs.readFile(abs, "utf8");
    return Response.json({ text });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

export async function DELETE(req: Request) {
  if (!DEV) return new Response("Not available in production", { status: 403 });
  const file = new URL(req.url).searchParams.get("path");
  if (!file) return new Response("Missing path", { status: 400 });
  const abs = resolveSafe(file);
  if (!abs) return new Response("Bad path", { status: 400 });
  try {
    await fs.unlink(abs);
    return Response.json({ deleted: file });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

export async function PUT(req: Request) {
  if (!DEV) return new Response("Not available in production", { status: 403 });
  const body = (await req.json()) as {
    path?: string;
    text?: string;
    base64?: string;
  };
  if (!body.path) return new Response("Missing path", { status: 400 });
  const abs = resolveSafe(body.path);
  if (!abs) return new Response("Bad path", { status: 400 });
  // ~60MB binary as base64 — matches the admin's upload cap (videos allowed)
  if (body.base64 && body.base64.length > 85_000_000)
    return new Response("File too large", { status: 413 });

  await fs.mkdir(path.dirname(abs), { recursive: true });
  if (typeof body.text === "string") {
    await fs.writeFile(abs, body.text, "utf8");
  } else if (typeof body.base64 === "string") {
    await fs.writeFile(abs, Buffer.from(body.base64, "base64"));
  } else {
    return new Response("Missing text or base64", { status: 400 });
  }
  return Response.json({ saved: body.path });
}
