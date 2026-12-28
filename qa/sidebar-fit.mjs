// The conference menu: does it fit without a scrollbar (every group opened in turn), does the top bar start beside it, and does the menu show the logo?
// Mock data. Run: NEXT_URL=http://localhost:3111 node sidebar-fit.mjs [folder for screenshots]
import fs from "node:fs";
import { launch, newCtx, open, SLUG, assertMock } from "./layout-lib.mjs";
const OUT = process.argv[2] || "out/sidebar"; fs.mkdirSync(OUT, { recursive: true });
const b = await launch(); await assertMock(b);
const fit = () => { const n = [...document.querySelectorAll('nav[aria-label="Conference menu"]')].at(-1); const panel = n.parentElement; return { over: n.scrollHeight - n.clientHeight, panelOver: panel.scrollHeight - panel.clientHeight, free: Math.round(n.getBoundingClientRect().bottom - Math.max(...[...n.children].map((c) => c.getBoundingClientRect().bottom))) }; };
const chrome = () => { const bar = document.querySelector(".app-bar"), brand = document.querySelector(".app-brand"), side = document.querySelector("[data-conference-shell] > div"); const r = side?.getBoundingClientRect(); const first = bar.querySelector('nav[aria-label="Main"] button')?.getBoundingClientRect(); return { logoInBar: brand.getBoundingClientRect().width > 0, side: r && [r.left, r.top, Math.round(r.width), Math.round(r.height)], firstMenuX: first && Math.round(first.left), sideways: document.documentElement.scrollWidth > innerWidth + 1, attr: document.documentElement.dataset.workspace ?? null }; };
const lines = [];
const job = async (name, vp, path, opts, fn) => { const ctx = await newCtx(b, vp, opts); const p = await ctx.newPage(); const log = (...a) => lines.push(`${name} | ${a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" ")}`); p.on("pageerror", (e) => log("PAGEERROR", e.message.slice(0, 200))); try { await open(p, path, { settle: 1500 }); await fn(p, log); } catch (e) { log("FAIL", String(e).slice(0, 300)); } await ctx.close(); };
const groups = async (p, log) => {
  log("start", await p.evaluate(fit));
  const g = p.locator('nav[aria-label="Conference menu"] button[aria-expanded]');
  for (let i = 0; i < await g.count(); i++) { if (await g.nth(i).getAttribute("aria-expanded") !== "true") await g.nth(i).click(); log((await g.nth(i).innerText()).trim(), "openGroups", await p.locator('nav[aria-label="Conference menu"] button[aria-expanded=true]').count(), await p.evaluate(fit)); }
};
const jobs = [];
for (const [w, h] of [[1920, 1070], [1920, 950], [1920, 870], [1536, 740], [1366, 625], [1280, 585], [1100, 700]]) jobs.push(() => job(`chair ${w}x${h}`, { width: w, height: h }, `/chair/${SLUG}/dashboard`, { pinned: true, touch: false }, async (p, log) => { log(await p.evaluate(chrome)); await groups(p, log); await p.screenshot({ path: `${OUT}/chair_${w}x${h}.png` }); }));
jobs.push(() => job("scrolled+hover", { width: 1536, height: 740 }, `/chair/${SLUG}/dashboard`, { pinned: true, touch: false }, async (p, log) => {
  await p.mouse.wheel(0, 600); await p.waitForTimeout(400); log(await p.evaluate(chrome)); await p.screenshot({ path: `${OUT}/scrolled.png` });
  log("logo in menu", await p.locator('[data-conference-shell] a[aria-label="Smartconferu home"]').isVisible()); const sw = p.getByRole("button", { name: /Switch conference/ }); if (await sw.count()) { await sw.click(); await p.screenshot({ path: `${OUT}/switch.png` }); await p.keyboard.press("Escape"); }
  const role = p.getByRole("button", { name: /Viewing as/ }); if (await role.count()) { await role.click(); await p.screenshot({ path: `${OUT}/role.png` }); await p.keyboard.press("Escape"); }
  await p.getByRole("button", { name: "Hide menu" }).click(); await p.waitForTimeout(300); log("after Hide", await p.evaluate(chrome)); await p.mouse.move(900, 400);
  await p.locator('.app-brand').count(); await p.getByRole("link", { name: "My Conferences", exact: true }).first().click(); await p.waitForURL(/\/dashboard$/); await p.waitForTimeout(1500); log("My Conferences page", await p.evaluate(chrome)); await p.screenshot({ path: `${OUT}/my_conferences.png` });
}));
jobs.push(() => job("rail", { width: 1536, height: 740 }, `/chair/${SLUG}/settings`, { pinned: false, touch: false }, async (p, log) => {
  log(await p.evaluate(chrome), await p.evaluate(fit)); await p.screenshot({ path: `${OUT}/rail.png` });
  await p.mouse.move(30, 300); await p.waitForTimeout(400); log("flyout", await p.evaluate(fit)); await p.screenshot({ path: `${OUT}/flyout.png` });
}));
jobs.push(() => job("author", { width: 1536, height: 740 }, `/author/${SLUG}/dashboard`, { pinned: true, touch: false }, async (p, log) => { log(await p.evaluate(chrome), await p.evaluate(fit)); await p.screenshot({ path: `${OUT}/author.png` }); }));
jobs.push(() => job("reviewer", { width: 1536, height: 740 }, `/reviewer/demo-nets-2026/overview`, { pinned: true, touch: false }, async (p, log) => { log(await p.evaluate(chrome), await p.evaluate(fit)); await p.screenshot({ path: `${OUT}/reviewer.png` }); }));
jobs.push(() => job("phone", { width: 390, height: 844 }, `/chair/${SLUG}/dashboard`, { touch: true }, async (p, log) => { log(await p.evaluate(chrome)); await p.locator('button[aria-controls="conference-sidebar"]:visible').first().click(); await p.waitForTimeout(400); await groups(p, log); await p.screenshot({ path: `${OUT}/phone.png` }); }));
jobs.push(() => job("tablet", { width: 1023, height: 768 }, `/chair/${SLUG}/dashboard`, { touch: true }, async (p, log) => { log(await p.evaluate(chrome)); }));
const run = async () => { for (let j; (j = jobs.shift());) await j(); };
await Promise.all(Array.from({ length: 4 }, run));
console.log(lines.sort((x, y) => x.split("|")[0].localeCompare(y.split("|")[0])).join("\n")); await b.close();
