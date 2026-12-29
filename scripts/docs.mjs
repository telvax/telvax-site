// Builds the documentation pages of the unified static site from the Markdown
// that lives in telvax/telvax and its translation repositories.
import { marked } from "marked";

export const SITE_URL = "https://telvax.github.io/";
export const DOCS_REPO = "telvax/telvax";
export const LOCALES = {
  "pt-br": "telvax/docs-pt-br",
  es: "telvax/docs-es",
  "zh-cn": "telvax/docs-zh-cn",
};
export const LANG_LABELS = {
  en: "English",
  "pt-br": "Português (Brasil)",
  es: "Español",
  "zh-cn": "简体中文",
};

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";

// The catalog also drives /docs (Site-Docs.dc.html). Keep titles, paths and
// descriptions in sync with pages/Site-Docs.dc.html.
export const CATALOG = [
  { g: "Começar", t: "Instalar", d: "Requisitos, install completo ou lite, Docker e primeiro pipeline", p: "guide/install/" },
  { g: "Começar", t: "Tour da linguagem", d: "Tensores, tabelas, @endpoint, Result e testes, passo a passo", p: "guide/tour/" },
  { g: "Começar", t: "Casos de uso", d: "CSV, Parquet, SQL, ONNX, RAG e serving: receitas prontas para rodar", p: "guide/use-cases/" },
  { g: "Guias", t: "Colocar em produção", d: "Empacotar um modelo e publicar um @endpoint como binário único", p: "guide/deploy/" },
  { g: "Guias", t: "Rodar modelos prontos", d: "Carregar modelos ONNX, tokenizadores e fazer inferência em lote", p: "guide/models/" },
  { g: "Guias", t: "Imagens", d: "Pipeline de imagens para visão computacional e modelos prontos", p: "guide/images/" },
  { g: "Referência", t: "Biblioteca padrão", d: "A API de std.table, std.tensor, std.ml, std.onnx e std.text, com assinaturas", p: "reference/std/" },
  { g: "Referência", t: "Linha de comando", d: "check, run, schema, test, serve, profile e tvpm, com exemplos", p: "reference/cli/" },
  { g: "Referência", t: "Estabilidade da sintaxe", d: "A edição 2026 congelada e o que não muda no seu código de dados", p: "guide/stability/" },
  { g: "Referência", t: "O que a 1.0 promete", d: "O que se mantém em toda a série 1.x", p: "guide/compatibility/" },
  { g: "Projeto", t: "Status do projeto", d: "O que existe, como foi verificado e o que falta", p: "design/status/" },
];

const ROUTE_TO_FILE = Object.fromEntries(CATALOG.map((c) => [c.p, `docs/${c.p.replace(/\/$/, "")}.md`]));

