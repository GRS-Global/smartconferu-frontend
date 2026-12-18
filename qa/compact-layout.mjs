// T0 / T7: measures where the content starts and how many table rows fit, for the pages in the plan
// (docs/tasks/2026-12-17-compact-workspace-layout.md in the backend repo).
//
//   node compact-layout.mjs [--label before] [--page chair-submissions,chair-peer-review] [--pin both|0|1] [--vp 1536x740,390x844] [--shots]
//
// Prints one line per page / size / menu state and writes out/compact-layout-<label>.json (+ screenshots with --shots in out/compact/<label>/).
// Compare two labels:  node compact-layout.mjs --diff before after
// Mock data only (see layout-lib.mjs for the server command). Each figure is a page coordinate with the page at scrollY = 0.
import fs from "node:fs";
import path from "node:path";
import { launch, newCtx, open, measureCompact, SLUG, BASE, assertMock } from "./layout-lib.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : (process.argv[i + 1]?.startsWith("--") ? true : process.argv[i + 1] ?? true); };
const S = SLUG;
export const PAGES = [
  // [id, path, kind]  kind: "list" = counted rows; "block" = first content block
  ["chair-submissions", `/chair/${S}`, "list"],
  ["chair-peer-review", `/chair/${S}/peer-review`, "list"],
  ["chair-reviewers", `/chair/${S}/peer-review/reviewers`, "list"],
  ["chair-registration", `/chair/${S}/registration`, "list"],
  ["chair-email-logs", `/chair/${S}/settings/email-logs`, "list"],
  ["chair-initial-check", `/chair/${S}/initial-check`, "list"],
  ["chair-plagiarism", `/chair/${S}/plagiarism`, "list"],
  ["chair-dashboard", `/conference/${S}/chair`, "block"],
  ["chair-activity-logs", `/chair/${S}/settings/activity-logs`, "list"],
  ["chair-peer-review-manage", `/chair/${S}/peer-review/manage`, "block"],
  ["chair-settings-review", `/chair/${S}/settings/review`, "block"],
  ["chair-initial-check-detail", `/chair/${S}/initial-check/DSAI-1`, "block"],
  ["chair-plagiarism-detail", `/chair/${S}/plagiarism/DSAI-3`, "block"],
  ["chair-analytics", `/chair/${S}/analytics`, "block"],
  ["chair-cfp-manager", `/cfp-manager/${S}`, "block"],
  ["chair-certificates", `/chair/${S}/certificates`, "block"],
  ["chair-certificates-distribute", `/chair/${S}/certificates/distribute`, "block"],
  ["chair-paper", `/chair/${S}/submissions/DSAI-1`, "block"],
  ["author-dashboard", `/conference/${S}/author`, "block"],
  ["author-submissions", `/author/${S}/submissions`, "list"],
  ["author-paper", `/author/${S}/submissions/DSAI-77`, "block"],
  ["author-certificates", `/author/${S}/certificates`, "block"],
  ["reviewer-dashboard", `/reviewer/${S}`, "list"],
  ["reviewer-reviews", `/reviewer/${S}/reviews`, "list"], // the demo conference has no reviews assigned in mock data
  ["reviewer-reviews-nets", `/reviewer/demo-nets-2026/reviews`, "list"],
  ["my-certificates", `/my-certificates`, "block"],
];
const VPS = String(arg("vp", "1280x600,1536x740,1920x950,390x844")).split(",").map((s) => { const [w, h] = s.split("x").map(Number); return { w, h }; });

if (arg("diff", false) && process.argv.includes("--diff")) {
  const i = process.argv.indexOf("--diff"); const [a, b] = [process.argv[i + 1], process.argv[i + 2]];
  const A = JSON.parse(fs.readFileSync(`out/compact-layout-${a}.json`, "utf8")), B = JSON.parse(fs.readFileSync(`out/compact-layout-${b}.json`, "utf8"));
  const key = (r) => `${r.page}|${r.vp}|${r.pinned}`; const mb = new Map(B.map((r) => [key(r), r]));
  const f = (r) => r ? (r.rows ? `row@${r.rows.firstRowTop} rows=${r.rows.fullRowsVisible}` : `block@${r.firstBlock?.t ?? "-"}`) : "-";
  console.log("page | vp | menu | before | after | first-content change (px, negative = higher)");
  for (const r of A) { const n = mb.get(key(r)); const d = (n?.rows?.firstRowTop ?? n?.firstBlock?.t ?? NaN) - (r.rows?.firstRowTop ?? r.firstBlock?.t ?? NaN); console.log(`${r.page} | ${r.vp} | ${r.pinned ? "pinned" : "rail"} | ${f(r)} | ${f(n)} | ${Number.isNaN(d) ? "-" : d}`); }
  process.exit(0);
}

const label = arg("label", "before");
const only = arg("page", "") ? String(arg("page")).split(",") : null;
const pins = arg("pin", "both") === "both" ? [false, true] : [arg("pin") === "1"];
const shots = process.argv.includes("--shots");
const outDir = path.resolve("out"); fs.mkdirSync(outDir, { recursive: true });
if (shots) fs.mkdirSync(path.join(outDir, "compact", label), { recursive: true });

const browser = await launch(); await assertMock(browser);
const results = [];
console.log(`label=${label} base=${BASE} conference=${S}`);
for (const vp of VPS) {
  for (const pinned of pins) {
    if (vp.w < 1024 && pinned) continue; // below 1024 the menu is a drawer: pinning does not apply
    const ctx = await newCtx(browser, { width: vp.w, height: vp.h }, { pinned });
    const page = await ctx.newPage();
    for (const [id, p, kind] of PAGES) {
      if (only && !only.includes(id)) continue;
      let m;
      for (let attempt = 0; attempt < 2; attempt++) { // a hot reload by someone editing the code can disturb one run: retry once
        try { await open(page, p); m = await page.evaluate(measureCompact); if (!m.err || attempt) break; } catch (e) { m = { err: String(e).slice(0, 120) }; }
      }
      const r = { page: id, path: p, kind, vp: `${vp.w}x${vp.h}`, pinned, ...m };
      results.push(r);
      if (shots) await page.screenshot({ path: path.join(outDir, "compact", label, `${id}_${vp.w}x${vp.h}_${pinned ? "pin" : "rail"}.png`) }).catch(() => {});
      const rows = m.rows;
      console.log(`${id.padEnd(30)} ${r.vp.padEnd(9)} ${pinned ? "pinned" : "rail  "} title@${m.h1Top ?? "-"} banner=${m.heroH ?? "-"} first-block@${m.firstBlock?.t ?? "-"} ` +
        (rows ? `first-row@${rows.firstRowTop} rowH=${rows.firstRowH} full-rows=${rows.fullRowsVisible}/${rows.count} title-lines=[${rows.titleLines.slice(0, 6)}] ` : kind === "list" ? "NO ROWS " : "") +
        `sideways=${m.scrollsSideways ? "YES(" + m.scrollWidth + ") " + (m.culprit ?? "") : "no"}${m.err ? "  PAGE-SAYS: " + m.err : ""}`);
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(path.join(outDir, `compact-layout-${label}.json`), JSON.stringify(results, null, 1));
console.log(`wrote out/compact-layout-${label}.json (${results.length} measurements)`);
