// Builds the unified static site published at https://telvax.github.io/.
// Sources: the brand book pages of this repository, the Markdown docs of
// telvax/telvax and its translation repositories, and a build-time snapshot
// of the GitHub status API (used by the release cards on /baixar/).
import { mkdir, readFile, writeFile, copyFile, rm } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { refreshSnapshot } from "../lib/data.mjs";
import { docsPage, escapeHtml, renderMarkdown, staticChrome, LOCALES, DOCS_REPO, ROOT_EXTRA, SITE_URL, ROUTES } from "./docs.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = process.argv.includes("--out")
  ? path.resolve(process.argv[process.argv.indexOf("--out") + 1])
  : path.join(ROOT, "_site");
const TOKEN = process.env.GITHUB_TOKEN || process.env.PACKAGES_TOKEN || "";
// Optional per-repo ref overrides, used by translation PR checks to build the site against
// the exact commit under review: {"telvax/docs-pt-br": "<sha>"}.
const DOC_REFS = (() => {
  try { return JSON.parse(process.env.TELVAX_DOCS_REFS || "{}"); } catch { return {}; }
})();

async function write(rel, content) {
  const dest = path.join(OUT, rel);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, content);
}

async function read(rel) {
  return await readFile(path.join(ROOT, rel), "utf8");
}

function transformDcPage(html) {
  let out = html.replaceAll('src="./_runtime/', 'src="/_runtime/');
  for (const [file, route] of Object.entries(ROUTES)) {
    out = out.replaceAll(`href="${file}"`, `href="${route}"`);
  }
  out = out.replaceAll("fetch('/api/status', { cache: 'no-store' })", "fetch('/api/status.json', { cache: 'no-store' })");
  out = out.replaceAll("https://telvax.github.io/telvax/", "/docs/");
  return out;
}

function titleOf(md, fallback) {
  const m = md.match(/^#\s+(.+)$/m);
  return m ? m[1].replace(/[*_`]/g, "").trim() : fallback;
}

function normalizeSources(files, repo, isLocale = false) {
  const out = {};
  for (const [file, text] of Object.entries(files)) {
    if (file === "docs/README.md" || (isLocale && !file.startsWith("docs/"))) continue;
    if (file === "docs/site/index.mdx") {
      out[""] = { text: text.replace(/^---[\s\S]*?---\s*/, ""), file, repo };
    } else if (file.startsWith("docs/")) {
      const rel = file.slice("docs/".length).replace(/\.mdx?$/, "/");
      out[rel] = { text, file, repo };
    } else if (!isLocale && ROOT_EXTRA[file]) {
      out[ROOT_EXTRA[file]] = { text, file, repo };
    }
  }
  return out;
}

async function ghJson(p) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://api.github.com${p}`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "telvax-site-build", ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) },
    });
    if (res.ok) return await res.json();
    if (res.status === 403 || res.status === 429) {
      const wait = Number(res.headers.get("retry-after") || 0) * 1000 || (attempt + 1) * 3000;
      console.warn(`[build] GitHub ${res.status} on ${p}; retrying in ${wait}ms`);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    throw new Error(`GitHub ${p}: ${res.status}`);
  }
  throw new Error(`GitHub ${p}: rate limited after retries`);
}

async function fetchRepoDocs(repo, isLocale = false) {
  const ref = DOC_REFS[repo] || "main";
  const tree = await ghJson(`/repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
  const mdPaths = (tree.tree || [])
    .filter((e) => e.type === "blob" && /\.(md|mdx)$/.test(e.path) && (e.path.startsWith("docs/") || (!isLocale && ROOT_EXTRA[e.path])))
    .map((e) => e.path);
  const texts = await Promise.all(mdPaths.map(async (p) => {
    const r = await fetch(`https://raw.githubusercontent.com/${repo}/${encodeURIComponent(ref)}/${p}`);
    return [p, r.ok ? await r.text() : null];
  }));
  return normalizeSources(Object.fromEntries(texts.filter(([, t]) => t != null)), repo, isLocale);
}

