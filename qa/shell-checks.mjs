// Checks of the workspace shell (menu pin, drawer, guided tour, receipt designer) on mock data. Run: node shell-checks.mjs [--only tour|fold|dupes]
import fs from "node:fs";
import { launch, newCtx, open, SLUG, PIN_KEY, assertMock } from "./layout-lib.mjs";
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
fs.mkdirSync("out/shell", { recursive: true });
const b = await launch(); await assertMock(b);

// 1. tour on a phone: does the open drawer cover the thing a step points at?
if (!only || only === "tour") for (const [w, h] of [[390, 844], [844, 390], [360, 740], [768, 1024]]) {
  const ctx = await newCtx(b, { width: w, height: h }, { freshTour: true, touch: true });
  const p = await ctx.newPage();
  await open(p, `/chair/${SLUG}/settings`, { settle: 3500 });
  console.log(`tour @${w}x${h}`);
  for (let i = 0; i < 70; i++) {
    const info = await p.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
      const pop = document.querySelector("[data-tour-popover]"); if (!pop) return { done: true };
      const sp = document.querySelector("[data-tour-spotlight]"); const sr = sp?.getBoundingClientRect();
      const sides = [...document.querySelectorAll("#conference-sidebar")]; const side = sides.find(vis); const sd = side?.getBoundingClientRect();
      let covered = false, target = null;
      if (sr && sr.width > 0) {
        const cx = sr.left + sr.width / 2, cy = sr.top + sr.height / 2;
        const hits = document.elementsFromPoint(cx, cy).filter((e) => !e.closest("[data-tour-overlay],[data-tour-popover]"));
        const top = hits[0]; target = top ? (top.getAttribute("data-tour") || top.tagName.toLowerCase()) : null;
        const inNav = !!top?.closest("#conference-sidebar");
        const targetInNav = !!document.querySelector("[data-tour-spotlight]") && [...document.querySelectorAll("[data-tour]")].some((e) => { const r = e.getBoundingClientRect(); return e.closest("#conference-sidebar") && Math.abs(r.left - (sr.left + 6)) < 12 && Math.abs(r.top - (sr.top + 6)) < 12; });
        covered = !!sd && sd.width > 0 && inNav && !targetInNav;
      }
      const pr = pop.getBoundingClientRect();
      return { title: pop.querySelector("[id]")?.textContent?.slice(0, 40) ?? pop.innerText.slice(0, 40), sideVisible: !!side, sideCount: sides.length, sideRect: sd ? [Math.round(sd.left), Math.round(sd.right)] : null, spot: sr ? [Math.round(sr.left), Math.round(sr.top), Math.round(sr.width), Math.round(sr.height)] : null, target, covered, popInView: pr.left >= -1 && pr.right <= innerWidth + 1 && pr.top >= -1 && pr.bottom <= innerHeight + 1 };
    });
    if (info.done) { console.log("  tour ended/absent at step", i); break; }
    console.log("  " + i, JSON.stringify(info));
    await p.screenshot({ path: `out/shell/tour_${w}x${h}_${String(i).padStart(2, "0")}.png` });
    const next = p.locator("[data-tour-popover] button:visible").filter({ hasText: /^(Next|Continue|Got it|Done|Finish|Open .*)$/ }).first();
    if (!(await next.count())) { console.log("  no Next button at step", i); break; }
    let ok = true; await next.click({ timeout: 2500 }).catch(() => { ok = false; });
    if (!ok) { // a required field gates the step: fill the empty visible ones with made-up text, then try again
      for (const el of await p.locator("input:visible, textarea:visible").all()) { try { const t = (await el.getAttribute("type")) || "text"; if (!["text", "url", "email", "number", "tel", "", "date", "datetime-local"].includes(t) || (await el.inputValue()) || !(await el.isEditable())) continue; const hint = ((await el.getAttribute("name")) || "") + ((await el.getAttribute("placeholder")) || ""); await el.fill(t === "url" || /web|url|http/i.test(hint) ? "https://example.org" : t === "date" ? "2027-01-10" : t === "datetime-local" ? "2027-01-10T10:00" : t === "email" ? "qa@example.org" : t === "number" ? "5" : "Made-up text", { timeout: 1500 }); } catch { /* not fillable */ } }
      if (/Research areas/.test(info.title || "")) for (const sel of await p.locator("select:visible").all()) { try { if (!(await sel.inputValue())) await sel.selectOption({ index: 1 }, { timeout: 1500 }); } catch { /* not selectable */ } }
      const save = p.locator("[data-tour=cd-save] button:enabled").first(); if (/Update Conference/.test(info.title || "") && await save.count()) { await save.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(800); }
      await p.waitForTimeout(500); await next.click({ timeout: 2500 }).catch((e) => console.log("  click failed", String(e).split("\n")[0]));
    }
    await p.waitForTimeout(900);
  }
  await ctx.close();
}

// 2. receipt designer / review form: the menu folds there, the saved choice stays
if (!only || only === "fold") {
  const ctx = await newCtx(b, { width: 1536, height: 740 }, { pinned: true });
  const p = await ctx.newPage();
  const pinVal = () => p.evaluate((k) => localStorage.getItem(k), PIN_KEY);
  for (const [label, url] of [["list", `/chair/${SLUG}`], ["receipt designer", `/chair/${SLUG}/registration/designs/mock-design`], ["chair add-review", `/chair/${SLUG}/submissions/DSAI-1/review/add`], ["reviewer review form", `/reviewer/demo-nets-2026/review/NETS-121`], ["list again", `/chair/${SLUG}/peer-review`]]) {
    await open(p, url, { settle: 2500 });
    const r = await p.evaluate(() => { const v = (e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; }; const sides = [...document.querySelectorAll("#conference-sidebar")]; return { sidebars: sides.length, visibleSidebars: sides.filter(v).length, sideW: Math.round(sides.find(v)?.getBoundingClientRect().width ?? 0), text: document.body.innerText.replace(/\s+/g, " ").slice(0, 60) }; });
    console.log(`fold: ${label.padEnd(22)} saved=${await pinVal()} ${JSON.stringify(r)}`);
  }
  await ctx.close();
}

// 3. duplicates: two "Keep menu open", a hidden second #conference-sidebar
if (!only || only === "dupes") {
  const ctx = await newCtx(b, { width: 1536, height: 740 }, { pinned: false });
  const p = await ctx.newPage();
  await open(p, `/chair/${SLUG}/peer-review`, { settle: 2500 });
  const count = () => p.evaluate(() => { const v = (e) => { const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); return q.width > 0 && q.height > 0 && cs.visibility !== "hidden"; }; const k = [...document.querySelectorAll("button")].filter((e) => /keep menu open/i.test((e.getAttribute("aria-label") || "") + e.innerText)); const h = [...document.querySelectorAll("button")].filter((e) => /hide menu/i.test((e.getAttribute("aria-label") || "") + e.innerText)); return { keepAll: k.length, keepVisible: k.filter(v).length, hideAll: h.length, hideVisible: h.filter(v).length, sidebars: document.querySelectorAll("#conference-sidebar").length }; });
  console.log("dupes: rail", JSON.stringify(await count()));
  await p.mouse.move(30, 300); await p.waitForTimeout(700);
  console.log("dupes: fly-out open", JSON.stringify(await count()));
  await p.screenshot({ path: "out/shell/flyout.png" });
  await ctx.close();
}
await b.close();