function headers(token) {
  const h = {
    Accept: "application/vnd.github+json",
    "User-Agent": "telvax-site-build",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function gh(p, token) {
  const res = await fetch(`${API}${p}`, { headers: headers(token) });
  if (!res.ok) throw new Error(`GitHub ${p}: ${res.status}`);
  return await res.json();
}

async function raw(repo, ref, file) {
  const res = await fetch(`${RAW}/${repo}/${ref}/${file}`);
  return res.ok ? await res.text() : null;
}

// Fetches docs/**/*.md of a branch and returns file path -> markdown text.
export async function collectDocs(repo, ref, token) {
  const tree = await gh(`/repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`, token);
  const paths = (tree.tree || [])
    .filter((e) => e.type === "blob" && e.path.startsWith("docs/") && e.path.endsWith(".md"))
    .map((e) => e.path);
  const entries = await Promise.all(paths.map(async (p) => [p, await raw(repo, ref, p)]));
  return Object.fromEntries(entries.filter(([, text]) => text != null));
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function slug(s) {
  return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-") || "section";
}

export const ROOT_EXTRA = {
  "CHANGELOG.md": "whats-new/",
  "CONTRIBUTING.md": "about/contributing/",
  "SECURITY.md": "about/security/",
  "CODE_OF_CONDUCT.md": "about/code-of-conduct/",
};

// Rewrites links in Markdown so they point at the unified site instead of the
// old versioned Astro documentation.
function rewriteHref(href, { locale, docFile }) {
  if (!href || href.startsWith("#") || href.startsWith("mailto:")) return href;
  const hashAt = href.indexOf("#");
  const pathPart = hashAt >= 0 ? href.slice(0, hashAt) : href;
  const hash = hashAt >= 0 ? href.slice(hashAt) : "";
  const prefix = locale === "en" ? "/docs/" : `/docs/${locale}/`;

  const clean = pathPart.replace(/^https:\/\/telvax\.github\.io\/telvax\/?/, "/");
  if (clean.startsWith("/")) {
    // /1.1/guide/tour/, /dev/guide/tour/, /pt-br/guide/tour/
    let p = clean.replace(/^\/(?:\d+\.\d+|dev)\//, "/");
    const m = p.match(/^\/(pt-br|es|zh-cn)\/(.*)$/);
    if (m) return `/docs/${m[1]}/${m[2]}${hash}`;
    return `/docs/${p.replace(/^\//, "")}${hash}`;
  }
  const blob = pathPart.match(/^https:\/\/github\.com\/telvax\/telvax\/blob\/(?:main|develop)\/docs\/(.+\.md)$/);
  if (blob) {
    const route = ROOT_EXTRA[blob[1]] || blob[1].replace(/\.mdx?$/, "/");
    return `${prefix}${route}${hash}`;
  }
  if (!/^[a-z]+:/i.test(pathPart) && /\.mdx?$/i.test(pathPart)) {
    const dir = docFile.includes("/") ? docFile.slice(0, docFile.lastIndexOf("/")) : "";
    const parts = [...dir.split("/").filter(Boolean), ...pathPart.split("/")];
    const stack = [];
    for (const part of parts) {
      if (part === "." || part === "") continue;
      if (part === "..") stack.pop();
      else stack.push(part);
    }
    const joined = stack.join("/").replace(/^docs\//, "");
    const mapped = ROOT_EXTRA[joined] || joined.replace(/\.mdx?$/i, "/");
    return `${prefix}${mapped}${hash}`;
  }
  return href;
}

export function renderMarkdown(md, { locale = "en", docFile = "docs/guide/tour.md" } = {}) {
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const plain = text.replace(/<[^>]+>/g, "");
    return `<h${depth} id="${slug(plain)}">${text}</h${depth}>\n`;
  };
  renderer.link = function ({ href, title, tokens }) {
    const text = this.parser.parseInline(tokens);
    const url = rewriteHref(href, { locale, docFile });
    const t = title ? ` title="${escapeHtml(title)}"` : "";
    const ext = /^https?:\/\//.test(url) ? ' rel="noopener noreferrer"' : "";
    return `<a href="${escapeHtml(url)}"${t}${ext}>${text}</a>`;
  };
  const html = marked.parse(md, { renderer, gfm: true, breaks: false });
  return html.replaceAll("https://telvax.github.io/telvax/", `${SITE_URL}docs/`);
}

const ROUTES = {
  "Site-Home.dc.html": "/",
  "Site-Linguagem.dc.html": "/linguagem/",
  "Site-Benchmarks.dc.html": "/benchmarks/",
  "Site-Docs.dc.html": "/docs/",
  "Site-Projeto.dc.html": "/projeto/",
  "Site-Baixar.dc.html": "/baixar/",
  "Site-Celular.dc.html": "/celular/",
};

function extractTag(html, tag) {
  const start = html.indexOf(`<${tag}`);
  if (start < 0) return "";
  const end = html.indexOf(`</${tag}>`, start);
  return end < 0 ? "" : html.slice(start, end + tag.length + 3);
}

function staticChrome(source, { activeHref = "" } = {}) {
  const cleanLinks = (s) => {
    for (const [file, route] of Object.entries(ROUTES)) s = s.replaceAll(`href="${file}"`, `href="${route}"`);
    return s;
  };
  let header = cleanLinks(extractTag(source.header, "header"))
    .replace(/\s*aria-current="\{\{[^}]*\}\}"/g, "")
    .replace(/color: \{\{ col\.\w+ \}\}/g, "color: #EDEBE4");
  if (activeHref) {
    header = header.replace(/<a class="nl"[^>]*>/g, (tag) =>
      tag.includes(`href="${activeHref}"`)
        ? tag.replace(/>$/, ' aria-current="page">').replace("color: #EDEBE4", "color: #D7FF3F")
        : tag);
  }
  // The footer CTA has a copy button wired to the DC runtime; on static docs
  // pages we keep the command and a plain label.
  const footer = cleanLinks(extractTag(source.footer, "footer"))
    .replace(/<sc-if\b[^>]*>/g, "")
    .replace(/<\/sc-if>/g, "")
    .replace(/\s*onClick="\{\{[^}]*\}\}"/g, "")
    .replaceAll("{{ copyLabel }}", "Copiar");
  return { header, footer };
}

const DOCS_CSS = `
:root{--carbono:#0E0F11;--osso:#EDEBE4;--volt:#D7FF3F;--grafite:#1B1D21;--aco:#3A3D43;--nevoa:#9A9C96}
*{box-sizing:border-box}
body{margin:0;background:var(--carbono);color:var(--osso);font-family:'Space Grotesk','Helvetica Neue',Arial,sans-serif}
a{color:var(--volt)}a:hover{color:var(--osso)}
.docs{display:grid;grid-template-columns:280px minmax(0,1fr);gap:48px;max-width:1384px;margin:0 auto;padding:40px clamp(20px,5cqw,72px) 80px}
.side{position:sticky;top:24px;align-self:start;max-height:calc(100vh - 48px);overflow:auto;border-right:1px solid var(--aco);padding-right:24px}
.side h2{margin:24px 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:.12em;color:var(--nevoa)}
.side a{display:block;padding:6px 0;color:var(--osso);text-decoration:none;font-size:15px;line-height:1.3;border:0}
.side a:hover,.side a[aria-current="page"]{color:var(--volt)}
.langs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 20px}
.langs a{padding:6px 10px;border:1px solid var(--aco);color:var(--osso);text-decoration:none;font-size:13px;font-weight:700}
.langs a[aria-current="page"]{background:var(--volt);border-color:var(--volt);color:var(--carbono)}
.langs a.missing{color:var(--nevoa)}
article{min-width:0;max-width:860px}
article h1{font-size:clamp(36px,5cqw,60px);line-height:1;letter-spacing:-0.045em;margin:0 0 20px;text-wrap:balance}
article h2{font-size:28px;letter-spacing:-0.03em;margin:48px 0 14px;padding-top:16px;border-top:1px solid var(--aco)}
article h3{font-size:20px;margin:32px 0 10px}
article p,article li{font-size:17px;line-height:1.6;color:#D6D4CC}
article a{text-decoration:underline;text-underline-offset:3px}
article code{font-family:'JetBrains Mono',Menlo,monospace;font-size:.88em;background:var(--grafite);padding:2px 6px;border:1px solid var(--aco)}
article pre{background:var(--grafite);border:1px solid var(--aco);padding:18px 20px;overflow-x:auto}
article pre code{background:none;border:0;padding:0;font-size:14px;line-height:1.55;color:var(--osso)}
article blockquote{margin:24px 0;padding:12px 20px;border-left:3px solid var(--volt);background:var(--grafite)}
article table{border-collapse:collapse;width:100%;margin:24px 0;font-size:15px}
article th,article td{border:1px solid var(--aco);padding:10px 12px;text-align:left;vertical-align:top}
article th{background:var(--grafite);color:var(--volt)}
article img{max-width:100%}
.meta{font-size:14px;color:var(--nevoa);margin-bottom:24px;display:flex;flex-wrap:wrap;gap:12px 24px}
.notice{padding:14px 18px;border:1px solid var(--volt);background:var(--grafite);margin:0 0 28px;font-size:15px}
@media(max-width:900px){.docs{display:block}.side{position:static;max-height:none;border-right:0;border-bottom:1px solid var(--aco);padding:0 0 24px;margin-bottom:32px}}
`;

function sidebar(locale, currentPath) {
  const prefix = locale === "en" ? "/docs/" : `/docs/${locale}/`;
  const groups = [...new Set(CATALOG.map((c) => c.g))];
  const langs = ["en", ...Object.keys(LOCALES)];
  const langBar = `<nav class="langs" aria-label="Idioma">${langs.map((code) => {
    const on = code === locale;
    return `<a href="${code === "en" ? prefix : `/docs/${code}/`}"${on ? ' aria-current="page"' : ""}>${LANG_LABELS[code]}</a>`;
  }).join("")}</nav>`;
  const nav = groups.map((g) => `<h2>${escapeHtml(g)}</h2>` + CATALOG.filter((c) => c.g === g).map((c) =>
    `<a href="${prefix}${c.p}"${currentPath === c.p ? ' aria-current="page"' : ""}>${escapeHtml(c.t)}</a>`).join("")).join("");
  return `<aside class="side">${langBar}${nav}</aside>`;
}

export function docsPage({ title, body, chrome, locale, currentPath, sourceUrl, updatedAt, fallback = false }) {
  const prefix = locale === "en" ? "/docs/" : `/docs/${locale}/`;
  const notice = fallback
    ? `<p class="notice">Esta página ainda não foi traduzida — exibindo o original em inglês. <a href="https://github.com/telvax/${locale === "pt-br" ? "docs-pt-br" : locale === "es" ? "docs-es" : "docs-zh-cn"}">Contribua com a tradução</a>.</p>`
    : "";
  return `<!doctype html>
<html lang="${locale === "en" ? "en" : locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} — Telvax</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="canonical" href="${SITE_URL.replace(/\/$/, "")}${prefix}${currentPath}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&amp;family=JetBrains+Mono:wght@400;500;700&amp;display=swap">
<style>${DOCS_CSS}</style>
</head>
<body>
${chrome.header}
<div class="docs">
${sidebar(locale, currentPath)}
<main><article>
${notice}
<h1>${escapeHtml(title)}</h1>
<div class="meta"><span>Snapshot de ${escapeHtml(updatedAt.slice(0, 10))}</span><a href="${escapeHtml(sourceUrl)}">Editar no GitHub</a></div>
${body}
</article></main>
</div>
${chrome.footer}
</body>
</html>
`;
}

export { escapeHtml, staticChrome, ROUTES };
