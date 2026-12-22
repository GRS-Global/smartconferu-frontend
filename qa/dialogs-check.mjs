// Clicks every distinct button label found in the page content (nav and sidebar left out) and checks what opens at phone sizes.
//   node dialogs-check.mjs [--vp 390x844,844x390] [--only registration,author-submissions]     screenshots: out/dialogs/<vp>/
// Uses mock data plus made-up API answers (api-fixtures.mjs); nothing leaves the machine.
import fs from "node:fs";
import path from "node:path";
import { launch, newCtx, open, SLUG, assertMock } from "./layout-lib.mjs";
import { installApi } from "./api-fixtures.mjs";
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const VP = arg("vp", "390x844,844x390").split(",").map((s) => { const [w, h] = s.split("x").map(Number); return { name: s, w, h }; });
const only = arg("only", "") ? arg("only").split(",") : null;
const rewrite = (t) => t.includes("Registration and payments need the own backend") ? t.replace(/\["DATA_SOURCE"\] !== "api"/g, '["DATA_SOURCE"] !== "api" && false') : t;
const S = SLUG;
const PAGES = [
  { id: "registration", url: `/chair/${S}/registration` },
  { id: "registration-receipts", url: `/chair/${S}/registration`, pre: async (p) => p.locator("[role=tab]").filter({ hasText: /Receipts/ }).first().click() },
  { id: "analytics", url: `/chair/${S}/analytics` },
  { id: "author-submissions-table", url: `/author/${S}/submissions`, pre: async (p) => p.getByRole("button", { name: /^Table$/ }).first().click() },
  { id: "author-submissions", url: `/author/${S}/submissions` },
  { id: "author-dashboard", url: `/conference/${S}/author` },
  { id: "chair-paper", url: `/chair/${S}/submissions/DSAI-1` },
  { id: "chair-peer-review", url: `/chair/${S}/peer-review` },
  { id: "chair-submissions", url: `/chair/${S}` },
  { id: "chair-settings", url: `/chair/${S}/settings` },
  { id: "chair-email", url: `/chair/${S}/email` },
  { id: "chair-reviewers", url: `/chair/${S}/peer-review/reviewers` },
  { id: "reviewer-dashboard", url: `/reviewer/${S}` },
  { id: "dashboard", url: "/dashboard" },
  { id: "notifications", url: "/notifications" },
  { id: "super-admin-conferences", url: "/super-admin/conferences" },
  { id: "super-admin-users", url: "/super-admin/users" },
];
const labelsOf = () => [...document.querySelectorAll("button, [role=button], [role=tab], input[type=date], summary")].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !e.closest("nav, aside, header, [data-tour-popover], [role=dialog]") && !e.disabled; }).map((e) => e.tagName === "INPUT" ? "date:" + (e.getAttribute("aria-label") || e.name || e.id || "") : (e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ")).filter((t) => t && t.length < 50);
const OUT = path.resolve("out/dialogs"); const res = [];
const b = await launch(); await assertMock(b);
for (const vp of VP) {
  fs.mkdirSync(path.join(OUT, vp.name), { recursive: true });
  const ctx = await newCtx(b, { width: vp.w, height: vp.h }, { rewrite, touch: true }); await installApi(ctx); const p = await ctx.newPage();
  for (const pg of PAGES) {
    if (only && !only.includes(pg.id)) continue;
    const prep = async () => { await open(p, pg.url, { settle: 1500 }); if (pg.pre) { await pg.pre(p).catch(() => {}); await p.waitForTimeout(800); } };
    await prep();
    const names = [...new Set(await p.evaluate(labelsOf))].filter((n) => !/^(Skip|Close|Dismiss)/i.test(n)).slice(0, 14);
    for (const name of names) {
      await prep();
      await p.evaluate(() => document.querySelectorAll("body *").forEach((e) => e.setAttribute("data-qb", "1")));
      const loc = name.startsWith("date:") ? p.locator("input[type=date]").first() : p.locator("button, [role=button], [role=tab], summary").filter({ hasText: new RegExp("^\\s*" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$") }).first();
      let rec = { vp: vp.name, page: pg.id, trigger: name };
      try {
        const before = p.url();
        await loc.click({ timeout: 2500 }); await p.waitForTimeout(700);
        if (p.url() !== before) { rec.navigated = new URL(p.url()).pathname; console.log(vp.name, pg.id.padEnd(26), JSON.stringify(name).padEnd(34), "navigates ->", rec.navigated); res.push(rec); continue; }
        const r = await p.evaluate(() => {
          const vw = innerWidth, vh = innerHeight; const vis = (e) => { const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); return q.width >= 120 && q.height >= 50 && cs.visibility !== "hidden" && cs.display !== "none"; };
          const c = [...document.querySelectorAll("body *")].filter((e) => (!e.hasAttribute("data-qb") || e.matches("[role=dialog],dialog[open],[aria-modal=true]")) && vis(e) && (["fixed", "absolute"].includes(getComputedStyle(e).position) || e.matches("dialog[open]")) && !e.closest("[data-nextjs-toast]"));
          const real = c.filter((e) => !(e.matches("button.fixed, div.fixed") && e.getBoundingClientRect().width >= vw - 2 && e.getBoundingClientRect().height >= vh - 2 && !e.querySelector("button,input,a")));
          if (!real.length) return { opened: false };
          const d = real.sort((x, y) => y.getBoundingClientRect().width * y.getBoundingClientRect().height - x.getBoundingClientRect().width * x.getBoundingClientRect().height)[0]; const q = d.getBoundingClientRect();
          const inScroll = (e) => { for (let x = e.parentElement; x && x !== d.parentElement; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowY) && x.scrollHeight > x.clientHeight + 2) return true; return false; };
          const sc = [d, ...d.querySelectorAll("*")].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
          const out = [...d.querySelectorAll("button,a,input,select")].filter((e) => { const r2 = e.getBoundingClientRect(); return r2.width > 0 && (r2.bottom > vh + 1 || r2.top < -1 || r2.right > vw + 1 || r2.left < -1) && !inScroll(e); });
          return { opened: true, el: (d.getAttribute("role") || d.tagName.toLowerCase()) + "." + String(d.className).slice(0, 36), rect: [q.left, q.top, q.right, q.bottom].map(Math.round), fitsW: q.left >= -1 && q.right <= vw + 1, fitsH: q.top >= -1 && q.bottom <= vh + 1, ownScroll: !!sc, unreachable: out.length, sample: out.slice(0, 3).map((e) => (e.getAttribute("aria-label") || e.innerText || e.tagName).trim().slice(0, 22)), sideways: document.documentElement.scrollWidth > vw + 1 };
        });
        Object.assign(rec, r);
        rec.bad = r.opened && (!r.fitsW || r.unreachable > 0 || (!r.fitsH && !r.ownScroll) || r.sideways);
        if (r.opened) await p.screenshot({ path: path.join(OUT, vp.name, `${pg.id}__${name.replace(/[^a-z0-9]+/gi, "-").slice(0, 30)}.png`) }).catch(() => {});
        console.log(vp.name, pg.id.padEnd(26), JSON.stringify(name).padEnd(34), r.opened ? (rec.bad ? "PROBLEM " : "fits ") + JSON.stringify({ rect: r.rect, own: r.ownScroll, unreachable: r.unreachable, sample: r.sample }) : "nothing opened");
      } catch (e) { rec.error = String(e.message).split("\n")[0].slice(0, 60); console.log(vp.name, pg.id.padEnd(26), JSON.stringify(name).padEnd(34), "could not click:", rec.error); }
      res.push(rec);
    }
  }
  await ctx.close(); fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(res, null, 1));
}
await b.close();
