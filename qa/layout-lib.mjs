// Shared helpers for compact-layout.mjs (task T0/T7) and responsive-audit.mjs.
// Mock data only: start Next with
//   NEXT_PUBLIC_DATA_SOURCE=mock NEXT_PUBLIC_PROTOTYPE_URL=http://localhost:5180 npx next dev -p 3100
// (no NEXT_PUBLIC_MOCK_FIXTURES, no .env edits). Nothing here contacts a real backend.
import { chromium } from "playwright";

export const BASE = process.env.NEXT_URL || "http://localhost:3100";
export const SLUG = process.env.QA_SLUG || "demo-dsai-2027"; // the rich demo conference of src/mocks (chair + author + reviewer data)
export const PIN_KEY = "smartconferu.sidebarPinned"; // "1" = menu kept open, "0"/absent = icon rail (src/features/workspace/components/conference-shell.tsx)

/* The mock chair service has no loadPaperPage / loadReviewerRows / loadReviewRows (the lists were moved to the server in commit 55fd63f), so in
   plain mock mode every chair list shows "svc.loadPaperPage is not a function". To still get rows, this harness adds those methods IN THE BROWSER
   by rewriting the downloaded mock chunk. The repository is not touched. Rows: the 10 mock papers + 30 clones with short titles (the title column wraps them to two lines, the originals to two or three). Counts in the number cards are therefore approximate; only the geometry matters here. */
const INJECT = `const mockChairService = {
    async loadPaperPage (slug, q, o) {
        const more = Array.from({ length: 30 }, (_, i)=>{ const s = PAPERS[i % PAPERS.length]; return { ...s, id: "DSAI-" + (100 + i), dbId: "mock-cp-" + (100 + i), title: s.title.split(" ").slice(0, 4).join(" ") + " Study" }; });
        let all = [ ...more, ...PAPERS ];
        const only = q && q.peer && q.peer.only;
        if (only && only.length) all = all.filter((p)=>only.includes(p.dbId));
        const off = o.offset || 0, lim = o.limit || 100;
        const n = all.length;
        const stages = { all: n, initial: n, plagiarism: Math.round(n / 2), review: Math.round(n / 3), decision: Math.round(n / 4), registration: 5, withdrawn: 2 };
        return { total: n, all: n, offset: off, papers: all.slice(off, off + lim), files: {}, board: null,
          facets: o.facets ? { stages, options: { track: [ { value: "General Track", count: n } ], status: [ { value: "Submitted", count: n } ] }, registration: { payment: { Paid: 3, Waived: 1, "Not paid": 1 }, attendance: { Physical: 2, Virtual: 2, "Not known": 1 } } } : null,
          initial: q && q.list === "initial" ? { decisions: { passed: 3, revision: 2 }, all: n, toSend: 2, overdue: 1 } : null,
          plag: q && q.list === "plagiarism" ? { decisions: { passed: 3 }, overdue: 1, all: n, notPassed: 2, initial: { passed: 3 }, everyone: n } : null,
          peer: q && q.list === "peer" ? { target: 3, deadline: "2026-12-20", buckets: { all: n, needs: 5 }, tracks: [ "General Track" ], icCounts: { passed: 3 }, icTotal: n, plCounts: { passed: 3 }, plTotal: n, ready: [], acceptedNow: 2, decidedNow: 3, unsent: [], overdueReviews: [], askingForTime: 1, loads: {} } : null };
    },
    async loadReviewerRows (slug, q, o) { const rows = Array.from({ length: 14 }, (_, i)=>({ memberId: "m" + i, userId: "u" + i, name: ["Elena Petrova", "Ben Whitfield", "Aisha Khan"][i % 3] + " " + (i + 1), email: "reviewer" + i + "@example.org", affiliation: "Example University of Technology", tracks: ["General Track"], status: "active", invitedAt: "Oct 01, 2026", papers: [], assigned: 2, done: 1, reviewStatus: "in_progress", sent: 1, onTime: 1, rate: 90, helpful: 0, overdueNow: 0 })); return { total: 14, all: 14, offset: 0, rows, canAssign: true }; },
    async loadReviewRows (slug, q, o) { return { total: 0, all: 0, offset: 0, rows: [], reviewers: null }; },
`;

/* Safety: every browser context blocks ALL requests except the local app (BASE) and data:/blob: URLs. This route is registered first, so it has the
   lowest priority: the fixture routes (api-fixtures.mjs answers http://localhost:3000 itself) and the chunk rewrites are asked before it. A
   request to any other host, or to localhost:3000 in a context without fixtures (a real backend may be running there), is aborted and counted. */
