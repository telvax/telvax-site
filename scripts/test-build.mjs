// Smoke tests for the static build: node scripts/test-build.mjs
import { readFile, readdir, access } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const OUT = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "_site");
let failed = 0;

function check(cond, msg) {
  if (!cond) { console.error("FAIL:", msg); failed++; }
}

async function read(rel) { return await readFile(path.join(OUT, rel), "utf8"); }

async function walk(dir = "", out = []) {
  for (const e of await readdir(path.join(OUT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) await walk(rel, out);
    else out.push(rel);
  }
  return out;
}

const files = await walk();
const htmlFiles = files.filter((f) => f.endsWith(".html"));
check(htmlFiles.includes("index.html"), "root index.html");
check(htmlFiles.includes("docs/index.html"), "docs catalog");
check(htmlFiles.includes("404.html"), "404.html");
check(files.includes("sitemap.xml"), "sitemap.xml");
check(files.includes("robots.txt"), "robots.txt");
check(files.includes("api/status.json"), "build-time status.json");
check(files.includes("_runtime/support.js"), "dc-runtime support.js");

const status = JSON.parse(await read("api/status.json"));
check(Array.isArray(status.releases), "status has releases array");

const manifest = JSON.parse(await read("build-manifest.json"));
check(manifest.docsPages >= 40, "documentation pages generated");

for (const f of htmlFiles) {
  const html = await read(f);
  check(!html.includes("telvax.github.io/telvax/"), `${f}: old docs URL`);
  check(!/href="Site-[A-Za-z-]+\.dc\.html"/.test(html), `${f}: unrewritten .dc.html link`);
}

for (const dir of ["", "linguagem", "benchmarks", "docs", "projeto", "baixar", "celular"]) {
  for (const comp of ["SiteHeader.dc.html", "SiteFooter.dc.html"]) {
    check(files.includes(path.join(dir, comp)), `component ${dir}/${comp}`);
  }
}

// Every internal docs link in generated HTML must resolve to a built page.
const seen = new Set();
for (const f of htmlFiles.filter((x) => x.endsWith("index.html"))) {
  const html = await read(f);
  for (const m of html.matchAll(/href="(\/docs\/[^"#?]*)"/g)) {
    const href = m[1];
    if (seen.has(href)) continue;
    seen.add(href);
    const target = path.join(OUT, href.replace(/^\//, ""), "index.html");
    await access(target).then(() => {}, () => { check(false, `broken internal link ${href} (from ${f})`); });
  }
}

if (failed) { console.error(`\n${failed} check(s) failed`); process.exit(1); }
console.log(`ok: ${htmlFiles.length} HTML pages, ${seen.size} internal docs links checked`);
