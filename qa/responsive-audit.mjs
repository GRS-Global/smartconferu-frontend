// Responsive audit of EVERY route in src/app, at nine viewports (CSS px), on mock data only.
process.on("unhandledRejection", (e) => console.log("unhandled:", String(e).slice(0, 120)));
//
//   node responsive-audit.mjs                       all routes x all viewports (about 1,000 page loads; use --workers 3)
//   node responsive-audit.mjs --vp 390x844,844x390  only some viewports
//   node responsive-audit.mjs --route chair-slug     only routes whose id contains this text (comma list)
//   node responsive-audit.mjs --resume               continue a crashed or stopped sweep (skips route+viewport pairs already in out/responsive/results.ndjson)
//   node responsive-audit.mjs --list                print the route table and exit
//   node responsive-audit.mjs --menus               open the common menus and dialogs at 390x844 and 844x390 (instead of the page sweep)
//   node responsive-audit.mjs --sheets [--src out/real]              build contact sheets (out/responsive/sheets/*.png) from the screenshots of the last run
//
// Server (mock data, no .env edits):  NEXT_PUBLIC_DATA_SOURCE=mock NEXT_PUBLIC_PROTOTYPE_URL=http://localhost:5180 npx next dev -p 3100
// Results: out/responsive/report.json, out/responsive/REPORT.md, screenshots out/responsive/<viewport>/<route>.png
// Automated checks find candidates only; look at the screenshots (the sheets make that practical).
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { launch, newCtx, open, SLUG, BASE, assertMock } from "./layout-lib.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : (process.argv[i + 1] === undefined || process.argv[i + 1].startsWith("--") ? true : process.argv[i + 1]); };
const OUT = path.resolve("out/responsive"); fs.mkdirSync(OUT, { recursive: true });

export const VIEWPORTS = [
  ["360x740", 360, 740], ["390x844", 390, 844], ["844x390", 844, 390], ["768x1024", 768, 1024], ["1024x768", 1024, 768],
  ["1280x600", 1280, 600], ["1536x740", 1536, 740], ["1920x950", 1920, 950], ["2560x1300", 2560, 1300],
].map(([name, w, h]) => ({ name, w, h }));

