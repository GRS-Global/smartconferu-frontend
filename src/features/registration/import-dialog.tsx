"use client";

import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { saveBlob, toCsv } from "@/features/certificates/bulk/export-files";
import { readTableFile } from "@/features/certificates/bulk/table-file";
import { registrations } from "@/services/registrations";
import type { AuthorRow, ImportResult } from "@/types/registration";
import { COLUMNS, readSheet, templateRows, templateXlsx, type ReadSheet } from "./import-sheet";

/* Import registrations and payments from a sheet, in three steps: download the template (Excel or CSV, already filled with every author
   of every accepted paper and what is recorded for them), fill it in and upload it, then check what will change and save. Nothing is
   saved until every row reads correctly. */

type Step = { at: "start" } | { at: "checking" } | { at: "preview"; sheet: ReadSheet; fileName: string; result: ImportResult } | { at: "saving"; sheet: ReadSheet; fileName: string; result: ImportResult };

const FIELD_NAMES: Record<string, string> = Object.fromEntries(COLUMNS.map((c) => [c.key, c.header]));

export function ImportDialog({ slug, acronym, authorCount, loadRows, onClose, onDone }: {
  slug: string;
  acronym: string;
  /** How many authors the template lists. */
  authorCount: number;
  /** Reads every author of every accepted paper (the page only holds the papers on screen). */
  loadRows: () => Promise<AuthorRow[]>;
  onClose: () => void;
  /** After saving: reload the records, then say how many changed. */
  onDone: (result: ImportResult) => Promise<void>;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ at: "start" });
  const [error, setError] = useState("");
  const base = `${acronym || "conference"} registrations`.replace(/[\\/:*?"<>|]/g, "_");

  const [preparing, setPreparing] = useState(false);
  const download = async (kind: "xlsx" | "csv") => {
    setError("");
    setPreparing(true);
    try {
      const data = templateRows(await loadRows());
      if (kind === "csv") saveBlob(toCsv(COLUMNS.map((c) => c.header), data), `${base}.csv`);
      else saveBlob(await templateXlsx(data), `${base}.xlsx`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't prepare the template. Try again.");
    } finally {
      setPreparing(false);
    }
  };

  const upload = async (f: File) => {
    setError("");
    setStep({ at: "checking" });
    try {
      const sheet = readSheet(await readTableFile(f));
      if (sheet.missing.length) throw new Error(`The file has no ${sheet.missing.join(", ")} column. Please use the template.`);
      if (sheet.rows.length === 0) throw new Error("No author in the file has a Payment (Paid, Not paid or Waived), so there is nothing to import.");
      const result = await registrations.importRows(slug, sheet.rows, false);
      setStep({ at: "preview", sheet, fileName: f.name, result });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that file.");
      setStep({ at: "start" });
    }
  };

  const apply = async () => {
    if (step.at !== "preview") return;
    setStep({ ...step, at: "saving" });
    setError("");
    try {
      const result = await registrations.importRows(slug, step.sheet.rows, true);
      await onDone(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the import.");
      setStep({ ...step, at: "preview" });
    }
  };

  const preview = step.at === "preview" || step.at === "saving" ? step : null;
  const changes = preview ? preview.result.counts.new + preview.result.counts.update : 0;
  const blocked = preview ? preview.result.counts.error > 0 : true;

  return (
    <Modal title="Import registrations" subtitle="Record many payments at once from a spreadsheet." icon={FileSpreadsheet} onClose={onClose} maxWidth="max-w-2xl" closeOnBackdrop={!preview}
      actions={preview ? (
        <>
          <Button variant="outline" size="sm" disabled={step.at === "saving"} onClick={() => { setStep({ at: "start" }); setError(""); }}>Choose another file</Button>
          <Button size="sm" disabled={blocked || changes === 0 || step.at === "saving"} onClick={() => { void apply(); }}>
            {step.at === "saving" ? <><Loader2 size="0.875rem" className="animate-spin" aria-hidden="true" />Saving…</> : `Save ${changes} change${changes === 1 ? "" : "s"}`}
          </Button>
        </>
      ) : undefined}>
      {!preview ? (
        <div className="space-y-4">
          <StepCard n={1} title="Download the template">
            <p className="mb-3 text-xs text-ink-muted">It already lists every author of every accepted paper ({authorCount}) with what is recorded for them. The second sheet explains each column.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={preparing} onClick={() => { void download("xlsx"); }}>{preparing ? <Loader2 size="0.875rem" className="animate-spin" aria-hidden="true" /> : <Download size="0.875rem" aria-hidden="true" />}Excel template (.xlsx)</Button>
              <Button size="sm" variant="outline" disabled={preparing} onClick={() => { void download("csv"); }}><Download size="0.875rem" aria-hidden="true" />CSV template</Button>
            </div>
          </StepCard>
          <StepCard n={2} title="Fill in the payments">
            <ul className="list-disc space-y-1 pl-4 text-xs text-ink-muted">
              <li>Keep <b className="text-ink-soft">Paper ID</b> and <b className="text-ink-soft">Email</b> as they are: they find the author.</li>
              <li><b className="text-ink-soft">Payment</b>: Paid, Not paid or Waived. Authors with an empty Payment are skipped.</li>
              <li><b className="text-ink-soft">Fee</b> is before tax. <b className="text-ink-soft">Taxes</b> like <span className="rounded bg-canvas px-1 font-semibold text-ink-soft">GST 18%; VAT 5%</span>, or empty for no tax.</li>
              <li>Dates as 2026-12-01 or 01/12/2026.</li>
            </ul>
          </StepCard>
          <StepCard n={3} title="Upload it and check">
            <p className="mb-3 text-xs text-ink-muted">Excel (.xlsx) or CSV. You will see every change before anything is saved.</p>
            <Button size="sm" disabled={step.at === "checking"} onClick={() => file.current?.click()}>
              {step.at === "checking" ? <><Loader2 size="0.875rem" className="animate-spin" aria-hidden="true" />Checking the file…</> : <><Upload size="0.875rem" aria-hidden="true" />Upload the filled sheet</>}
            </Button>
            <input ref={file} type="file" hidden accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
          </StepCard>
          {error && <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger-ink">{error}</p>}
        </div>
      ) : (
        <Preview preview={preview} error={error} />
      )}
    </Modal>
  );
}

function StepCard({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-3.5 rounded-xl border border-line p-4">
      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-extrabold text-primary">{n}</span>
      <div className="min-w-0 flex-1">
        <h4 className="mb-1 text-sm font-extrabold text-navy">{title}</h4>
        {children}
      </div>
    </section>
  );
}

function Preview({ preview, error }: { preview: { sheet: ReadSheet; fileName: string; result: ImportResult }; error: string }) {
  const { sheet, fileName, result } = preview;
  const { counts } = result;
  const listed = result.rows.filter((r) => r.status !== "unchanged").sort((a, b) => (a.status === "error" ? -1 : 0) - (b.status === "error" ? -1 : 0));
  const tiles = [
    ["New", counts.new, "text-primary"],
    ["Changed", counts.update, "text-primary"],
    ["No change", counts.unchanged, "text-ink-muted"],
    ["With a problem", counts.error, counts.error ? "text-danger-ink" : "text-ink-muted"],
  ] as const;
  return (
    <div className="space-y-4">
      <p className="text-xs text-ink-muted"><b className="text-ink-soft">{fileName}</b>: {sheet.rows.length} author{sheet.rows.length === 1 ? "" : "s"} read{sheet.skipped ? `, ${sheet.skipped} skipped (empty Payment)` : ""}.{sheet.unknown.length ? ` Ignored columns: ${sheet.unknown.join(", ")}.` : ""}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map(([label, n, tone]) => (
          <div key={label} className="rounded-xl border border-line px-3 py-2.5">
            <div className={`text-lg font-extrabold ${tone}`}>{n}</div>
            <div className="text-xs text-ink-muted">{label}</div>
          </div>
        ))}
      </div>
      {counts.error > 0 ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger-ink"><AlertTriangle size="1rem" className="mt-0.5 shrink-0" aria-hidden="true" />Fix the rows with a problem in your sheet and upload it again. Nothing is saved until every row is right.</p>
      ) : counts.new + counts.update === 0 ? (
        <p className="flex items-center gap-2 rounded-xl bg-canvas px-3.5 py-2.5 text-sm font-semibold text-ink-muted"><CheckCircle2 size="1rem" aria-hidden="true" />The sheet matches what is recorded: nothing to change.</p>
      ) : null}
      {error && <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger-ink">{error}</p>}
      {listed.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {listed.map((r) => (
            <li key={`${r.row}-${r.key}`} className="px-3.5 py-2.5 text-xs">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="font-bold text-ink-faint">Line {r.row}</span>
                <span className="font-bold text-ink">{r.label || r.key}</span>
                <span className={`rounded-full px-2 py-0.5 text-[0.6875rem] font-extrabold ${r.status === "error" ? "bg-danger-soft text-danger-ink" : r.status === "new" ? "bg-success-soft text-success-ink" : "bg-primary-soft text-primary"}`}>
                  {r.status === "error" ? "Problem" : r.status === "new" ? "New" : "Changed"}
                </span>
              </div>
              {r.errors.map((e) => <p key={e} className="text-danger-ink">{e}</p>)}
              {r.status !== "error" && r.changes.map((c) => (
                <p key={c.field} className="text-ink-muted"><b className="text-ink-soft">{FIELD_NAMES[c.field] ?? c.field}</b>: {c.from ?? "empty"} → <span className="font-semibold text-ink">{c.to ?? "empty"}</span></p>
              ))}
              {r.warnings.map((w) => <p key={w} className="text-warning-ink">{w}</p>)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
