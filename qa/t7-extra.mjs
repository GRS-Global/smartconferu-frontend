// T7 extra checks on mock data (every request except the local app is blocked; see layout-lib.mjs).  node t7-extra.mjs [--only tour|flake|paused|progress]
import fs from "node:fs";
import { launch, newCtx, open, SLUG, assertMock, blockedHosts } from "./layout-lib.mjs";
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
fs.mkdirSync("out/t7", { recursive: true });
const b = await launch(); await assertMock(b);
const S = SLUG;
const popTitle = (p) => p.evaluate(() => { const e = document.querySelector("[data-tour-popover]"); return e ? (e.querySelector("[id]")?.textContent || e.innerText).slice(0, 50) : null; });

// A. "Take a tour" starts the tour; a reload resumes it.
if (!only || only === "tour") for (const [w, h] of [[1536, 740], [390, 844], [844, 390]]) {
  const ctx = await newCtx(b, { width: w, height: h }, { touch: w < 900 }); const p = await ctx.newPage();
  await open(p, `/chair/${S}/settings`, { settle: 2500 });
  let btn = p.getByRole("button", { name: /Take a tour/i }).filter({ visible: true }).first();
  if (!(await btn.count())) { await p.getByRole("button", { name: /^\s*(Menu|Open menu)/i }).first().click().catch(() => {}); await p.waitForTimeout(600); btn = p.getByRole("button", { name: /Take a tour/i }).filter({ visible: true }).first(); }
  const found = await btn.count(); let first = null, second = null, afterReload = null, err = null;
  if (found) {
    try { await btn.click({ timeout: 4000 }); await p.waitForTimeout(1500); first = await popTitle(p);
      const go = p.locator("[data-tour-popover] button:visible").filter({ hasText: /^(Start|Start the tour|Begin|Take the tour|Next|Let.s go)/i }).first();
      if (await go.count()) { await go.click(); await p.waitForTimeout(1500); second = await popTitle(p); }
      await p.reload({ waitUntil: "load" }); await p.waitForTimeout(3500); afterReload = await popTitle(p);
      await p.screenshot({ path: `out/t7/tour-reload_${w}x${h}.png` });
    } catch (e) { err = String(e.message).split("\n")[0]; }
  }
  console.log(`tour-start ${w}x${h}: button=${found ? "found" : "NOT FOUND"} welcome=${JSON.stringify(first)} step=${JSON.stringify(second)} afterReload=${JSON.stringify(afterReload)} ${err ?? ""} => ${afterReload ? "PASS" : "FAIL"}`);
  await ctx.close();
}

// B. "Find any change": does "We couldn't find this on the page" show? 8 tries at 1280x600, one page load each, nothing else running.
if (!only || only === "flake") {
  const ctx = await newCtx(b, { width: 1280, height: 600 }, {}); const p = await ctx.newPage();
  let step = -1;
  for (let k = 0; k < 40 && step < 0; k++) {
    await p.addInitScript(() => {}); await open(p, `/chair/${S}/settings/activity-logs`, { settle: 800 });
    await p.evaluate(([slug, k]) => { localStorage.setItem(`grs_setup_tour_chair_${slug}`, JSON.stringify({ welcomed: true, tourStep: k })); sessionStorage.setItem(`grs_tour_run_${slug}`, JSON.stringify({ mode: "tour", missing: [], task: null })); }, [S, k]);
    await p.reload({ waitUntil: "load" }); await p.waitForTimeout(2500);
    if (/Find any change/.test((await popTitle(p)) ?? "")) step = k;
  }
  console.log("find-any-change step index:", step);
  let lost = 0, seen = [];
  for (let t = 0; t < 8 && step >= 0; t++) {
    await p.reload({ waitUntil: "load" });
    const states = []; for (const ms of [400, 900, 1500, 2500, 4000]) { await p.waitForTimeout(ms === 400 ? 400 : ms - [400, 900, 1500, 2500, 4000][states.length - 1]); states.push(await p.evaluate(() => { const a = document.querySelector("[data-tour-popover] [role=alert]"); return a ? "LOST" : document.querySelector("[data-tour-popover]") ? "ok" : "none"; })); }
    seen.push(states.join(",")); if (states[states.length - 1] === "LOST") lost++;
    if (states.includes("LOST")) await p.screenshot({ path: `out/t7/find-any-change-lost_${t}.png` });
  }
  console.log("find-any-change tries:", seen.join(" | "), "=> still lost at the end:", lost + "/8");
  await ctx.close();
}