// ---------- routes: every page.tsx under src/app ----------
const APP = path.resolve("../src/app");
function walk(dir, out = []) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out); else if (e.name === "page.tsx") out.push(p); } return out; }
const SAMPLE = { slug: SLUG, paper: "DSAI-1", variant: "b", id: "1", cert: "mock-cert", dist: "mock-dist", design: "mock-design", page: "demo-cfp", token: "demo-token", serial: "DEMO-0001", paperId: "1" };
// the author's own paper uses an author label, the reviewer's review form needs a paper that has a reviewer mock
const OVERRIDE = { "/author/[slug]/submissions/[paper]": `/author/${SLUG}/submissions/DSAI-77`, "/reviewer/[slug]/review/[paper]": "/reviewer/demo-nets-2026/review/NETS-121", "/author/[slug]": `/author/${SLUG}` };
export function routes() {
  const list = walk(APP).map((f) => {
    const rel = path.relative(APP, path.dirname(f)).split(path.sep).filter((s) => !/^\(.*\)$/.test(s));
    const pattern = "/" + rel.join("/");
    let url = OVERRIDE[pattern] ?? pattern.replace(/\[([^\]]+)\]/g, (_, k) => SAMPLE[k] ?? "1");
    // (public)/author/[slug] and (app)/author/[slug]/... share a prefix: the public profile is the one without a sub-path
    const id = (pattern === "/" ? "root" : pattern.slice(1).replace(/\[|\]/g, "").replace(/\//g, "-")) + (OVERRIDE[pattern] ? "" : "");
    return { id, pattern, url, group: rel[0] ?? "root" };
  });
  list.sort((a, b) => a.pattern.localeCompare(b.pattern));
  // the root route "/" has an empty folder name; make sure it exists
  return list;
}

/* ---------- checks run inside the page ---------- */
function auditPage({ phone }) {
  const vw = window.innerWidth, vh = window.innerHeight;
  const R = (n) => Math.round(n * 10) / 10;
  const sel = (e) => { let s = e.tagName.toLowerCase(); if (e.id) s += "#" + e.id; const c = (typeof e.className === "string" ? e.className : "").trim().split(/\s+/).filter(Boolean).slice(0, 3).join("."); if (c) s += "." + c; const t = (e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 28); return s.slice(0, 70) + (t ? ` "${t}"` : ""); };
  const visible = (e) => { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const scrollerOf = (e) => { for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (/auto|scroll/.test(o)) return p; if (/hidden|clip/.test(o) && p.getBoundingClientRect().right <= vw + 1) return p; } return null; };
  const fixedAncestor = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") return p; return null; };
  const de = document.documentElement;
  const out = { vw, vh, scrollW: de.scrollWidth, overflowX: de.scrollWidth > vw + 1, culprits: [], cut: [], tables: [], squeezed: [], overlaps: [], small: [], tiny: [], fixedBlockers: [], blank: false, errText: null, h1: (document.querySelector("h1")?.innerText || "").slice(0, 60) };
  const all = [...document.querySelectorAll("body *")].filter((e) => !e.closest("svg") || e.tagName === "svg");
  // 1. things that stick out of the viewport sideways and are not inside their own scroll area
  const seen = new Set();
  for (const e of all) {
    if (!visible(e) || fixedAncestor(e)?.getAttribute("role") === "dialog") continue;
    const r = e.getBoundingClientRect();
    if (r.right > vw + 1.5 || r.left < -1.5) {
      if (scrollerOf(e)) continue; // inside a scrolling area (or a clipped box that ends inside the page): fine
      if (e.closest("[data-nextjs-toast], nextjs-portal")) continue;
      if (getComputedStyle(e).position === "fixed" && r.left >= -1.5 && r.right <= vw + 1.5) continue;
      const key = sel(e); if (seen.has(key)) continue; seen.add(key);
      // only the outermost offender: skip when the parent already sticks out the same way
      const par = e.parentElement; if (par && par !== document.body) { const pr = par.getBoundingClientRect(); if ((pr.right > vw + 1.5 || pr.left < -1.5) && !scrollerOf(par)) continue; }
      out.culprits.push({ el: sel(e), left: R(r.left), right: R(r.right), w: R(r.width) });
    }
  }
  out.culprits = out.culprits.slice(0, 5);
  // 2. text cut off: a box that clips its content (overflow hidden, not an ellipsis, not a scroll area)
  for (const e of all) {
    const cs = getComputedStyle(e);
    if (!/hidden|clip/.test(cs.overflowX + cs.overflowY) || !visible(e)) continue;
    if (cs.textOverflow === "ellipsis" || /ellipsis/.test(cs.textOverflow)) continue;
    if (e.classList.contains("odo-col") || e.closest(".odo-col") || e.classList.contains("hd-shine") || e === document.body || e.tagName === "TEXTAREA" || e.tagName === "INPUT" || e.tagName === "SELECT") continue;
    const txt = (e.innerText || "").trim(); if (txt.length < 3) continue;
    if (cs.webkitLineClamp && cs.webkitLineClamp !== "none") continue;
    const dx = e.scrollWidth - e.clientWidth, dy = e.scrollHeight - e.clientHeight;
    if ((dx > 4 && /hidden|clip/.test(cs.overflowX)) || (dy > 4 && /hidden|clip/.test(cs.overflowY) && e.clientHeight > 0 && cs.overflowY !== "visible")) {
      // a collapse animation / zero-height accordion is not a fault
      if (e.clientHeight < 2 || e.clientWidth < 2) continue;
      out.cut.push({ el: sel(e), clientW: e.clientWidth, scrollW: e.scrollWidth, clientH: e.clientHeight, scrollH: e.scrollHeight });
    }
  }
  out.cut = out.cut.slice(0, 6);
  // 3. wide tables that are not inside their own scroll area
  for (const t of document.querySelectorAll("table")) {
    if (!visible(t)) continue; const r = t.getBoundingClientRect(); const sc = scrollerOf(t);
    if (!sc && (r.right > vw + 1.5 || t.scrollWidth > vw + 1.5)) out.tables.push({ el: sel(t), w: R(Math.max(r.width, t.scrollWidth)), vw });
    else if (sc && t.scrollWidth > sc.clientWidth + 2 && getComputedStyle(sc).overflowX === "hidden") out.tables.push({ el: sel(t), w: R(t.scrollWidth), clippedBy: sel(sc) });
  }
  // 4. text squeezed to a narrow column (one or two words per line over many lines)
  for (const e of all) {
    if (e.children.length > 0 && ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 8)) continue;
    const txt = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    if (txt.length < 14 || !visible(e)) continue;
    const r = e.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3;
    if (r.width < 90 && r.height / lh >= 4) out.squeezed.push({ el: sel(e), w: R(r.width), lines: Math.round(r.height / lh) });
    const fs = parseFloat(getComputedStyle(e).fontSize); if (phone && fs < 10.5 && txt.length > 3 && r.width > 0) out.tiny.push({ el: sel(e), fontSize: fs });
  }
  out.squeezed = out.squeezed.slice(0, 5); out.tiny = out.tiny.slice(0, 4);
  // 5. buttons and links that overlap each other, or sit under something else, or are out of reach sideways
  const inter = all.filter((e) => /^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName) || e.getAttribute("role") === "button").filter(visible).filter((e) => !(e.tagName === "INPUT" && /hidden|checkbox|radio/.test(e.type)));
  const rects = inter.slice(0, 350).map((e) => [e, e.getBoundingClientRect()]);
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const [a, ra] = rects[i], [b, rb] = rects[j];
    if (a.contains(b) || b.contains(a)) continue;
    if (a.parentElement === b.parentElement && (a.tagName === "INPUT" || b.tagName === "INPUT")) continue; // a show-password toggle inside its field
    if (a.tagName === "A" && b.tagName === "A" && a.closest("p, li") && a.closest("p, li") === b.closest("p, li")) continue; // two inline links that wrap
    if (a.closest("label") && a.closest("label") === b.closest("label")) continue;
    const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ix > 4 && iy > 4 && ix * iy > 0.3 * Math.min(ra.width * ra.height, rb.width * rb.height)) {
      if (fixedAncestor(a) !== fixedAncestor(b)) continue; // a sticky bar over the page is checked below
      out.overlaps.push({ a: sel(a), b: sel(b), area: R(ix * iy) });
    }
  }
  out.overlaps = out.overlaps.slice(0, 5);
  for (const [e, r] of rects) {
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx >= 0 && cx <= vw && cy >= 0 && cy <= vh) {
      const top = document.elementFromPoint(cx, cy);
      if (top && top !== e && !e.contains(top) && !top.contains(e) && !(top.closest("label") && top.closest("label").contains(e))) {
        const blocker = fixedAncestor(top);
        out.fixedBlockers.push({ el: sel(e), under: sel(top), fixed: !!blocker });
      }
    }
    if (!scrollerOf(e) && (r.right < 4 || r.left > vw - 4) && !fixedAncestor(e)) out.overlaps.push({ a: sel(e), b: "outside the viewport", area: 0 });
    // 6. tap targets on phones
    if (phone && (r.width < 24 || r.height < 24) && cy >= 0) {
      const inText = e.tagName === "A" && e.closest("p, li, td") && (e.closest("p, li, td").innerText || "").length > (e.innerText || "").length + 8;
      // The enlarged tap area is an ::after box (position:absolute, at least 24 px): count it as the target size.
      const af = getComputedStyle(e, "::after"); const afOk = af.content !== "none" && af.position === "absolute" && parseFloat(af.width) >= 24 && parseFloat(af.height) >= 24;
      if (!inText && r.width > 0 && !afOk) out.small.push({ el: sel(e), w: R(r.width), h: R(r.height) });
    }
  }
  out.fixedBlockers = out.fixedBlockers.slice(0, 6); out.small = out.small.slice(0, 8); out.smallCount = out.small.length;
  out.interactive = inter.length; out.pageH = de.scrollHeight;
  // page said something wrong?
  const body = document.body.innerText || "";
  out.blank = body.trim().length < 30;
  out.errText = (body.match(/This page could not be found|Application error|is not a function|Unhandled Runtime Error|Something went wrong|not available in mock|Cannot read properties/i) || [])[0] || null;
  out.bodyHead = body.trim().replace(/\s+/g, " ").slice(0, 90);
  return out;
}