const ALLOWED_HOSTS = new Set([new URL(BASE).host, "127.0.0.1:" + new URL(BASE).port]);
export const blockedHosts = (ctx) => [...new Set(ctx.__blocked)];

/** Stops the script unless the app answers and runs on mock data (the sign-in page says so). Call once, right after launch(). */
export async function assertMock(browser) {
  const ctx = await newCtx(browser, { width: 1280, height: 800 }, { mockRows: false });
  const p = await ctx.newPage(); let text = "";
  try { await p.goto(BASE + "/login", { waitUntil: "load", timeout: 60000 }); await p.waitForTimeout(2500); text = await p.evaluate(() => document.body.innerText); } catch (e) { text = ""; }
  await ctx.close();
  if (!/not used in mock data mode/i.test(text)) {
    console.error(`STOP: ${BASE} is not answering, or is not running on mock data (its sign-in page should say "not used in mock data mode"). Start it with:\n  NEXT_PUBLIC_DATA_SOURCE=mock NEXT_PUBLIC_PROTOTYPE_URL=http://localhost:5180 npx next dev -p 3100\nNothing was measured.`);
  process.exit(2);
  }
}

export async function newCtx(browser, vp, { pinned = false, mockRows = true, touch, freshTour = false, flags = false, rewrite = null } = {}) {
  const isPhone = touch ?? vp.width < 900;
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, locale: "en-US", timezoneId: "UTC", colorScheme: "light",
    hasTouch: isPhone, isMobile: false, reducedMotion: "reduce",
  });
  ctx.__blocked = [];
  await ctx.route(/.*/, (r) => { const u = new URL(r.request().url()); if (["data:", "blob:", "about:"].includes(u.protocol) || ALLOWED_HOSTS.has(u.host)) return r.fallback(); ctx.__blocked.push(u.host); return r.abort(); });
  await ctx.clock.setFixedTime(new Date("2026-11-03T10:00:00Z"));
  await ctx.route(/images\.pexels\.com|maps\.googleapis|fonts\.gstatic|fonts\.googleapis/, (r) => r.abort());
  await ctx.addInitScript(([pin, slug, fresh]) => {
    try {
      localStorage.setItem(pin[0], pin[1]);
      if (fresh) return;
      for (const s of [slug, "demo-nets-2026", "demo-edtech-2027"]) localStorage.setItem(`grs_setup_tour_chair_${s}`, JSON.stringify({ welcomed: true, dismissed: true, finishLater: true, tourDone: true, tourStep: 0, skipped: {}, reviewed: {} }));
      for (const s of [slug, "demo-nets-2026", "demo-edtech-2027"]) sessionStorage.setItem(`grs_setup_resume_${s}`, "1");
    } catch {}
  }, [[PIN_KEY, pinned ? "1" : "0"], SLUG, freshTour]);
  if (mockRows || flags || rewrite) {
    await ctx.route(/\/_next\/static\/.*\.js/, async (r) => {
      let res, t; try { res = await r.fetch(); t = await res.text(); } catch { return r.continue().catch(() => {}); } // dev server restarting (hot reload)
      // flags: switch on the pages that lib/config.ts turns off with a constant (only in this browser; the file on disk is not touched)
      if (flags && /const (CERTIFICATES_ENABLED|FEEDBACK_ENABLED|FLYER_ENABLED|ACCOUNT_EXTRAS_ENABLED|SMS_ALERTS_ENABLED) = false/.test(t)) t = t.replace(/const (CERTIFICATES_ENABLED|FEEDBACK_ENABLED|FLYER_ENABLED|ACCOUNT_EXTRAS_ENABLED) = false/g, "const $1 = true");
      if (rewrite) t = rewrite(t);
      if (mockRows && t.includes("const mockChairService = {\n") && !t.includes("loadPaperPage")) {
        t = t.replace("const mockChairService = {\n", INJECT);
        // the email log and activity log have sample rows only in the documented parity mode: switch just those two methods on
        const par = /\(\w*__TURBOPACK__imported__module__[^\n]*?\["PARITY"\]/;
        t = t.replace(/(async )?loadEmailLogs \(\) \{\s*if \(!__TURBOPACK__[^\n]*?\["PARITY"\]\) return \[\];/, "$1loadEmailLogs () {").replace(/loadActivityLogs \(\) \{\s*return __TURBOPACK__[^\n]*?\["PARITY"\] \?/, "loadActivityLogs () { return true ?");
      }
      await r.fulfill({ response: res, body: t }).catch(() => {});
    });
  }
  return ctx;
}

export async function open(page, path, { settle = 2500 } = {}) {
  const resp = await page.goto(BASE + path, { waitUntil: "load", timeout: 90000 }).catch((e) => ({ error: String(e) }));
  await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}nextjs-portal,[data-nextjs-dev-tools-button],[data-next-badge-root]{display:none!important}" }).catch(() => {});
  await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, null, { timeout: 25000 }).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(settle);
  return resp;
}