// C. Paused tour bar: peer review and reviewers, scrolled to the bottom; and the page must not shift down after loading.
if (!only || only === "paused") for (const [w, h] of [[1536, 740], [1280, 600], [768, 1024], [390, 844], [844, 390]]) {
  const ctx = await newCtx(b, { width: w, height: h }, { touch: w < 900 }); const p = await ctx.newPage();
  await open(p, `/chair/${S}/settings`, { settle: 1500 });
  await p.evaluate((slug) => { localStorage.setItem(`grs_setup_tour_chair_${slug}`, JSON.stringify({ welcomed: true, tourStep: 5 })); sessionStorage.setItem(`grs_tour_run_${slug}`, JSON.stringify({ mode: "paused", missing: [], task: null })); }, S);
  for (const [id, url] of [["peer-review", `/chair/${S}/peer-review`], ["reviewers", `/chair/${S}/peer-review/reviewers`], ["submissions", `/chair/${S}`], ["initial-check", `/chair/${S}/screening/initial-check`]]) {
    await p.goto("http://localhost:3100" + url, { waitUntil: "domcontentloaded" });
    const tops = []; for (const ms of [150, 450, 900, 1500, 2500, 4000]) { await p.waitForTimeout(ms - (tops.length ? [150, 450, 900, 1500, 2500, 4000][tops.length - 1] : 0)); tops.push(await p.evaluate(() => { const h = document.querySelector("main h1, h1"); const r = h?.getBoundingClientRect(); return r ? Math.round(r.top) : null; })); }
    const real = tops.filter((x) => x !== null); const shift = real.length ? Math.max(...real) - Math.min(...real) : null;
    await p.evaluate(() => { document.querySelectorAll("*").forEach((e) => { if (e.scrollHeight > e.clientHeight + 10 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight; }); window.scrollTo(0, document.documentElement.scrollHeight); });
    await p.waitForTimeout(600);
    const m = await p.evaluate(() => {
      const bar = document.querySelector("[data-setup-tour-paused]"); const br = bar?.getBoundingClientRect();
      const rows = [...document.querySelectorAll("tbody tr")].filter((r) => r.getBoundingClientRect().height > 10); const last = rows[rows.length - 1]; const lr = last?.getBoundingClientRect();
      const cx = lr ? lr.left + Math.min(lr.width / 2, 200) : 0, cy = lr ? lr.top + lr.height / 2 : 0; const hit = lr && lr.top >= 0 && lr.bottom <= innerHeight ? document.elementFromPoint(cx, cy) : null;
      return { bar: bar ? [Math.round(br.top), Math.round(br.bottom)] : null, rows: rows.length, lastRow: lr ? [Math.round(lr.top), Math.round(lr.bottom)] : null, lastRowCovered: hit ? !!hit.closest("[data-setup-tour-paused]") : null, sideways: document.documentElement.scrollWidth > innerWidth + 1, vh: innerHeight };
    });
    const bad = shift > 2 || m.sideways || m.lastRowCovered || !m.bar;
    console.log(`paused ${w}x${h} ${id.padEnd(13)} h1-top-over-time=${tops.join(">")} shift=${shift} ${JSON.stringify(m)} ${bad ? "PROBLEM" : "ok"}`);
    await p.screenshot({ path: `out/t7/paused_${w}x${h}_${id}.png` });
  }
  await ctx.close();
}

// D. Author paper banner at 390: the progress steps scroll sideways.
if (!only || only === "progress") for (const [w, h] of [[390, 844], [360, 740]]) {
  const ctx = await newCtx(b, { width: w, height: h }, { touch: true }); const p = await ctx.newPage();
  await open(p, `/author/${S}/submissions/DSAI-77`, { settle: 2500 });
  const r = await p.evaluate(() => {
    const cands = [...document.querySelectorAll("*")].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2 && e.getBoundingClientRect().top < 600 && /(Submitted|Screening|Review|Decision|Initial check|Plagiarism)/i.test(e.innerText || ""));
    const el = cands.sort((a, b) => a.clientWidth - b.clientWidth)[0]; if (!el) return { scroller: false, pageSideways: document.documentElement.scrollWidth > innerWidth + 1 };
    const before = el.scrollLeft; el.scrollLeft = 80; const after = el.scrollLeft; el.scrollLeft = el.scrollWidth;
    return { scroller: true, clientW: el.clientWidth, scrollW: el.scrollWidth, moved: after > before, endReached: Math.abs(el.scrollLeft + el.clientWidth - el.scrollWidth) < 3, pageSideways: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  console.log(`progress steps ${w}x${h}:`, JSON.stringify(r), r.scroller && r.moved && !r.pageSideways ? "PASS" : "FAIL");
  await p.screenshot({ path: `out/t7/progress_${w}x${h}.png` });
  await ctx.close();
}
console.log("hosts blocked during these checks: see below"); 
await b.close();