const verdict = (r) => {
  const p = [];
  if (r.err) return ["broken: " + r.err];
  if (r.overflowX) p.push("page scrolls sideways " + r.scrollW + ">" + r.vw);
  if (r.culprits?.length && !r.overflowX) p.push("content past the edge (hidden by clip)");
  if (r.tables?.length) p.push("table outside a scroll area");
  if (r.cut?.length) p.push("clipped content");
  if (r.squeezed?.length) p.push("squeezed text");
  if (r.overlaps?.length) p.push("overlapping/out-of-reach controls");
  if (r.fixedBlockers?.length) p.push("covered controls");
  if (r.smallCount > 0) p.push("small tap targets " + r.smallCount);
  return p;
};

/* ---------- sweep ---------- */
async function sweep() {
  const rs = routes();
  if (arg("list", false) === true) { rs.forEach((r) => console.log(r.id.padEnd(60), r.url)); console.log(rs.length, "routes"); return; }
  const wantR = arg("route", false) && String(arg("route")).split(",");
  const wantV = arg("vp", false) && String(arg("vp")).split(",");
  const vps = VIEWPORTS.filter((v) => !wantV || wantV.includes(v.name));
  const list = rs.filter((r) => !wantR || wantR.some((w) => r.id.includes(w)));
  const workers = Number(arg("workers", 3));
  const browser = await launch(); await assertMock(browser);
  const NDJ = path.join(OUT, "results.ndjson"); const prior = fs.existsSync(NDJ) && arg("resume", false) === true ? fs.readFileSync(NDJ, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []; if (!prior.length && fs.existsSync(NDJ)) fs.unlinkSync(NDJ);
  const done = new Set(prior.map((r) => r.vp + "|" + r.id)); const results = [...prior]; const jobs = []; for (const v of vps) jobs.push(v);
  let next = 0;
  const pinned = arg("pinned", false) === true;
  async function worker(w) {
    while (next < jobs.length) {
      const vp = jobs[next++];
      const phone = vp.w <= 900 || vp.h <= 420;
      const ctx = await newCtx(browser, { width: vp.w, height: vp.h }, { pinned, touch: phone });
      const page = await ctx.newPage(); const errs = [];
      page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 100)));
      fs.mkdirSync(path.join(OUT, vp.name), { recursive: true });
      for (const r of list) {
        if (done.has(vp.name + "|" + r.id)) continue;
        let m = null, status = null;
        for (let attempt = 0; attempt < 2; attempt++) { // someone may be editing code (hot reload): retry odd results once
          errs.length = 0;
          try {
            const resp = await open(page, r.url, { settle: 1200 }); status = resp?.status?.() ?? null;
            m = await page.evaluate(auditPage, { phone });
            if (!(m.blank || m.errText) || attempt) break;
          } catch (e) { m = { err: String(e).slice(0, 160) }; }
        }
        // a redirect away from the route is recorded, not hidden
        const finalPath = new URL(page.url()).pathname;
        const rec = { id: r.id, pattern: r.pattern, url: r.url, vp: vp.name, status, finalPath, redirected: finalPath !== r.url.split("?")[0], pageErrors: [...errs], ...m };
        rec.problems = verdict(rec);
        try { await page.screenshot({ path: path.join(OUT, vp.name, r.id + ".png") }); } catch {}
        if (m && (m.overflowX || vp.w <= 1024)) { try { const H = Math.min(m.pageH || 0, 4000); if (H > vp.h + 40) await page.screenshot({ path: path.join(OUT, vp.name, r.id + "__full.png"), fullPage: true, clip: { x: 0, y: 0, width: Math.max(vp.w, m.scrollW || 0), height: H } }); } catch {} }
        results.push(rec); fs.appendFileSync(NDJ, JSON.stringify(rec) + "\n");
        console.log(`${vp.name.padEnd(9)} ${r.id.padEnd(58)} ${rec.redirected ? "-> " + finalPath + " " : ""}${rec.problems.length ? rec.problems.join("; ") : "ok"}${m?.errText ? "  [" + m.errText + "]" : ""}`);
      }
      await ctx.close();
    }
  }
  await Promise.all(Array.from({ length: workers }, (_, i) => worker(i)));
  await browser.close();
  const file = path.join(OUT, wantR || wantV ? "report-partial.json" : "report.json");
  fs.writeFileSync(file, JSON.stringify(results, null, 1));
  writeMarkdown(results, file.replace(/\.json$/, ".md"));
  console.log("wrote", file);
}

