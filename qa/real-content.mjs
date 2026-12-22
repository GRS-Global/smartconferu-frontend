// Pages that show nothing useful on plain mock data, shown here with made-up API answers (qa/api-fixtures.mjs) in the test browser only.
//   node real-content.mjs [--vp 390x844,1536x740] [--only analytics,super-admin]     screenshots: out/real/<viewport>/<id>.png, report: out/real/report.json
//   node responsive-audit.mjs --sheets --src out/real --per 12 --cols 4              contact sheets
// How: every call to http://localhost:3000 is answered by the route handler (nothing leaves the machine); the Registration guard and the
// mock CFP / request fixtures are switched on by rewriting the downloaded JS chunk in the browser. Repo files are not touched.
import fs from "node:fs";
import path from "node:path";
import { launch, newCtx, open, SLUG, assertMock } from "./layout-lib.mjs";
import { installApi, unknown } from "./api-fixtures.mjs";
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const VP = (arg("vp", "390x844,844x390,768x1024,1280x600,1536x740,2560x1300")).split(",").map((s) => { const [w, h] = s.split("x").map(Number); return { name: s, w, h }; });
const only = arg("only", "") ? arg("only").split(",") : null;
const OUT = path.resolve("out/real");

const rewrite = (t) => {
  if (t.includes("Registration and payments need the own backend")) t = t.replace(/\["DATA_SOURCE"\] !== "api"/g, '["DATA_SOURCE"] !== "api" && false');
  if (t.includes("mockCfpService") || t.includes("mockConferenceRequestService")) t = t.replace(/[\w$.\[\]"()]*\.env\.NEXT_PUBLIC_MOCK_FIXTURES === "parity"/g, "true");
  return t;
};
const SA = ["", "/conferences", "/conferences/c1", "/conferences/c1/papers/p1", "/users", "/users/u1", "/admins", "/audit-log", "/conference-requests", "/license-requests", "/cfp-review", "/deletion-requests", "/profile-verification", "/institutions", "/societies", "/research-areas", "/email-templates", "/system-notice", "/notifications", "/account"];
const PAGES = [
  ...SA.map((s) => ({ id: "super-admin" + (s ? s.replace(/\//g, "-") : "-dashboard"), url: "/super-admin" + s })),
  { id: "chair-registration", url: `/chair/${SLUG}/registration` },
  { id: "chair-registration-settings-tab", url: `/chair/${SLUG}/registration`, click: /Payment Receipts|Receipts/ },
  { id: "chair-analytics", url: `/chair/${SLUG}/analytics` },
  ...["Submissions", "Rounds", "Authors", "Institutions", "Countries", "Region", "Review", "Compare"].map((t) => ({ id: "chair-analytics-" + t.toLowerCase(), url: `/chair/${SLUG}/analytics`, tab: t })),
  { id: "cfp-manager", url: `/cfp-manager/${SLUG}` },
  { id: "my-requests-id", url: "/my-requests/1" },
  { id: "my-requests", url: "/my-requests" },
  { id: "cfp-list", url: "/cfp" },
];
const b = await launch(); await assertMock(b); const results = [];
for (const vp of VP) {
  fs.mkdirSync(path.join(OUT, vp.name), { recursive: true });
  const ctx = await newCtx(b, { width: vp.w, height: vp.h }, { rewrite }); await installApi(ctx); const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 100)));
  for (const pg of PAGES) {
    if (only && !only.some((o) => pg.id.includes(o))) continue;
    errs.length = 0;
    await open(p, pg.url, { settle: 2200 });
    if (pg.tab) { await p.locator("button:not(nav button):not(aside button)").filter({ hasText: new RegExp("^\\s*" + pg.tab + "\\s*$") }).last().click({ timeout: 4000 }).catch(() => console.log("   (tab not found: " + pg.tab + ")")); await p.waitForTimeout(1200); }
    if (pg.click) { await p.locator("[role=tab]").filter({ hasText: pg.click }).first().click({ timeout: 4000 }).catch(() => console.log("   (click target not found)")); await p.waitForTimeout(1000); }
    const m = await p.evaluate(() => { const de = document.documentElement; const r = (e) => e.getBoundingClientRect(); const bad = [...document.querySelectorAll("table")].filter((t) => { if (!r(t).width) return false; let sc = false; for (let x = t.parentElement; x && x !== document.body; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowX)) sc = true; return !sc && t.scrollWidth > innerWidth + 2; }).length; return { sideways: de.scrollWidth > innerWidth + 1, scrollW: de.scrollWidth, tablesNoScroll: bad, pageH: de.scrollHeight, head: document.body.innerText.replace(/\s+/g, " ").slice(0, 80), err: (document.body.innerText.match(/couldn.t load|isn.t available|not found|couldn.t find|SYSTEM UPDATE IN PROGRESS|need the own backend|Something went wrong/i) || [])[0] || null }; });
    const rec = { id: pg.id, vp: vp.name, final: new URL(p.url()).pathname, pageErrors: [...errs], ...m }; results.push(rec);
    await p.screenshot({ path: path.join(OUT, vp.name, pg.id + ".png") }).catch(() => {});
    if (vp.w <= 1024 && m.pageH > vp.h + 40) await p.screenshot({ path: path.join(OUT, vp.name, pg.id + "__full.png"), fullPage: true, clip: { x: 0, y: 0, width: Math.max(vp.w, m.scrollW), height: Math.min(m.pageH, 4000) } }).catch(() => {});
    console.log(vp.name.padEnd(9), pg.id.padEnd(40), m.sideways ? "SIDEWAYS " + m.scrollW : "ok", m.tablesNoScroll ? "TABLE-NOSCROLL" : "", m.err ? "[" + m.err + "]" : "", rec.pageErrors[0] ? "ERR " + rec.pageErrors[0] : "");
  }
  await ctx.close();
}
await b.close(); fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(results, null, 1)); console.log("unanswered api calls:", [...unknown].join(", "));
