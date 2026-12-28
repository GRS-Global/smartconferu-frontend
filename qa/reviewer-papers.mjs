// Peer Review / Reviewers: a reviewer's papers opened under their row. Mock data with sample papers added in the browser.
// Run: NEXT_URL=http://localhost:3111 node reviewer-papers.mjs [folder for screenshots]
import fs from "node:fs";
import { launch, newCtx, open, SLUG, assertMock } from "./layout-lib.mjs";
const OUT = process.argv[2] || "out/reviewer-papers"; fs.mkdirSync(OUT, { recursive: true });
const T = ["An Attention-Enhanced Hybrid CNN-Transformer and Cascade U-Net Framework with Multi-Modal Feature Fusion for Robust Brain Tumor Sub-Region Segmentation", "Federated Learning for Edge Devices", "Explainable Models for Credit Scoring in Emerging Markets"];
const P = (i, state, due, x = {}) => ({ paperId: `DSAI-${840 + i}`, paperDbId: `p${i}`, assignmentId: `a${i}`, title: T[i % 3], state, due, submittedAt: state === "done" ? "2026-10-20T09:00:00Z" : null, decided: false, ...x });
const mixed = [P(1, "done", "2026-10-25"), P(2, "active", "2026-11-20"), P(3, "overdue", "2026-10-28"), P(4, "overdue", "2026-10-20"), P(5, "waiting", "2026-11-03"), P(6, "overdue", "2026-10-01", { decided: true }), P(7, "done", "2026-10-25")];
const many = Array.from({ length: 60 }, (_, i) => P(100 + i, i % 9 ? "done" : "overdue", "2026-10-25"));
const b = await launch(); await assertMock(b);
const lines = []; const jobs = [];
const job = (name, vp, fn) => jobs.push(async () => {
  const log = (...a) => lines.push(`${name} | ${a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")}`);
  const ctx = await newCtx(b, vp, { pinned: true });
  await ctx.addInitScript((sets) => { window.__papers = sets; }, [[P(1, "invite", "2026-10-28")], many, mixed]);
  await ctx.addInitScript(() => { const from = Array.from; Array.from = function (a, f, ...r) { const out = from.call(this, a, f, ...r); if (out.length === 14 && out[0]?.memberId === "m0") out.forEach((row, i) => { const p = window.__papers[i]; if (p) Object.assign(row, { papers: p, assigned: p.length, done: p.filter((x) => x.state === "done").length, status: i === 0 ? "invited" : "active", overdueNow: i === 2 ? 2 : 0 }); }); return out; }; });
  const p = await ctx.newPage(); p.on("pageerror", (e) => log("PAGEERROR", e.message.slice(0, 300))); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text())) log("CONSOLE", m.text().slice(0, 300)); });
  try { await open(p, `/chair/${SLUG}/peer-review/reviewers`, { settle: 1500 }); await fn(p, log); } catch (e) { log("FAIL", String(e.message).slice(0, 400)); await p.screenshot({ path: `${OUT}/fail_${name}.png` }); }
  await ctx.close();
});
const chips = (p, i) => p.locator('tbody button[aria-expanded][title$="their papers"]').nth(i);
const info = (p) => p.locator('[role=region][aria-label^="Papers of"]').first().evaluate((d) => { const box = d.closest("[data-table-scroll]"), b = box.getBoundingClientRect(), r = d.getBoundingClientRect(), own = d.closest("tr").previousElementSibling.getBoundingClientRect(), inner = d.querySelector(".sticky").getBoundingClientRect(); return { height: Math.round(r.height), lines: d.querySelectorAll("[role=cell] a").length, lineHeight: Math.round(d.querySelector(".rp-row").getBoundingClientRect().height), sideways: d.querySelector("[role=rowgroup]").scrollWidth - d.querySelector("[role=rowgroup]").clientWidth, panelLeft: Math.round(inner.left - b.left - box.clientLeft), panelWidth: Math.round(inner.width), tableView: box.clientWidth, belowView: Math.max(0, Math.round(r.bottom - b.top - box.clientHeight)), rowHidden: own.top < b.top + box.querySelector("thead").getBoundingClientRect().height - 1 }; });
for (const [w, h] of [[1920, 950], [1366, 625], [390, 844]]) job(`${w}x${h}`, { width: w, height: h }, async (p, log) => {
  for (const [i, n] of ["one", "many", "mixed"].entries()) {
    await chips(p, i).click(); await p.waitForTimeout(500); log(n, await info(p)); await p.screenshot({ path: `${OUT}/${n}_${w}.png` });
    if (n === "many") { await p.getByRole("button", { name: "7 overdue" }).click(); log("only overdue", await info(p)); await p.screenshot({ path: `${OUT}/filter_${w}.png` }); }
    await chips(p, i).click(); await p.waitForTimeout(100); log("closed", await p.locator("[role=region][aria-label^='Papers of']").count());
  }
});
job("motion", { width: 1536, height: 740 }, async (p, log) => {
  await p.emulateMedia({ reducedMotion: "no-preference" }); await p.evaluate(() => document.querySelectorAll("style").forEach((s) => { if (s.textContent.startsWith("*,*::before,*::after{animation:none")) s.remove(); })); // layout-lib switches animations off
  const watch = (i) => p.evaluate((n) => new Promise((ok) => { const b = [...document.querySelectorAll('tbody button[aria-expanded][title$="their papers"]')][n]; b.click(); const t0 = performance.now(), out = []; const tick = () => { const d = document.querySelector('[role=region][aria-label^="Papers of"]'); out.push(d ? Math.round(d.getBoundingClientRect().height) : 0); performance.now() - t0 < 700 ? requestAnimationFrame(tick) : ok(out.filter((x, k) => k % 3 === 0 || k === out.length - 1)); }; requestAnimationFrame(tick); }), i);
  log("opening heights", await watch(2)); log("closing heights", await watch(2));
  await chips(p, 2).click(); for (const ms of [120, 160, 220]) { await p.waitForTimeout(ms); await p.screenshot({ path: `${OUT}/motion_${ms}.png` }); }
  await chips(p, 2).click(); await p.waitForTimeout(60); await chips(p, 2).click(); await p.waitForTimeout(600); log("closed and reopened quickly", await info(p));
});
job("actions", { width: 1536, height: 740 }, async (p, log) => {
  await chips(p, 2).click(); await p.getByRole("button", { name: /Remind .* about #843/ }).click(); await p.getByRole("button", { name: /Send reminder/ }).click(); await p.waitForTimeout(500); log("reminded", await p.locator("[role=region] [role=row]").getByText("Reminded", { exact: true }).count(), "toast", await p.getByText(/Reminder sent to/).count());
  await chips(p, 0).click(); await p.waitForTimeout(400); log("two open", await p.locator("[role=region][aria-label^='Papers of']").count()); await p.screenshot({ path: `${OUT}/two.png` });
  await p.locator("[role=region] [role=cell] a").first().click(); await p.waitForURL(/DSAI-841/, { timeout: 60000 }); log("line opens", new URL(p.url()).pathname);
});
await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift());) await j(); }));
console.log(lines.sort((a, b) => a.split("|")[0].localeCompare(b.split("|")[0])).join("\n")); await b.close();
