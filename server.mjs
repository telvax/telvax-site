import http from "http";
import { readFile } from "fs/promises";
import { createHmac, timingSafeEqual } from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { getSnapshot, refreshSnapshot, getDoc, BRANCHES } from "./lib/data.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PAGES = path.join(ROOT, "pages");
const PUBLIC = path.join(ROOT, "public");
const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || "127.0.0.1";

const ROUTES = {
  "/": "Site-Home.dc.html",
  "/linguagem": "Site-Linguagem.dc.html",
  "/benchmarks": "Site-Benchmarks.dc.html",
  "/docs": "Site-Docs.dc.html",
  "/projeto": "Site-Projeto.dc.html",
  "/baixar": "Site-Baixar.dc.html",
  "/celular": "Site-Celular.dc.html",
};

const LINK_MAP = Object.fromEntries(Object.entries(ROUTES).map(([route, file]) => [`href="${file}"`, `href="${route}"`]));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function rewriteDesignHtml(html) {
  let out = html.replaceAll('src="./_runtime/', 'src="/_runtime/');
  for (const [from, to] of Object.entries(LINK_MAP)) out = out.replaceAll(from, to);
  return out;
}

async function readSafe(dir, name) {
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return null;
  try { return await readFile(path.join(dir, name), "utf8"); } catch { return null; }
}

function json(res, data, status = 200) {
  const body = JSON.stringify(data);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}

function safeEqual(a, b) {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

async function handleApi(req, res, url) {
  const p = url.pathname;

  if (p === "/health") return json(res, { ok: true, service: "telvax-site" });

  if (p === "/api/status" && req.method === "GET") {
    return json(res, await getSnapshot());
  }

  if (p === "/api/benchmarks" && req.method === "GET") {
    const snap = await getSnapshot();
    const scale = url.searchParams.get("scale");
    let rows = snap.benchmarks.rows;
    if (scale) rows = rows.filter((r) => r.scale === scale);
    return json(res, { updatedAt: snap.updatedAt, tag: snap.benchmarks.tag, rows, parity: snap.benchmarks.parity, readme: snap.benchmarks.readme });
  }

  if (p === "/api/docs" && req.method === "GET") {
    const branch = url.searchParams.get("branch") || "main";
    const file = url.searchParams.get("file") || "README.md";
    if (!BRANCHES.includes(branch)) return json(res, { error: "unknown branch" }, 400);
    const snap = await getSnapshot();
    const known = snap.docsIndex[branch] ?? [];
    if (!known.includes(file)) return json(res, { error: "unknown document", available: known }, 400);
    const markdown = await getDoc(branch, file, known);
    return json(res, { branch, file, markdown });
  }

  if (p === "/api/refresh" && req.method === "POST") {
    const secret = process.env.REFRESH_SECRET;
    if (secret && !safeEqual(req.headers["x-refresh-secret"] || "", secret)) return json(res, { error: "unauthorized" }, 401);
    try {
      const snap = await refreshSnapshot();
      return json(res, { ok: true, updatedAt: snap.updatedAt });
    } catch (err) {
      console.error("[telvax-site] refresh failed:", err);
      return json(res, { ok: false, error: String(err) }, 502);
    }
  }

  if (p === "/api/webhook" && req.method === "POST") {
    const secret = process.env.GITHUB_WEBHOOK_SECRET;
    if (secret) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = Buffer.concat(chunks).toString("utf8");
      const sig = req.headers["x-hub-signature-256"] || "";
      const expected = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
      if (!safeEqual(sig, expected)) return json(res, { error: "bad signature" }, 401);
    }
    try {
      const snap = await refreshSnapshot();
      return json(res, { ok: true, event: req.headers["x-github-event"] || "unknown", updatedAt: snap.updatedAt });
    } catch (err) {
      console.error("[telvax-site] webhook refresh failed:", err);
      return json(res, { ok: false, error: String(err) }, 502);
    }
  }

  if (p === "/api/stream" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    let last = "";
    let closed = false;
    const send = async () => {
      if (closed) return;
      const snap = await getSnapshot();
      if (snap.updatedAt !== last) {
        last = snap.updatedAt;
        res.write(`data: ${JSON.stringify({ updatedAt: last, branches: snap.branches })}\n\n`);
      }
    };
    await send();
    const timer = setInterval(() => void send(), 15_000);
    req.on("close", () => { closed = true; clearInterval(timer); });
    return;
  }

  return json(res, { error: "not found" }, 404);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const p = url.pathname;

    if (p.startsWith("/api/") || p === "/health") return await handleApi(req, res, url);

    if (p.startsWith("/_runtime/")) {
      const name = p.slice("/_runtime/".length);
      const content = await readSafe(path.join(PUBLIC, "_runtime"), name);
      if (content) {
        res.writeHead(200, { "Content-Type": MIME[".js"] });
        return res.end(content);
      }
      return json(res, { error: "not found" }, 404);
    }

    if (p === "/icon.svg" || p === "/robots.txt") {
      const content = await readSafe(PUBLIC, p.slice(1));
      if (content) {
        res.writeHead(200, { "Content-Type": MIME[path.extname(p)] });
        return res.end(content);
      }
    }

    // Design components and artboards served directly (used by dc-import sibling fetch).
    if (/^\/Site[A-Za-z0-9-]*\.dc\.html$/.test(p)) {
      const content = await readSafe(p.startsWith("/Site-") ? PAGES : PUBLIC, p.slice(1));
      if (content) {
        res.writeHead(200, { "Content-Type": MIME[".html"] });
        return res.end(rewriteDesignHtml(content));
      }
    }

    if (ROUTES[p]) {
      const content = await readSafe(PAGES, ROUTES[p]);
      if (content) {
        res.writeHead(200, { "Content-Type": MIME[".html"] });
        return res.end(rewriteDesignHtml(content));
      }
    }

    json(res, { error: "not found" }, 404);
  } catch (err) {
    console.error("[telvax-site] request failed:", err);
    json(res, { error: "internal error" }, 500);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[telvax-site] listening on http://${HOST}:${PORT}`);
});