function writeMarkdown(results, file) {
  const by = new Map(); for (const r of results) { if (!by.has(r.id)) by.set(r.id, []); by.get(r.id).push(r); }
  const lines = ["# Responsive audit (automated candidates; confirm on the screenshots)", "", `routes: ${by.size}, measurements: ${results.length}`, "", "| route | viewports with a candidate problem |", "|---|---|"];
  for (const [id, rs] of by) { const bad = rs.filter((r) => r.problems.length); lines.push(`| ${id} | ${bad.length ? bad.map((r) => `${r.vp}: ${r.problems.join(", ")}`).join("<br>") : "none"} |`); }
  fs.writeFileSync(file, lines.join("\n"));
}

/* ---------- menus and dialogs ---------- */
const MENU_PAGES = [
  ["dashboard", "/dashboard"], ["chair-submissions", `/chair/${SLUG}`], ["chair-paper", `/chair/${SLUG}/submissions/DSAI-1`], ["chair-peer-review", `/chair/${SLUG}/peer-review`],
  ["chair-settings", `/chair/${SLUG}/settings`], ["chair-email", `/chair/${SLUG}/email`], ["author-dashboard", `/conference/${SLUG}/author`], ["author-submissions", `/author/${SLUG}/submissions`],
  ["reviewer-papers", `/reviewer/${SLUG}`], ["notifications", "/notifications"], ["profile", "/profile"],
];
// Each trigger: a role + name pattern to click. Missing triggers are simply reported as "not present".
const TRIGGERS = [
  ["button", /^(open|close) menu$/i], ["button", /my account/i], ["button", /^conferences/i], ["button", /calls for papers/i], ["button", /publishing/i],
  ["button", /notifications?/i], ["button", /^menu$/i], ["button", /switch conference/i], ["button", /viewing as/i], ["button", /columns/i], ["button", /export/i],
  ["button", /submit on behalf/i], ["button", /decision|record/i], ["button", /email|send/i], ["button", /filter/i], ["button", /add|invite|new /i], ["button", /edit/i], ["button", /download/i],
];
async function menus() {
  const browser = await launch(); await assertMock(browser); const results = [];
  const dir = path.join(OUT, "menus"); fs.mkdirSync(dir, { recursive: true });
  const only = arg("vp", false) ? String(arg("vp")).split(",") : ["390x844", "844x390"];
  for (const vp of VIEWPORTS.filter((v) => only.includes(v.name))) {
    const ctx = await newCtx(browser, { width: vp.w, height: vp.h }, { touch: true });
    const page = await ctx.newPage();
    for (const [pid, url] of MENU_PAGES) {
      await open(page, url, { settle: 1500 });
      const names = await page.evaluate(() => [...document.querySelectorAll("button, [role=button], a[role=menuitem]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }).map((e) => (e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ")).filter((t) => t && t.length < 45));
      const wanted = [...new Set(names)].filter((n) => TRIGGERS.some(([, re]) => re.test(n))).slice(0, 8);
      for (const name of wanted) {
        await open(page, url, { settle: 800 });
        const btn = page.getByRole("button", { name, exact: true }).first();
        let rec = { page: pid, vp: vp.name, trigger: name };
        try {
          await btn.click({ timeout: 3000 }); await page.waitForTimeout(600);
          rec = { ...rec, ...(await page.evaluate(() => {
            const vw = innerWidth, vh = innerHeight, R = (n) => Math.round(n);
            const cands = [...document.querySelectorAll('[role=dialog], [role=menu], [role=listbox], [data-popover], [aria-modal=true], nav[aria-label=Main]')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 40 && r.height > 20 && cs.visibility !== "hidden" && cs.display !== "none"; });
            if (!cands.length) return { opened: false };
            const d = cands.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
            const r = d.getBoundingClientRect();
            const scr = [d, ...d.querySelectorAll("*")].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
            const btns = [...d.querySelectorAll("button, a, input")].filter((e) => e.getBoundingClientRect().width > 0);
            const unreachable = btns.filter((e) => { const q = e.getBoundingClientRect(); return (q.bottom > vh + 1 || q.top < -1 || q.right > vw + 1 || q.left < -1) && !(function s(p) { for (; p && p !== d.parentElement; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 2) return true; return false; })(e); }).length;
            return { opened: true, role: d.getAttribute("role") || d.tagName.toLowerCase(), rect: [R(r.left), R(r.top), R(r.right), R(r.bottom)], fitsWidth: r.left >= -1 && r.right <= vw + 1, fitsHeight: r.top >= -1 && r.bottom <= vh + 1, hasOwnScroll: !!scr, unreachableControls: unreachable, pageScrollWidthOver: document.documentElement.scrollWidth > vw + 1 };
          })) };
        } catch (e) { rec.opened = false; rec.note = String(e.message).split("\n")[0].slice(0, 80); }
        if (rec.opened) { try { await page.screenshot({ path: path.join(dir, `${vp.name}_${pid}_${name.replace(/[^a-z0-9]+/gi, "-").slice(0, 30)}.png`) }); } catch {} }
        const bad = rec.opened && (!rec.fitsWidth || (!rec.fitsHeight && !rec.hasOwnScroll) || rec.unreachableControls > 0 || rec.pageScrollWidthOver);
        console.log(`${vp.name} ${pid.padEnd(20)} "${name}" ${rec.opened ? (bad ? "PROBLEM " : "fits ") + JSON.stringify({ rect: rec.rect, own: rec.hasOwnScroll, unreachable: rec.unreachableControls }) : "no popup (" + (rec.note || "not a dialog") + ")"}`);
        results.push(rec);
      }
    }
    await ctx.close();
    fs.writeFileSync(path.join(OUT, `menus-${vp.name}.json`), JSON.stringify(results.filter((r) => r.vp === vp.name), null, 1));
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, "menus.json"), JSON.stringify(results, null, 1)); console.log("wrote out/responsive/menus.json");
}

