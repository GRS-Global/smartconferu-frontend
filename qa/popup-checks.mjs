// Opens the common dropdowns / dialogs on main pages at phone sizes and checks that what opens fits the screen and can scroll.
//   node popup-checks.mjs [--vp 390x844,844x390]      screenshots: out/responsive/popups/
import fs from "node:fs";
import { launch, newCtx, open, SLUG, assertMock } from "./layout-lib.mjs";
const S = SLUG;
const CASES = [
  ["chair-submissions", `/chair/${S}`, [["button", /^Columns/], ["button", /Export CSV/], ["menu"], ["button", /Viewing as/], ["button", /Switch conference/]]],
  ["chair-peer-review", `/chair/${S}/peer-review`, [["button", /^Columns/], ["button", /All reviews & export/], ["button", /Edit/]]],
  ["chair-paper", `/chair/${S}/submissions/DSAI-1`, [["button", /Email authors/], ["button", /^Edit$/], ["button", /Add new paper version/], ["button", /Add supporting document/]]],
  ["chair-email", `/chair/${S}/email`, [["button", /Create Custom Email/], ["button", /Send Email/]]],
  ["dashboard", `/dashboard`, [["button", /Filter by conference$/], ["button", /Filter by My roles/], ["button", /Filter by conference dates/], ["menu"]]],
  ["author-dashboard", `/conference/${S}/author`, [["button", /Add every date to your calendar/], ["link", /New Submission/]]],
  ["notifications", `/notifications`, [["button", /Emails/]]],
  ["profile", `/profile`, [["button", /Edit/]]],
  ["chair-settings", `/chair/${S}/settings`, [["button", /^Add/]]],
];
const only = process.argv.includes("--vp") ? process.argv[process.argv.indexOf("--vp") + 1].split(",") : ["390x844", "844x390"];
fs.mkdirSync("out/responsive/popups", { recursive: true });
const b = await launch(); await assertMock(b); const res = [];
for (const vs of only) {
  const [w, h] = vs.split("x").map(Number); const ctx = await newCtx(b, { width: w, height: h }, { touch: true }); const p = await ctx.newPage();
  for (const [pid, url, trig] of CASES) for (const t of trig) {
    await open(p, url, { settle: 1200 });
    const label = t[0] === "menu" ? "top menu" : String(t[1]);
    try {
      if (t[0] === "menu") { await p.getByRole("button", { name: /open menu/i }).first().click({ timeout: 3000 }); }
      else { const loc = p.getByRole(t[0], { name: t[1] }).first(); if (!(await loc.count())) { console.log(vs, pid, label, "- trigger not present"); continue; } await loc.scrollIntoViewIfNeeded().catch(() => {}); await p.evaluate(() => document.querySelectorAll("body *").forEach((e) => e.setAttribute("data-qb", "1"))); await loc.click({ timeout: 3000 }); }
      await p.waitForTimeout(600);
      const r = await p.evaluate(() => {
        const vw = innerWidth, vh = innerHeight; const c = [...document.querySelectorAll("body *")].filter((e) => !e.hasAttribute("data-qb") || e.matches("[role=dialog],[role=menu],[aria-modal=true],#mobile-main-menu")).filter((e) => { const cs = getComputedStyle(e); const q = e.getBoundingClientRect(); return (cs.position === "fixed" || cs.position === "absolute") && q.width >= 120 && q.height >= 60 && cs.visibility !== "hidden" && !e.closest("[data-nextjs-toast]"); });
        if (!c.length) return { opened: false };
        const d = c.sort((x, y) => y.getBoundingClientRect().width * y.getBoundingClientRect().height - x.getBoundingClientRect().width * x.getBoundingClientRect().height)[0]; const q = d.getBoundingClientRect();
        const sc = [d, ...d.querySelectorAll("*")].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
        const btns = [...d.querySelectorAll("button,a,input,select")].filter((e) => e.getBoundingClientRect().width > 0);
        const inScroll = (e) => { for (let x = e.parentElement; x && x !== d.parentElement; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowY) && x.scrollHeight > x.clientHeight + 2) return true; return false; };
        const out = btns.filter((e) => { const r = e.getBoundingClientRect(); return (r.bottom > vh + 1 || r.top < -1 || r.right > vw + 1 || r.left < -1) && !inScroll(e); });
        return { opened: true, el: (d.getAttribute("role") || d.tagName.toLowerCase()) + "." + String(d.className).slice(0, 40), rect: [q.left, q.top, q.right, q.bottom].map(Math.round), fitsW: q.left >= -1 && q.right <= vw + 1, fitsH: q.top >= -1 && q.bottom <= vh + 1, ownScroll: !!sc, unreachable: out.length, sample: out.slice(0, 2).map((e) => (e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 25)) };
      });
      const bad = r.opened && (!r.fitsW || r.unreachable > 0 || (!r.fitsH && !r.ownScroll));
      console.log(vs, pid, JSON.stringify(label), r.opened ? (bad ? "PROBLEM " : "fits ") + JSON.stringify(r) : "nothing new opened");
      res.push({ vp: vs, page: pid, trigger: label, ...r, bad });
      if (r.opened) await p.screenshot({ path: `out/responsive/popups/${vs}_${pid}_${label.replace(/[^a-z0-9]+/gi, "-").slice(0, 28)}.png` });
    } catch (e) { console.log(vs, pid, label, "- could not click:", String(e.message).split("\n")[0].slice(0, 70)); }
  }
  await ctx.close();
}
await b.close(); fs.writeFileSync("out/responsive/popups.json", JSON.stringify(res, null, 1));
