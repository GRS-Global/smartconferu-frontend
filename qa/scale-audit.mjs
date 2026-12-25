// Windows display-scaling audit: every route of src/app at the CSS viewports a 1920x1200 laptop gives at 100 / 125 / 150 % scaling
// (1920x1200, 1536x960, 1280x800) plus 1440x900 and 1366x768. Mock data only (see layout-lib.mjs).
//   NEXT_URL=http://localhost:3400 node scale-audit.mjs [--vp 1536x960,1280x800] [--route chair-slug,settings] [--workers 3] [--shots]
// Per route + viewport: page scrolls sideways (and what causes it), tables scrolling inside their box, controls whose text is cut off
// (scrollWidth > clientWidth with overflow hidden), tiny text (< 11 px), and the text-size spread. Candidates only: look at the screenshots.
// Output: out/scale/report.json, out/scale/REPORT.md, out/scale/<viewport>/<route>.png (with --shots)
import fs from "node:fs";
import path from "node:path";
import { launch, newCtx, open, assertMock, SLUG } from "./layout-lib.mjs";

const APP = path.resolve("../src/app");
function walk(dir, out = []) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out); else if (e.name === "page.tsx") out.push(p); } return out; }
const SAMPLE = { slug: SLUG, paper: "DSAI-1", variant: "b", id: "1", cert: "mock-cert", dist: "mock-dist", design: "mock-design", page: "demo-cfp", token: "demo-token", serial: "DEMO-0001", paperId: "1" };
const OVERRIDE = { "/author/[slug]/submissions/[paper]": `/author/${SLUG}/submissions/DSAI-77`, "/reviewer/[slug]/review/[paper]": "/reviewer/demo-nets-2026/review/NETS-121", "/author/[slug]": `/author/${SLUG}` };
function routes() {
  return walk(APP).map((f) => {
    const rel = path.relative(APP, path.dirname(f)).split(path.sep).filter((s) => !/^\(.*\)$/.test(s));
    const pattern = "/" + rel.join("/");
    const url = OVERRIDE[pattern] ?? pattern.replace(/\[([^\]]+)\]/g, (_, k) => SAMPLE[k] ?? "1");
    return { id: pattern === "/" ? "root" : pattern.slice(1).replace(/\[|\]/g, "").replace(/\//g, "-"), pattern, url };
  }).sort((a, b) => a.pattern.localeCompare(b.pattern));
}

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : (process.argv[i + 1] === undefined || process.argv[i + 1].startsWith("--") ? true : process.argv[i + 1]); };
const VPS = String(arg("vp", "1920x1200,1536x960,1280x800,1440x900,1366x768")).split(",").map((s) => s.split("x").map(Number));
const only = typeof arg("route", null) === "string" ? arg("route").split(",") : null;
const WORKERS = Number(arg("workers", 3));
const SHOTS = Boolean(arg("shots", false));
const OUT = path.resolve("out/scale"); fs.mkdirSync(OUT, { recursive: true });

function probe() {
  const vw = window.innerWidth, de = document.documentElement;
  const vis = (e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0; };
  const sel = (e) => (e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "")).slice(0, 70);
  // what makes the page scroll sideways
  let culprit = null;
  if (de.scrollWidth > vw + 1) {
    let best = 0;
    for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); if (r.width && r.right > vw + 1 && r.right > best && getComputedStyle(e).position !== "fixed") { best = r.right; culprit = { el: sel(e), right: Math.round(r.right), text: (e.innerText || "").trim().slice(0, 30) }; } }
  }
  // tables / boxes that scroll sideways inside themselves
  const inner = [];
  for (const e of document.querySelectorAll("div, section, table")) { if (!vis(e)) continue; const cs = getComputedStyle(e); if (/auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 200) inner.push({ el: sel(e), by: e.scrollWidth - e.clientWidth, w: e.clientWidth }); }
  // text cut off inside a control or a cell
  const cut = [];
  for (const e of document.querySelectorAll("button, a, th, td, label, [role=tab], [role=button], h1, h2, h3, span")) {
    if (e.closest(".sr-only")) continue;
    if (!vis(e)) continue; const cs = getComputedStyle(e);
    if (e.scrollWidth > e.clientWidth + 2 && /hidden|clip/.test(cs.overflowX) && cs.textOverflow !== "ellipsis" && e.clientWidth > 0 && e.children.length < 3) cut.push({ el: sel(e), text: (e.innerText || "").trim().slice(0, 30), by: e.scrollWidth - e.clientWidth });
    if (cut.length > 12) break;
  }
  // text sizes
  const sizes = {}; let tiny = 0, tinyEx = null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue; const p = n.parentElement; if (!p || !vis(p) || p.closest("script,style,noscript,svg")) continue;
    const fs = Math.round(parseFloat(getComputedStyle(p).fontSize) * 2) / 2; sizes[fs] = (sizes[fs] || 0) + n.textContent.trim().length;
    if (fs < 11) { tiny++; if (!tinyEx) tinyEx = { el: sel(p), px: fs, text: n.textContent.trim().slice(0, 24) }; }
  }
  const total = Object.values(sizes).reduce((a, b) => a + b, 0) || 1;
  let acc = 0, median = 0; for (const k of Object.keys(sizes).map(Number).sort((a, b) => a - b)) { acc += sizes[k]; if (acc >= total / 2) { median = k; break; } }
  const err = (document.body.innerText.match(/is not a function|Application error|This page could not be found|Something went wrong/i) || [])[0] || null;
  return { vw, sw: de.scrollWidth, sh: de.scrollHeight, ch: de.clientHeight, sideways: de.scrollWidth > vw + 1, culprit, inner: inner.slice(0, 6), cut: cut.slice(0, 8), tiny, tinyEx, median, err };
}