async function main() {
  const started = Date.now();
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  const chrome = {
    header: await read("public/SiteHeader.dc.html"),
    footer: await read("public/SiteFooter.dc.html"),
  };
  const chromeFor = (activeHref) => staticChrome(chrome, { activeHref });

  // 1. Brand book landing pages, at clean routes and as .dc.html siblings.
  const landingFiles = await Promise.all(
    Object.keys(ROUTES).map(async (file) => [file, transformDcPage(await read(`pages/${file}`))])
  );
  const componentFiles = [
    ...landingFiles,
    ["SiteHeader.dc.html", transformDcPage(chrome.header)],
    ["SiteFooter.dc.html", transformDcPage(chrome.footer)],
  ];
  for (const [file, html] of landingFiles) {
    const route = ROUTES[file];
    await write(route === "/" ? "index.html" : `${route.replace(/^\//, "")}index.html`, html);
  }
  // The dc-runtime fetches components relative to the current page URL.
  for (const dir of new Set(["", ...Object.values(ROUTES).filter((r) => r !== "/").map((r) => r.replace(/^\//, ""))])) {
    for (const [file, html] of componentFiles) {
      await write(path.join(dir, file), html);
    }
  }
  await mkdir(path.join(OUT, "_runtime"), { recursive: true });
  for (const name of ["react.js", "react-dom.js", "support.js"]) {
    await copyFile(path.join(ROOT, "public/_runtime", name), path.join(OUT, "_runtime", name));
  }
  for (const name of ["icon.svg", "robots.txt"]) {
    await write(name, await read(`public/${name}`));
  }

  // 2. Build-time status snapshot (releases for /baixar/, branch info, etc.).
  let snapshot;
  try {
    snapshot = await refreshSnapshot();
  } catch (err) {
    console.warn("[build] status snapshot failed:", String(err));
    snapshot = { updatedAt: new Date().toISOString(), releases: [], branches: [], issues: [], rfcs: [], benchmarks: { rows: [], readme: "", parity: "", tag: "main" }, docsIndex: {} };
  }
  await write("api/status.json", JSON.stringify(snapshot));
  await write("api/benchmarks.json", JSON.stringify({ updatedAt: snapshot.updatedAt, ...(snapshot.benchmarks || {}) }));
  await write("api/docs-index.json", JSON.stringify({ updatedAt: snapshot.updatedAt, docsIndex: snapshot.docsIndex || {} }));

  // 3. Documentation pages from all four repositories.
  const [enDocs, ...localeDocs] = await Promise.all([
    fetchRepoDocs(DOCS_REPO, false),
    ...Object.values(LOCALES).map((repo) => fetchRepoDocs(repo, true)),
  ]);
  const updatedAt = new Date().toISOString();
  let docsCount = 0;

  const renderOne = async ({ locale, route, source, fallback = false }) => {
    const title = titleOf(source.text, route ? route.replace(/\/$/, "").split("/").pop() : "Documentação");
    const docFile = source.file.replace(/^docs\//, "");
    const body = renderMarkdown(source.text.replace(/^# [^\n]+\n/m, ""), { locale, docFile });
    const page = docsPage({
      title,
      body,
      chrome: chromeFor("/docs/"),
      locale,
      currentPath: route,
      sourceUrl: `https://github.com/${source.repo}/blob/main/${source.file}`,
      updatedAt,
      fallback,
    });
    await write(`docs/${locale === "en" ? "" : `${locale}/`}${route}index.html`, page);
    docsCount++;
  };

  await Promise.all(Object.entries(enDocs)
    .filter(([route]) => route !== "")
    .map(([route, source]) => renderOne({ locale: "en", route, source })));

  for (const [locale, files] of Object.entries(LOCALES).map(([code], i) => [code, localeDocs[i]])) {
    await Promise.all(Object.entries(files).map(([route, source]) =>
      renderOne({ locale, route, source })));
    await Promise.all(Object.entries(enDocs)
      .filter(([route]) => !files[route])
      .map(([route, source]) => renderOne({ locale, route, source, fallback: true })));
  }

  // 4. 404, sitemap and build report.
  await write("404.html", `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Página não encontrada — Telvax</title><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&amp;display=swap"><style>body{margin:0;background:#0E0F11;color:#EDEBE4;font-family:'Space Grotesk',sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px}main{max-width:640px}a{color:#D7FF3F}code{font-family:monospace;background:#1B1D21;padding:2px 6px}</style></head><body><main><h1>Esta página mudou de lugar.</h1><p>O site unificado da Telvax agora vive em <a href="${SITE_URL}">telvax.github.io</a>, com a documentação sob <a href="/docs/">/docs/</a>.</p><p><a href="/">Ir para o início</a> · <a href="/docs/">Abrir a documentação</a></p></main></body></html>\n`);

  const allHtml = [];
  const walk = async (dir) => {
    for (const e of await (await import("fs/promises")).readdir(path.join(OUT, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) await walk(rel);
      else if (e.name.endsWith(".html") && !e.name.endsWith(".dc.html")) allHtml.push("/" + rel.replace(/index\.html$/, ""));
    }
  };
  await walk("");
  await write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allHtml.map((u) => `  <url><loc>${SITE_URL.replace(/\/$/, "")}${escapeHtml(u)}</loc></url>`).join("\n")}\n</urlset>\n`);
  await write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`);
  await write("build-manifest.json", JSON.stringify({ builtAt: updatedAt, siteUrl: SITE_URL, landingPages: Object.keys(ROUTES).length, docsPages: docsCount, htmlPages: allHtml.length, releases: (snapshot.releases || []).length, docsRefs: DOC_REFS, elapsedMs: Date.now() - started }, null, 2));

  console.log(`[build] ${allHtml.length} pages (${docsCount} docs) -> ${OUT}`);
}

main().catch((err) => { console.error("[build] failed:", err); process.exit(1); });
