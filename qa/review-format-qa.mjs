// Review form: formatting (bold, lists, symbols, equations, paste), the preview before sending, and what the chair's page keeps. Needs the mock app on NEXT.
import { mkdirSync } from "node:fs";
import { NEXT, VIEWPORTS } from "./pages.mjs";
import { launch, newContext, openStable } from "./lib.mjs";
import { makePdf } from "./qa-pdf.mjs";

mkdirSync("out/fmt", { recursive: true });
const b = await launch(); const r = {}; const errors = [];
// The mock app has no AI: its "not available" error is swapped for a sample answer, to see the comparison.
const ANSWER = { versions: [{ style: "Polished", text: "The paper is good. The F1 of 0.87 is not explained in Section 3.2. It uses \\(x^2\\)" }, { style: "Concise", text: "The paper is good. The F1 of 0.87 is unexplained." }], improvements: ["Subject-verb agreement"], suggestions: [] };
const sampleAi = (pg) => pg.route(/\.js(\?|$)/, async (route) => { const res = await route.fetch(); const body = await res.text(); await route.fulfill({ response: res, body: body.replace(/throw new Error\("Smart Assist isn.t available in this mode\."\)/, () => `return ${JSON.stringify(ANSWER)}`) }); });
const open = async (vp, path, before) => {
  const ctx = await newContext(b, vp, true);
  await ctx.route("**/__qa-paper.pdf", (x) => x.fulfill({ status: 200, contentType: "application/pdf", body: makePdf(1) }));
  // The guided tour starts by itself on a chair's first visit and moves to Settings: it counts as seen here.
  await ctx.addInitScript(() => { const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return get.call(this, k) ?? (/tour/i.test(k) ? JSON.stringify({ welcomed: true }) : null); }; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(10000); pg.on("pageerror", (e) => errors.push(e.message));
  pg.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  if (before) await before(pg);
  await openStable(pg, NEXT + path);
  await pg.locator("#rfp-f-summary").waitFor({ timeout: 45000 });
  return pg;
};

async function reviewer() {
  const pg = await open(VIEWPORTS[0], "/reviewer/demo-nets-2026/review/NETS-121");
  const box = pg.locator("#rfp-f-summary"), bar = pg.getByRole("toolbar", { name: /Review of the submission/ });
  await box.click();
  await bar.getByRole("button", { name: "Bold" }).click(); await pg.keyboard.type("Major issues"); await bar.getByRole("button", { name: "Bold" }).click();
  await pg.keyboard.press("Enter");
  await bar.getByRole("button", { name: "Bulleted list" }).click();
  await pg.keyboard.type("The split is unclear"); await pg.keyboard.press("Enter"); await pg.keyboard.type("Error of ");
  await bar.getByRole("button", { name: "Insert a symbol" }).click(); await pg.getByRole("button", { name: "Insert σ", exact: true }).click(); await pg.getByRole("button", { name: "Insert ²", exact: true }).click();
  await pg.screenshot({ path: "out/fmt/editor.png" });
  await pg.keyboard.press("Escape"); r.symbolsClose = (await pg.getByRole("button", { name: "Insert σ", exact: true }).count()) === 0;
  await pg.keyboard.press("Enter"); await pg.keyboard.press("Enter");
  await bar.getByRole("button", { name: "Numbered list" }).click(); await pg.keyboard.type("First"); await pg.keyboard.press("Enter"); await pg.keyboard.type("Second <b>x</b>");
  r.editorHtml = await box.innerHTML();
  // Paste from a web page: scripts, colours and images go, bold and lists stay.
  await pg.locator("#rfp-f-to-chair").click();
  await pg.evaluate(() => { const d = new DataTransfer(); d.setData("text/html", '<p style="color:red">Pasted <strong>bold</strong><img src=x onerror="window.__bad=1"></p><ul><li>one</li><li>two</li></ul><script>window.__bad=1</script>'); document.querySelector("#rfp-f-to-chair").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); });
  r.pasted = await pg.locator("#rfp-f-to-chair").innerHTML();
  r.scriptRan = await pg.evaluate(() => Boolean(window.__bad));
  for (const g of await pg.locator("[role=radiogroup]:visible").all()) { const s = g.getByRole("radio"); await s.nth((await s.count()) - 3).click(); }
  await pg.getByRole("button", { name: "High", exact: true }).click();
  await pg.getByRole("button", { name: "Preview and submit" }).click();
  const dlg = pg.getByRole("dialog", { name: "Check your review" });
  r.preview = (await dlg.innerText()).replace(/\s+/g, " ");
  r.previewLists = [await dlg.locator("ul li").count(), await dlg.locator("ol li").count(), await dlg.locator("strong").count()];
  await pg.waitForTimeout(300); await pg.screenshot({ path: "out/fmt/preview.png" });
  await dlg.getByRole("button", { name: /Go back and edit/ }).click();
  r.notSentYet = await pg.getByRole("button", { name: "Preview and submit" }).count();
  await pg.getByRole("button", { name: "Preview and submit" }).click(); await dlg.getByRole("button", { name: "Submit review" }).click();
  await pg.getByRole("button", { name: "Preview and update" }).waitFor({ timeout: 10000 }); r.sent = true;
}
async function chair() {
  const pg = await open(VIEWPORTS[0], "/submissions/DSAI-6/chair/review/add");
  await pg.locator("#rfp-f-summary").click(); await pg.keyboard.type("Plain line"); await pg.keyboard.press("Enter"); await pg.keyboard.type("- dash point"); await pg.waitForTimeout(900);
  await pg.reload(); await pg.getByRole("button", { name: "Continue draft" }).click();
  r.chairDraft = await pg.locator("#rfp-f-summary").innerHTML();
  await pg.getByRole("button", { name: "Polish with Smart Assist" }).click(); await pg.waitForTimeout(500);
  r.polishOpens = await pg.getByRole("dialog", { name: "Polish with Smart Assist" }).count();
}
async function phone() {
  const pg = await open(VIEWPORTS[2], "/reviewer/demo-nets-2026/review/NETS-120");
  await pg.locator("#rfp-f-summary").scrollIntoViewIfNeeded(); await pg.getByRole("button", { name: "Insert a symbol" }).first().click();
  r.phoneOverflow = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await pg.screenshot({ path: "out/fmt/phone.png" });
}
async function polish() {
  const pg = await open(VIEWPORTS[0], "/submissions/DSAI-6/chair/review/add", sampleAi);
  await pg.locator("#rfp-f-summary").click(); await pg.keyboard.type("The paper are good. The F1 of 0.87 is not explain in Section 3.2. It use "); await pg.getByRole("button", { name: "Insert an equation" }).first().click(); await pg.locator("#equation-code").fill("x^2"); await pg.getByRole("button", { name: "Insert equation" }).click();
  await pg.getByRole("button", { name: "Polish with Smart Assist" }).click();
  const dlg = pg.getByRole("dialog", { name: "Polish with Smart Assist" }); await dlg.locator("ins").first().waitFor({ timeout: 10000 });
  r.removed = await dlg.locator("div > del").allInnerTexts(); r.polishEquations = await dlg.locator(".katex").count(); r.added = await dlg.locator("div > ins").allInnerTexts();
  await pg.screenshot({ path: "out/fmt/polish.png" });
  await dlg.getByRole("button", { name: /Edit this version/ }).click(); await dlg.getByLabel("Enhanced review").fill("The paper is good. Edited by hand.");
  await dlg.getByRole("button", { name: /Show the changes/ }).click(); r.editKept = (await dlg.getByRole("region").innerText()).includes("Edited by hand");
  await dlg.getByRole("button", { name: /Use this version/ }).click(); r.applied = await pg.locator("#rfp-f-summary").innerText();
}
async function equations() {
  const pg = await open(VIEWPORTS[0], "/submissions/DSAI-6/chair/review/add");
  const box = pg.locator("#rfp-f-summary"), dlg = pg.getByRole("dialog", { name: /equation/i }), field = pg.locator("#equation-code");
  const start = () => pg.getByRole("toolbar", { name: /Review of the submission/ }).getByRole("button", { name: "Insert an equation" }).click();
  const e = r.eq = {};
  e.libraryBefore = await pg.evaluate(() => performance.getEntriesByType("resource").filter((x) => /katex/i.test(x.name)).length);
  await box.click(); await pg.keyboard.type("The loss is"); await pg.keyboard.press("Space");
  // A fraction from the buttons: Tab goes from one box to the next.
  await start(); await dlg.getByRole("button", { name: "Fraction", exact: true }).click();
  await pg.waitForTimeout(500); e.insertOffWhileOpen = await dlg.getByRole("button", { name: "Insert equation" }).isDisabled();
  await pg.screenshot({ path: "out/fmt/eq-dialog-open.png" });
  await pg.keyboard.type("a+1"); await pg.keyboard.press("Tab"); await pg.keyboard.type("b"); e.code = await field.inputValue();
  await dlg.getByRole("button", { name: "Insert equation" }).click();
  await pg.keyboard.type(" and it is fine."); await box.locator(".katex").first().waitFor();
  // A matrix typed as code, with its $ marks, alone on its line.
  await pg.keyboard.press("Enter"); await start();
  await field.fill("$$A = \\begin{bmatrix} 1 & 2 \\\\ (3) & \\frac{x}{y} \\end{bmatrix}$$"); await pg.waitForTimeout(200);
  await pg.screenshot({ path: "out/fmt/eq-dialog.png" });
  await dlg.getByRole("button", { name: "Insert equation" }).click();
  await pg.keyboard.press("Enter"); await pg.keyboard.type("After it.");
  e.lines = (await box.innerText()).split("\n").length; e.count = await box.locator("[data-tex]").count();
  await pg.screenshot({ path: "out/fmt/eq-editor.png" });
  // Mistakes and unsafe commands.
  await start(); await field.fill("\\frac{a"); e.problem = await dlg.getByRole("region").innerText(); e.offOnProblem = await dlg.getByRole("button", { name: "Insert equation" }).isDisabled();
  await field.fill("\\href{javascript:window.__bad=1}{x} \\includegraphics{http://x.test/a.png}"); await pg.waitForTimeout(200); e.links = await dlg.locator("a, img").count();
  await field.fill("<img src=x onerror=window.__bad=1>"); await pg.waitForTimeout(200); e.img = await dlg.locator("img").count(); e.scriptRan = await pg.evaluate(() => Boolean(window.__bad));
  await pg.keyboard.press("Escape"); e.afterCancel = await box.locator("[data-tex]").count(); e.focusBack = await pg.evaluate(() => document.activeElement?.id);
  // Change one: by click, and with the keyboard.
  await box.locator("[data-tex]").first().click(); e.editing = await field.inputValue(); await field.fill("\\frac{a+1}{c}"); await dlg.getByRole("button", { name: "Update equation" }).click();
  e.changed = await box.locator("[data-tex]").first().getAttribute("data-tex"); e.countAfterChange = await box.locator("[data-tex]").count();
  await box.locator("[data-tex]").nth(1).focus(); await pg.keyboard.press("Enter"); e.keyboardOpens = (await field.inputValue()).startsWith("A ="); await pg.keyboard.press("Escape");
  // Undo and redo of an insert.
  await box.click(); await pg.keyboard.press("Control+End"); await start(); await field.fill("z^2"); await dlg.getByRole("button", { name: "Insert equation" }).click();
  await pg.keyboard.press("Control+z"); e.undone = await box.locator("[data-tex]").count(); await pg.keyboard.press("Control+y"); await pg.waitForTimeout(200); e.redone = [await box.locator("[data-tex]").count(), await box.locator(".katex").count()];
  await pg.keyboard.press("Control+z");
  // Copy and paste into the other box, and from a page that draws equations.
  await pg.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await box.click(); await pg.keyboard.press("Control+a"); await pg.keyboard.press("Control+c"); await pg.locator("#rfp-f-to-chair").click(); await pg.keyboard.press("Control+v"); await pg.waitForTimeout(300);
  e.pasted = await pg.locator("#rfp-f-to-chair [data-tex]").evaluateAll((l) => l.map((x) => x.dataset.tex)); e.pastedText = (await pg.locator("#rfp-f-to-chair").innerText()).slice(-10);
  await pg.keyboard.press("Control+a"); await pg.keyboard.press("Delete");
  await pg.evaluate(() => { const d = new DataTransfer(); d.setData("text/html", '<p>Web <span class="katex"><span class="katex-mathml"><math><semantics><mi>q</mi><annotation encoding="application/x-tex">q_{1}</annotation></semantics></math></span><span class="katex-html">q1</span></span> end</p>'); document.querySelector("#rfp-f-to-chair").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); });
  e.fromWeb = await pg.locator("#rfp-f-to-chair [data-tex]").evaluateAll((l) => l.map((x) => x.dataset.tex));
  // The draft keeps it, and the preview draws it.
  await pg.waitForTimeout(900); await pg.reload(); await pg.getByRole("button", { name: "Continue draft" }).click(); await box.locator(".katex").nth(1).waitFor(); e.draft = await box.locator("[data-tex]").evaluateAll((l) => l.map((x) => x.dataset.tex)); e.draftText = (await box.innerText()).includes("After it.");
  for (const g of await pg.locator("[role=radiogroup]:visible").all()) { const o = g.getByRole("radio"); await o.nth((await o.count()) - 3).click(); }
  const high = pg.getByRole("button", { name: "High", exact: true }); if (await high.count()) await high.first().click();
  await pg.getByRole("button", { name: "Preview and submit" }).click(); const pre = pg.getByRole("dialog", { name: "Check your review" });
  await pre.locator(".katex-display").first().waitFor({ timeout: 8000 }); e.preview = [await pre.locator(".katex").count(), await pre.locator(".katex-display").count(), await pre.locator(".katex-error").count()];
  await pg.waitForTimeout(300); await pg.screenshot({ path: "out/fmt/eq-preview.png" });
}
async function equationsPhone() {
  const pg = await open(VIEWPORTS[2], "/reviewer/demo-nets-2026/review/NETS-120");
  await pg.locator("#rfp-f-summary").click(); await pg.getByRole("button", { name: "Insert an equation" }).first().click();
  await pg.locator("#equation-code").fill("\\begin{bmatrix} 1000000 & 2000000 & 3000000 & 4000000 & 5000000 & 6000000 \\end{bmatrix}"); await pg.waitForTimeout(400);
  await pg.screenshot({ path: "out/fmt/eq-phone-dialog.png" });
  await pg.getByRole("button", { name: "Insert equation" }).click(); await pg.waitForTimeout(300);
  r.eqPhoneOverflow = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); await pg.screenshot({ path: "out/fmt/eq-phone.png" });
  await pg.keyboard.type(" in a sentence that goes on.");
  for (const g of await pg.locator("[role=radiogroup]:visible").all()) { const o = g.getByRole("radio"); await o.nth((await o.count()) - 3).click(); }
  await pg.getByRole("button", { name: "High", exact: true }).click(); await pg.getByRole("button", { name: "Preview and submit" }).click();
  const pre = pg.getByRole("dialog", { name: "Check your review" }); await pre.locator(".katex").first().waitFor(); await pg.waitForTimeout(300);
  r.eqPhonePreview = await pre.evaluate((d) => { const l = d.querySelector(".max-h-\\[60vh\\]"); return [d.scrollWidth - d.clientWidth, l.scrollWidth - l.clientWidth]; }); await pg.screenshot({ path: "out/fmt/eq-phone-preview.png" });
}
for (const [name, f] of Object.entries({ reviewer, chair, phone, polish, equations, equationsPhone }).filter(([n]) => !process.argv[2] || n === process.argv[2])) await f().catch((e) => { r[name + "Failed"] = String(e).slice(0, 1800); });
r.errors = [...new Set(errors)];
console.log(JSON.stringify(r, null, 1)); await b.close();