const all = routes().filter((r) => !only || only.some((o) => r.id.includes(o)));
const jobs = []; for (const r of all) for (const vp of VPS) jobs.push({ r, vp });
const results = [];
const browser = await launch(); await assertMock(browser);
let next = 0;
async function worker() {
  const ctxs = new Map();
  while (next < jobs.length) {
    const j = jobs[next++]; const key = j.vp.join("x");
    if (!ctxs.has(key)) ctxs.set(key, await newCtx(browser, { width: j.vp[0], height: j.vp[1] }, { pinned: false }));
    const ctx = ctxs.get(key); const page = await ctx.newPage();
    let m; try { await open(page, j.r.url, { settle: 1200 }); m = await page.evaluate(probe); if (SHOTS) { const d = path.join(OUT, key); fs.mkdirSync(d, { recursive: true }); await page.screenshot({ path: path.join(d, j.r.id + ".png") }); } } catch (e) { m = { failed: String(e).slice(0, 100) }; }
    await page.close().catch(() => {});
    results.push({ route: j.r.id, url: j.r.url, vp: key, ...m });
    if (results.length % 25 === 0) console.log(`${results.length}/${jobs.length}`);
  }
  for (const c of ctxs.values()) await c.close().catch(() => {});
}
await Promise.all(Array.from({ length: WORKERS }, worker));
await browser.close();
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(results, null, 1));

const by = (f) => results.filter(f);
let md = `# Scale audit (${new Date().toISOString().slice(0, 10)})\n\nRoutes: ${all.length}, viewports: ${VPS.map((v) => v.join("x")).join(", ")}\n\n`;
for (const vp of VPS.map((v) => v.join("x"))) {
  const rs = by((r) => r.vp === vp), side = rs.filter((r) => r.sideways), inn = rs.filter((r) => r.inner?.length), cut = rs.filter((r) => r.cut?.length), fail = rs.filter((r) => r.failed || r.err);
  const med = rs.map((r) => r.median).filter(Boolean).sort((a, b) => a - b);
  md += `## ${vp}\n- pages: ${rs.length}, page scrolls sideways: ${side.length}, tables scrolling inside a box: ${inn.length}, cut-off text: ${cut.length}, failed/errors: ${fail.length}, median text size (typical page): ${med[Math.floor(med.length / 2)] ?? "?"}px\n`;
  for (const r of side) md += `  - SIDEWAYS ${r.route}: scrollWidth ${r.sw} > ${r.vw}; ${r.culprit ? `${r.culprit.el} right=${r.culprit.right} "${r.culprit.text}"` : ""}\n`;
  for (const r of inn.slice(0, 40)) md += `  - inner-scroll ${r.route}: ${r.inner.map((i) => `${i.el} +${i.by}px`).join("; ")}\n`;
  for (const r of cut.slice(0, 40)) md += `  - cut ${r.route}: ${r.cut.slice(0, 3).map((i) => `${i.el} "${i.text}" +${i.by}`).join("; ")}\n`;
  for (const r of fail) md += `  - FAIL ${r.route}: ${r.failed || r.err}\n`;
  md += "\n";
}
fs.writeFileSync(path.join(OUT, "REPORT.md"), md);
console.log("done ->", path.join(OUT, "REPORT.md"));