/* ---------- contact sheets (pngjs only) ---------- */
function readPng(f) { return PNG.sync.read(fs.readFileSync(f)); }
function thumb(src, tw, th) { const o = new PNG({ width: tw, height: th }); const sx = src.width / tw, sy = src.height / th; for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { let r = 0, g = 0, b = 0, n = 0; for (let yy = Math.floor(y * sy); yy < Math.min(src.height, Math.floor((y + 1) * sy) + 1); yy++) for (let xx = Math.floor(x * sx); xx < Math.min(src.width, Math.floor((x + 1) * sx) + 1); xx++) { const i = (yy * src.width + xx) * 4; r += src.data[i]; g += src.data[i + 1]; b += src.data[i + 2]; n++; } const k = (y * tw + x) * 4; o.data[k] = r / n; o.data[k + 1] = g / n; o.data[k + 2] = b / n; o.data[k + 3] = 255; } return o; }
function sheets() {
  const SRC = arg("src", false) === true || !arg("src", false) ? OUT : path.resolve(String(arg("src")));
  const dir = path.join(SRC, "sheets"); fs.mkdirSync(dir, { recursive: true });
  const per = Number(arg("per", 12)); const cols = Number(arg("cols", 4));
  for (const vp of VIEWPORTS) {
    const d = path.join(SRC, vp.name); if (!fs.existsSync(d)) continue;
    const files = fs.readdirSync(d).filter((f) => f.endsWith(".png") && !f.endsWith("__full.png")).sort();
    const tw = Math.min(Math.floor(1700 / cols), vp.w), th = Math.round(tw * vp.h / vp.w);
    for (let s = 0; s * per < files.length; s++) {
      const part = files.slice(s * per, (s + 1) * per); const rows = Math.ceil(part.length / cols); const lab = 12;
      const sheet = new PNG({ width: cols * (tw + 6), height: rows * (th + 6 + lab) }); sheet.data.fill(200);
      part.forEach((f, i) => { const t = thumb(readPng(path.join(d, f)), tw, th); const ox = (i % cols) * (tw + 6), oy = Math.floor(i / cols) * (th + 6 + lab) + lab; PNG.bitblt(t, sheet, 0, 0, tw, th, ox, oy); });
      const name = `${vp.name}_${String(s + 1).padStart(2, "0")}.png`; fs.writeFileSync(path.join(dir, name), PNG.sync.write(sheet));
      fs.writeFileSync(path.join(dir, name.replace(".png", ".txt")), part.map((f, i) => `${i + 1}. [row ${Math.floor(i / cols) + 1} col ${i % cols + 1}] ${f}`).join("\n"));
    }
  }
  console.log("sheets in", dir);
}

if (arg("sheets", false) === true) sheets();
else if (arg("menus", false) === true) await menus();
else await sweep();
