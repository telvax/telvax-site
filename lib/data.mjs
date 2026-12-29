import { readFile, writeFile, mkdir, rename } from "fs/promises";
import os from "os";
import path from "path";

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";
const REPO = "telvax/telvax";
const BENCH = "telvax/telvax-benchmarks";
const BRANCHES = ["main", "pre-release", "develop"];
const CACHE_FILE = path.join(process.cwd(), "data", "cache.json");
const TTL_MS = Number(process.env.REFRESH_MS || 60_000);

let memory = null;
let inflight = null;

function headers() {
  const h = {
    Accept: "application/vnd.github+json",
    "User-Agent": "telvax-site",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function gh(p) {
  const res = await fetch(`${API}${p}`, { headers: headers(), cache: "no-store" });
  if (!res.ok) throw new Error(`GitHub ${p}: ${res.status}`);
  return await res.json();
}

async function raw(repo, ref, file) {
  const res = await fetch(`${RAW}/${repo}/${ref}/${file}`, { cache: "no-store" });
  return res.ok ? await res.text() : `# ${file}\n\n_Not available on ${ref}._`;
}

async function localText(p) {
  try { return await readFile(p, "utf8"); } catch { return null; }
}

function benchPaths() {
  const base = process.env.BENCH_REPO_DIR || path.join(process.env.HOME || os.homedir(), "telvax-benchmarks");
  return {
    summary: process.env.BENCH_SUMMARY_PATH || path.join(base, "results", "aggregated", "summary.json"),
    readme: path.join(base, "README.md"),
    parity: path.join(base, "docs", "parity.md"),
  };
}

async function docList(branch) {
  try {
    const tree = await gh(`/repos/${REPO}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    const docs = (tree.tree || [])
      .filter((e) => e.type === "blob" && e.path.endsWith(".md") && (e.path.startsWith("docs/") || ["README.md", "CHANGELOG.md"].includes(e.path)))
      .map((e) => e.path)
      .sort();
    if (docs.length) return docs;
  } catch {}
  return ["README.md", "docs/guide/tour.md", "docs/reference/std.md", "docs/reference/cli.md"];
}

async function branchStatus(name) {
  const [runs, cmp] = await Promise.all([
    gh(`/repos/${REPO}/actions/runs?branch=${encodeURIComponent(name)}&per_page=3`).catch(() => ({ workflow_runs: [] })),
    name === "main" ? Promise.resolve(null) : gh(`/repos/${REPO}/compare/main...${encodeURIComponent(name)}`).catch(() => null),
  ]);
  let commit = null;
  if (name === "main") {
    const c = await gh(`/repos/${REPO}/commits/main`).catch(() => null);
    if (c?.sha) commit = { sha: c.sha.slice(0, 8), message: c.commit.message.split("\n")[0], date: c.commit.committer.date, author: c.commit.author.name, url: c.html_url };
  } else {
    const c = await gh(`/repos/${REPO}/commits?sha=${encodeURIComponent(name)}&per_page=1`).catch(() => []);
    const first = (Array.isArray(c) ? c : (c?.commits ?? []))[0];
    if (first?.sha) commit = { sha: first.sha.slice(0, 8), message: first.commit.message.split("\n")[0], date: first.commit.committer.date, author: first.commit.author.name, url: first.html_url };
  }
  const run = (runs?.workflow_runs ?? [])[0];
  return {
    name,
    exists: Boolean(commit),
    commit,
    aheadOfMain: name === "main" ? 0 : (cmp?.ahead_by ?? null),
    behindMain: name === "main" ? 0 : (cmp?.behind_by ?? null),
    ci: run ? { status: run.status, conclusion: run.conclusion, url: run.html_url, updatedAt: run.updated_at } : null,
  };
}

export async function refreshSnapshot() {
  if (inflight) return inflight;
  inflight = (async () => {
    const bp = benchPaths();
    const [branches, docsLists, releases, search, rfcs, localSummary, localReadme, localParity] = await Promise.all([
      Promise.all(BRANCHES.map(branchStatus)),
      Promise.all(BRANCHES.map(docList)),
      gh(`/repos/${REPO}/releases?per_page=8`).catch(() => []),
      gh(`/search/issues?q=org:telvax+is:issue+is:open&per_page=100`).catch(() => ({ items: [] })),
      gh(`/repos/telvax/rfcs/pulls?state=open&per_page=100`).catch(() => []),
      localText(bp.summary),
      localText(bp.readme),
      localText(bp.parity),
    ]);
    const summaryText = localSummary ?? (await raw(BENCH, "main", "results/aggregated/summary.json"));
    const readme = localReadme ?? (await raw(BENCH, "main", "README.md"));
    const parity = localParity ?? (await raw(BENCH, "main", "docs/parity.md"));
    let rows = [];
    try { const parsed = JSON.parse(summaryText); if (Array.isArray(parsed)) rows = parsed; } catch {}
    const snap = {
      updatedAt: new Date().toISOString(),
      branches,
      releases: (releases || []).map((r) => ({ tag: r.tag_name, name: r.name, date: r.published_at, url: r.html_url, prerelease: r.prerelease })),
      issues: (search?.items ?? []).map((i) => ({ repo: i.repository?.name || 'telvax/telvax', number: i.number, title: i.title, url: i.html_url, labels: (i.labels || []).filter(Boolean).map((l) => l.name || ''), createdAt: i.created_at, updatedAt: i.updated_at })),
      rfcs: (rfcs || []).map((r) => ({ repo: "rfcs", number: r.number, title: r.title, url: r.html_url, labels: ["RFC"], createdAt: r.created_at, updatedAt: r.updated_at })),
      benchmarks: { rows, readme, parity, tag: "main" },
      docsIndex: { main: docsLists?.[0] ?? [], "pre-release": docsLists?.[1] ?? [], develop: docsLists?.[2] ?? [] },
    };
    memory = snap;
    try {
      await mkdir(path.dirname(CACHE_FILE), { recursive: true });
      const tmp = `${CACHE_FILE}.tmp`;
      await writeFile(tmp, JSON.stringify(snap));
      await rename(tmp, CACHE_FILE);
    } catch {}
    return snap;
  })().finally(() => { inflight = null; });
  return inflight;
}

export async function getSnapshot() {
  const cached = memory ?? await localText(CACHE_FILE).then((s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } });
  if (cached && Date.now() - Date.parse(cached.updatedAt) < TTL_MS) return cached;
  try {
    return await refreshSnapshot();
  } catch (err) {
    console.error("[telvax-site] refresh failed:", err);
    return cached ?? { updatedAt: new Date(0).toISOString(), branches: [], releases: [], issues: [], rfcs: [], benchmarks: { rows: [], readme: "", parity: "", tag: "main" }, docsIndex: { main: [], "pre-release": [], develop: [] } };
  }
}

export async function getDoc(branch, file, known) {
  if (!BRANCHES.includes(branch) || !known.includes(file)) return null;
  return raw(REPO, branch, file);
}

export { BRANCHES, REPO, BENCH };
