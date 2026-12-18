// Density audit: where a laptop at 125% display scaling (a 1536 x 740 CSS-px window) wastes space.
//   node density-audit.mjs [--vp 1536x740] [--route chair-slug,settings] [--workers 3]
// Per route: tables that scroll sideways (and by how much), table columns much wider than anything in them, switches / text larger than
// the usual size, and how far down the page the first content starts. Candidates only: look at the screenshot before changing anything.
// Mock data only (same server as responsive-audit.mjs). Output: out/density/report.json + out/density/REPORT.md + out/density/<route>.png
import fs from "node:fs";
import path from "node:path";
import { launch, newCtx, open, assertMock, SLUG } from "./layout-lib.mjs";

// every page.tsx under src/app (same table as responsive-audit.mjs, which runs its sweep when imported)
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

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const [W, H] = arg("vp", "1536x740").split("x").map(Number);
const only = arg("route", null)?.split(",");
const WORKERS = Number(arg("workers", 3));
const OUT = path.resolve("out/density"); fs.mkdirSync(OUT, { recursive: true });

function probe() {
  const R = Math.round;
  const vis = (e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0; };
  const label = (e) => (e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30);
  // width actually used by a cell's content (union of its descendant boxes that hold text or are controls)
  const used = (cell) => {
    let l = Infinity, r = -Infinity;
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const b of rg.getClientRects()) { if (b.width < 1) continue; l = Math.min(l, b.left); r = Math.max(r, b.right); } }
    for (const e of cell.querySelectorAll("svg, img, input, select, button, [role=switch]")) { if (!vis(e)) continue; const b = e.getBoundingClientRect(); // a control stretched to the cell (w-full) says nothing about the content
      if ((e.tagName === "INPUT" || e.tagName === "SELECT") && b.width > cell.clientWidth * 0.8) continue; l = Math.min(l, b.left); r = Math.max(r, b.right); }
    return r > l ? r - l : 0;
  };
  const out = { scrollers: [], cols: [], switches: [], bigText: [], firstContent: null, h1: (document.querySelector("h1")?.innerText || "").slice(0, 50) };
  for (const t of document.querySelectorAll("table")) {
    if (!vis(t) || t.closest("[role=dialog]")) continue;
    for (let p = t.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/auto|scroll/.test(cs.overflowX)) { if (p.scrollWidth > p.clientWidth + 4) out.scrollers.push({ box: R(p.clientWidth), content: R(p.scrollWidth), hidden: R(p.scrollWidth - p.clientWidth), cols: t.rows[0]?.cells.length }); break; }
    }
    const head = t.tHead?.rows[t.tHead.rows.length - 1] || t.rows[0]; if (!head) continue;
    const body = [...(t.tBodies[0]?.rows || [])].filter((r) => r.cells.length === head.cells.length).slice(0, 25);
    if (body.length < 2) continue;
    [...head.cells].forEach((th, i) => {
      const w = th.getBoundingClientRect().width; if (w < 90) return;
      const cs = getComputedStyle(body[0].cells[i]); const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const max = Math.max(...body.map((r) => used(r.cells[i])));
      const avail = w - pad;
      if (max < avail * 0.55 && avail - max > 50) out.cols.push({ col: (th.innerText || "").split("\n")[0].trim().slice(0, 24) || `#${i + 1}`, width: R(w), content: R(max), spare: R(avail - max) });
    });
  }
  const sw = new Map();
  for (const s of document.querySelectorAll("[role=switch]")) { if (!vis(s)) continue; const b = s.getBoundingClientRect(); if (b.width <= 44 && b.height <= 24) continue; const k = R(b.width) + "x" + R(b.height); if (!sw.has(k)) sw.set(k, { w: R(b.width), h: R(b.height), n: 0, name: label(s) }); sw.get(k).n++; }
  out.switches = [...sw.values()];
  const main = document.querySelector("main") || document.body;
  const seen = new Map();
  for (const e of main.querySelectorAll("p, span, div, label, li, td, a, button")) {
    if (e.closest("h1,h2,h3,[role=dialog],svg") || !vis(e)) continue;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2)) continue;
    const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 16) continue;
    const k = `${fs}px ${getComputedStyle(e).fontWeight}`; const t = label(e);
    if (!seen.has(k)) seen.set(k, { size: k, n: 0, sample: t }); seen.get(k).n++;
  }
  out.bigText = [...seen.values()];
  const h1 = document.querySelector("main h1, h1");
  if (h1) out.firstContent = R(h1.getBoundingClientRect().top + window.scrollY);
  return out;
}

const browser = await launch();
await assertMock(browser);
const list = routes().filter((r) => !only || only.some((o) => r.id.includes(o)));
const results = [];
let next = 0;
async function worker() {
  const ctx = await newCtx(browser, { width: W, height: H }, { touch: false });
  while (next < list.length) {
    const r = list[next++]; const page = await ctx.newPage();
    try {
      await open(page, r.url, { settle: 1500 });
      const m = await page.evaluate(probe);
      await page.screenshot({ path: path.join(OUT, `${r.id}.png`) });
      results.push({ id: r.id, url: r.url, final: page.url().replace(/^https?:\/\/[^/]+/, ""), ...m });
      const flags = [m.scrollers.length && `scrolls ${m.scrollers.map((s) => s.hidden).join("/")}px`, m.cols.length && `${m.cols.length} loose cols`, m.switches.length && `${m.switches.length} big switches`, m.bigText.length && "big text"].filter(Boolean);
      console.log(r.id.padEnd(58), flags.join("; ") || "ok");
    } catch (e) { results.push({ id: r.id, error: String(e).slice(0, 200) }); console.log(r.id, "ERROR", String(e).slice(0, 100)); }
    await page.close();
  }
  await ctx.close();
}
await Promise.all(Array.from({ length: WORKERS }, worker));
await browser.close();
results.sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ vp: `${W}x${H}`, results }, null, 2));
const md = [`# Density audit ${W}x${H}`, ""];
for (const r of results) {
  if (r.error) { md.push(`## ${r.id}\nERROR ${r.error}\n`); continue; }
  const lines = [];
  for (const s of r.scrollers) lines.push(`- table scrolls sideways: ${s.hidden}px hidden (box ${s.box}, content ${s.content}, ${s.cols} cols)`);
  for (const c of r.cols) lines.push(`- column "${c.col}": ${c.width}px wide, content ${c.content}px (${c.spare}px spare)`);
  for (const s of r.switches) lines.push(`- switch ${s.w}x${s.h} x${s.n} e.g. "${s.name}"`);
  for (const t of r.bigText) lines.push(`- text ${t.size} x${t.n} e.g. "${t.sample}"`);
  if (lines.length) md.push(`## ${r.id}  (${r.final})`, ...lines, "");
}
fs.writeFileSync(path.join(OUT, "REPORT.md"), md.join("\n"));
console.log("wrote", path.join(OUT, "REPORT.md"));
