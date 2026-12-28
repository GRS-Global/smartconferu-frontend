// The app's dropdowns (src/styles/select.css): does any <select> change size against the browser's own look, and does its list fit the window?
// Mock data. Run: NEXT_URL=http://localhost:3111 node select-look.mjs [folder for screenshots]
import fs from "node:fs";
import { launch, newCtx, open, SLUG, assertMock } from "./layout-lib.mjs";
const OUT = process.argv[2] || "out/select"; fs.mkdirSync(OUT, { recursive: true });
const c = `/chair/${SLUG}`;
const PAGES = [`${c}/peer-review/reviewers`, c, `${c}/manage`, `${c}/email`, `${c}/submit-behalf`, `/author/${SLUG}/submissions`, "/reviewer/demo-nets-2026/reviews", "/complete-profile", "/smart-cfp", `${c}/peer-review`, `${c}/initial-check`, `${c}/plagiarism`, `${c}/peer-review/manage`, `${c}/settings`, `${c}/settings/submissions`, `${c}/settings/review`, `${c}/settings/decision`, `${c}/settings/email-logs`, `${c}/settings/activity-logs`, `${c}/registration`, `${c}/analytics`, "/create-conference", "/profile", "/settings", "/notifications", "/my-requests", "/register", "/submit/" + SLUG, "/dashboard"];
const b = await launch(); await assertMock(b); const lines = []; const jobs = [];
const SEL = "select:not([multiple]):not([size])";
const sizes = () => [...document.querySelectorAll("select:not([multiple]):not([size])")].filter((s) => s.offsetWidth > 2).map((s) => { const r = s.getBoundingClientRect(); return [s.getAttribute("aria-label") || s.id || s.name || s.value, r.width, r.height, r.top + scrollY]; });
for (const [w, h] of [[1536, 740], [390, 844]]) for (const path of PAGES) jobs.push(async () => {
  const ctx = await newCtx(b, { width: w, height: h }, { pinned: true, flags: true }); const p = await ctx.newPage(); const log = (...a) => lines.push(`${w} ${path} | ${a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")}`);
  p.on("pageerror", (e) => log("PAGEERROR", e.message.slice(0, 200)));
  try {
    await open(p, path, { settle: 900 }); const now = await p.evaluate(sizes);
    const tag = await p.addStyleTag({ content: "select{appearance:none!important}" }); const old = await p.evaluate(sizes); await tag.evaluate((e) => e.remove());
    const diff = now.map((n, i) => [n[0], ...[1, 2, 3].map((k) => Math.round((n[k] - (old[i]?.[k] ?? 0)) * 10) / 10)]).filter((d) => Math.abs(d[1]) > 1 || Math.abs(d[2]) > 1);
    log("selects", now.length, diff.length ? "CHANGED [name, width, height, top]" : "same size", diff.length ? diff : "");
    const all = p.locator(SEL); let shot = false;
    for (let i = 0; i < await all.count(); i++) { const s = all.nth(i); if (!(await s.isVisible()) || !(await s.isEnabled())) continue; if (!(await s.evaluate((e) => e.offsetWidth > 2))) continue;
      await s.scrollIntoViewIfNeeded(); await s.click({ timeout: 5000 }); await p.waitForTimeout(80);
      const step = await s.evaluate((e) => { const was = e.selectedIndex, w = [...e.options].map((_, k) => { e.selectedIndex = k; return e.getBoundingClientRect().width; }); e.selectedIndex = was; return Math.round((Math.max(...w) - Math.min(...w)) * 10) / 10; });
      if (step > 1) log("WIDTH MOVES WITH THE CHOICE", (await s.getAttribute("aria-label")) || "", step);
      const r = await s.evaluate((e) => { const o = [...e.options].filter((x) => x.getBoundingClientRect().height > 0).map((x) => x.getBoundingClientRect()); return { open: e.matches(":open"), n: o.length, left: Math.min(...o.map((x) => x.left)), right: Math.max(...o.map((x) => x.right)), first: o[0]?.top, wide: e.options.length && Math.max(...[...e.options].map((x) => x.scrollWidth - x.clientWidth)) }; });
      if (!r.open || r.left < 0 || r.right > w || r.first < -1 && r.n < 9 || r.wide > 1) log("LIST PROBLEM", (await s.getAttribute("aria-label")) || "", r);
      if (!shot) { shot = true; await p.screenshot({ path: `${OUT}/${w}_${path.replace(/\W+/g, "_")}.png` }); }
      await p.keyboard.press("Escape"); await p.waitForTimeout(30);
    }
  } catch (e) { log("FAIL", String(e.message).slice(0, 250)); await p.screenshot({ path: `${OUT}/fail_${w}_${path.replace(/\W+/g, "_")}.png` }).catch(() => {}); }
  await ctx.close();
});
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) await j(); }));
console.log(lines.sort().join("\n")); await b.close();
