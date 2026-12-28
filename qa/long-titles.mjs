// Long paper titles in every table: one line, the full text on hover (only when it is cut), and no cell's text running into the next column.
// Mock data. Run: NEXT_URL=http://localhost:3111 node long-titles.mjs [folder for screenshots]
import fs from "node:fs";
import { launch, newCtx, open, SLUG, assertMock } from "./layout-lib.mjs";
const OUT = process.argv[2] || "out/titles"; fs.mkdirSync(OUT, { recursive: true });
const c = `/chair/${SLUG}`; const LONG = "Hybrid Artificial Intelligence Architecture for Proactive Cyber Threat Detection Across Distributed Enterprise Networks and Multi-Modal Feature Fusion for Robust Brain Tumor Sub-Region Segmentation";
const PAGES = [["initial", `${c}/initial-check`], ["plagiarism", `${c}/plagiarism`], ["submissions", c], ["peer", `${c}/peer-review`], ["author", `/author/${SLUG}/submissions`], ["reviewer", "/reviewer/demo-nets-2026/reviews"]];
const b = await launch(); await assertMock(b); const lines = []; const jobs = [];
const rewrite = (t) => t.replaceAll("Federated Learning for Privacy-Preserving IoT Analytics", LONG).replaceAll("Privacy-Preserving Text Mining", LONG);
for (const [w, h] of [[1920, 950], [1536, 740], [1366, 625], [390, 844]]) for (const [name, path] of PAGES) jobs.push(async () => {
  const phone = w < 900; const log = (...a) => lines.push(`${name} ${w} | ${a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")}`);
  const ctx = await newCtx(b, { width: w, height: h }, { pinned: true, rewrite }); const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => log("PAGEERROR", e.message.slice(0, 200)));
  try {
    await open(p, path, { settle: 1000 }); const tb = p.getByRole("button", { name: "Table", exact: true }); if (await tb.count()) { await tb.first().click(); await p.waitForTimeout(300); }
    const r = await p.evaluate(() => {
      const t = document.querySelector("table"); if (!t) return { table: false }; const cut = [...t.querySelectorAll(".cut")];
      const over = []; for (const td of t.querySelectorAll("tbody td, thead th")) { const right = td.getBoundingClientRect().right; const w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { if (!n.data.trim() || n.parentElement.closest(".cut,.truncate,[role=tooltip],select,.sr-only,[class*=line-clamp]")) continue; const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (b.width && b.right > right + 1) over.push(`${n.data.trim().slice(0, 30)} +${Math.round(b.right - right)}px`); } }
      const th = [...t.querySelectorAll("thead th")].map((x) => { const g = document.createRange(); const l = x.querySelector("div"); if (!l) return 0; g.selectNodeContents(l); return Math.round(l.getBoundingClientRect().height); });
      return { titles: cut.length, cutNow: cut.filter((e) => e.scrollWidth > e.clientWidth + 1).length, twoLines: cut.filter((e) => e.getBoundingClientRect().height > 1.7 * parseFloat(getComputedStyle(e).lineHeight)).length, titleWidth: Math.round(cut[0]?.getBoundingClientRect().width ?? 0), headHeights: [...new Set(th)], over: [...new Set(over)].slice(0, 6), tableOverflow: t.getBoundingClientRect().width - t.parentElement.clientWidth | 0 };
    }); log(r);
    if (!phone && r.titles) {
      const tip = async (want) => { const i = await p.evaluate((q) => [...document.querySelectorAll("table .cut")].findIndex((e) => (e.scrollWidth > e.clientWidth + 1) === q), want); if (i < 0) return "none"; const el = p.locator("table .cut").nth(i); await p.mouse.move(2, 2); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(250); await el.hover(); await p.waitForTimeout(350); const x = await p.evaluate(() => { const d = document.querySelector(".full-text"), g = d.getBoundingClientRect(); return { open: d.matches(":popover-open"), text: d.textContent, inside: g.left >= 0 && g.right <= innerWidth && g.bottom <= innerHeight }; }); return want ? [x.open, x.inside, x.text === (await el.evaluate((e) => e.textContent.trim()))] : [x.open]; };
      log("hover cut title [shown, inside window, full text]", await tip(true)); await p.screenshot({ path: `${OUT}/${name}_${w}.png` }); await p.mouse.move(2, 2); log("hover short title [shown]", await tip(false));
    } else await p.screenshot({ path: `${OUT}/${name}_${w}.png` });
  } catch (e) { log("FAIL", String(e.message).slice(0, 250)); }
  await ctx.close();
});
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) await j(); }));
console.log(lines.sort().join("\n")); await b.close();