export const launch = () => chromium.launch();

/** Runs in the page: layout figures used by the T0 baseline. Page coordinates at scrollY = 0. */
export function measureCompact() {
  const R = (n) => Math.round(n * 10) / 10;
  const top = (e) => R(e.getBoundingClientRect().top + window.scrollY);
  const vh = window.innerHeight, vw = window.innerWidth;
  const h1 = document.querySelector("h1");
  const hero = document.querySelector("section.hd-hero");
  const heroB = hero ? R(hero.getBoundingClientRect().bottom + window.scrollY) : null;
  const h1B = h1 ? R(h1.getBoundingClientRect().bottom + window.scrollY) : null;
  const skip = (e) => e.closest("aside, nav, header, [role=dialog]") || (hero && hero.contains(e));
  // first content block: first bordered rounded box (or table) below the title / banner
  const floor = Math.max(heroB ?? 0, h1B ?? 0) - 1;
  let block = null;
  for (const e of document.querySelectorAll("div, section, table, form, ul")) {
    if (skip(e)) continue;
    const rc = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    if (rc.width < 250 || rc.height < 40) continue;
    const t = rc.top + window.scrollY; if (t < floor) continue;
    const boxed = e.tagName === "TABLE" || (parseFloat(cs.borderTopWidth) > 0 && parseFloat(cs.borderTopLeftRadius) >= 8);
    if (!boxed) continue;
    if (!block || t < block.t) block = { t: R(t), h: R(rc.height), tag: e.tagName.toLowerCase() };
  }
  const rows = [...document.querySelectorAll("tbody tr")].filter((r) => r.cells.length > 2 && r.getBoundingClientRect().height > 20);
  const clipBottom = (el) => { let b = vh; for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if (/auto|scroll|hidden|clip/.test(o) && p !== document.documentElement && p !== document.body) b = Math.min(b, p.getBoundingClientRect().bottom); } return b; };
  const lineCount = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return new Set([...rg.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top / 4))).size; };
  let rowInfo = null;
  if (rows.length) {
    const lim = clipBottom(rows[0]);
    const info = rows.slice(0, 12).map((r) => {
      const rc = r.getBoundingClientRect(); let best = null; for (const c of r.cells) for (const e of c.querySelectorAll("*")) { if (parseInt(getComputedStyle(e).fontWeight) >= 600 && e.children.length < 2 && (!best || (e.textContent || "").length > (best.textContent || "").length)) best = e; } const cell = best || [...r.cells].sort((x, y) => y.innerText.length - x.innerText.length)[0];
      return { top: R(rc.top + window.scrollY), h: R(rc.height), lines: lineCount(cell) };
    });
    const full = rows.filter((r) => { const q = r.getBoundingClientRect(); return q.top >= 0 && q.bottom <= lim + 0.5; }).length;
    const tb = rows[0].closest("table");
    const head = tb && tb.tHead ? R(tb.tHead.getBoundingClientRect().height) : null;
    rowInfo = { count: rows.length, firstRowTop: info[0].top, firstRowH: info[0].h, fullRowsVisible: full, visibleBottom: R(lim), tableHeadH: head, titleLines: info.map((i) => i.lines), rowHeights: info.map((i) => i.h) };
  }
  const de = document.documentElement;
  // find what causes sideways page scroll
  let culprit = null;
  if (de.scrollWidth > vw + 1) {
    let best = 0;
    for (const e of document.querySelectorAll("body *")) { const rc = e.getBoundingClientRect(); if (rc.width && rc.right > vw + 1 && rc.right > best && getComputedStyle(e).position !== "fixed") { best = rc.right; culprit = `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 50)} right=${R(rc.right)}`; } }
  }
  const err = (document.body.innerText.match(/is not a function|Application error|This page could not be found|404|Something went wrong/i) || [])[0] || null;
  return { vw, vh, h1Top: h1 ? top(h1) : null, h1Bottom: h1B, heroH: hero ? R(hero.getBoundingClientRect().height) : null, heroBottom: heroB, firstBlock: block, rows: rowInfo, scrollsSideways: de.scrollWidth > vw + 1, scrollWidth: de.scrollWidth, culprit, pageH: de.scrollHeight, err, title: document.title };
}
