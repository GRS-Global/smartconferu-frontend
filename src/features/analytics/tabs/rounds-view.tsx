import { useState } from "react";
import { Settings, X, Plus, Calendar } from "lucide-react";
import { getAnalyticsService } from "@/services/analytics";
import type { AnalyticsData, RoundDef, RoundRow } from "../data";
import { AnalyticsCard, AnalyticsEmptyState, StatChip, SearchInput, SortTh, TableFrame, nextSort, sortRows, type SortState } from "../components";

/* The Rounds view of Analytics > Submissions. The chair sets the rounds himself (a name and a first / last day each) with the Settings button; the
   backend counts the papers whose submission day falls inside each round (Backend/src/modules/analytics/rounds.calc.ts) and keeps the rounds in the
   conference settings (`analyticsRounds`). The editor follows the owner's reference screenshots: Round Name / Start Date / End Date rows,
   "Add Next Round" (starts the day after the previous round ends), "Add Row", Save Rounds, Cancel. Days = end - start, as in the prototype table. */

// Header label, sort key (a field of the round row) and whether the column is numbers.
const HEAD: Array<{ label: string; key: keyof RoundRow; numeric: boolean }> = [
  { label: "Round", key: "name", numeric: false }, { label: "Start Date", key: "start", numeric: false }, { label: "End Date", key: "end", numeric: false },
  { label: "Days", key: "days", numeric: true }, { label: "Total Papers", key: "total", numeric: true }, { label: "Accepted", key: "accepted", numeric: true },
  { label: "Rejected", key: "rejected", numeric: true }, { label: "Domestic", key: "domestic", numeric: true }, { label: "International", key: "international", numeric: true },
  { label: "Acceptance %", key: "acceptanceRate", numeric: true },
];
const fmt = (n: number) => n.toLocaleString();
/** 2026-08-01 -> 01-08-2026 */
const show = (iso: string) => iso.split("-").reverse().join("-");
const addDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** The first thing wrong with the rows, in words, or null. Mirrors the backend's rules so the chair hears it before saving. */
function problemOf(rows: RoundDef[]): string | null {
  for (const r of rows) {
    if (!r.name.trim()) return "Every round needs a name.";
    if (!r.start || !r.end) return `Pick a start and an end date for "${r.name.trim()}".`;
    if (r.end < r.start) return `"${r.name.trim()}" ends before it starts.`;
  }
  const sorted = [...rows].sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i + 1].start <= sorted[i].end) return `"${sorted[i].name.trim()}" and "${sorted[i + 1].name.trim()}" overlap: a day can be in one round only.`;
  }
  const seen = new Set<string>();
  for (const r of rows) {
    const k = r.name.trim().toLowerCase();
    if (seen.has(k)) return `Two rounds are called "${r.name.trim()}".`;
    seen.add(k);
  }
  return null;
}

function RoundsEditor({ initial, slug, onClose, onSaved }: { initial: RoundDef[]; slug: string; onClose: () => void; onSaved: () => Promise<void> }) {
  const [rows, setRows] = useState<RoundDef[]>(initial.length ? initial : [{ name: "", start: "", end: "" }]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (i: number, patch: Partial<RoundDef>) => { setError(null); setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r))); };

  const addNext = () => {
    const last = [...rows].reverse().find((r) => r.end);
    setRows((rs) => [...rs, { name: "", start: last ? addDay(last.end) : "", end: "" }]);
  };

  const save = async () => {
    const clean = rows.map((r) => ({ ...r, name: r.name.trim() }));
    const problem = problemOf(clean);
    if (problem) { setError(problem); return; }
    setSaving(true);
    try {
      await getAnalyticsService().saveRounds(slug, clean);
      await onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The rounds could not be saved.");
      setSaving(false);
    }
  };

  const input = "w-full h-10 rounded-xl border bg-white px-3 text-sm font-medium";
  return (
    <div style={{ border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" }} className="bg-white rounded-2xl p-5 space-y-4">
      <p style={{ color: "var(--ink-muted)" }} className="text-xs">
        Add each submission period with a <b style={{ color: "var(--primary)" }}>label</b> and <b style={{ color: "var(--primary)" }}>inclusive</b> start / end dates.{" "}
        <b>Add next round</b> sets the start date to the day after the previous round&apos;s end date.
      </p>
      <div className="overflow-x-auto">
        <div className="min-w-[35rem]">
          <div style={{ background: "linear-gradient(90deg, var(--primary), var(--secondary))" }} className="grid grid-cols-[1.3fr_1fr_1fr_2.75rem] gap-3 rounded-t-xl px-3 py-3 text-xs font-bold text-white text-center">
            <div>Round Name</div><div>Start Date</div><div>End Date</div><div />
          </div>
          {rows.map((r, i) => (
            <div key={i} style={{ borderBottom: "1px solid var(--muted)" }} className="grid grid-cols-[1.3fr_1fr_1fr_2.75rem] gap-3 items-center px-3 py-3">
              <input aria-label="Round name" value={r.name} maxLength={80} onChange={(e) => set(i, { name: e.target.value })} style={{ borderColor: "var(--border)", color: "var(--navy)" }} className={input} />
              <input aria-label="Start date" type="date" value={r.start} onChange={(e) => set(i, { start: e.target.value })} style={{ borderColor: "var(--border)", color: "var(--navy)" }} className={input} />
              <input aria-label="End date" type="date" value={r.end} onChange={(e) => set(i, { end: e.target.value })} style={{ borderColor: "var(--border)", color: "var(--navy)" }} className={input} />
              <button aria-label="Remove round" onClick={() => { setError(null); setRows((rs) => rs.filter((_, j) => j !== i)); }} style={{ background: "var(--danger-soft)", color: "var(--danger)" }} className="w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"><X size="0.9375rem" /></button>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={addNext} style={{ background: "var(--canvas)", border: "1px solid var(--border)", color: "var(--ink-soft)" }} className="inline-flex items-center gap-1.5 rounded-xl px-4 h-10 text-xs font-bold cursor-pointer"><Plus size="0.8125rem" /> Add Next Round</button>
        <button onClick={() => setRows((rs) => [...rs, { name: "", start: "", end: "" }])} style={{ background: "var(--canvas)", border: "1px solid var(--border)", color: "var(--ink-soft)" }} className="inline-flex items-center gap-1.5 rounded-xl px-4 h-10 text-xs font-bold cursor-pointer"><Plus size="0.8125rem" /> Add Row</button>
      </div>
      {error && <p role="alert" style={{ color: "var(--danger)" }} className="text-xs font-semibold">{error}</p>}
      <div className="flex items-center gap-2">
        <button onClick={save} disabled={saving} style={{ background: "linear-gradient(90deg, var(--primary), var(--secondary))" }} className="rounded-xl px-5 h-10 text-sm font-bold text-white disabled:opacity-60 cursor-pointer">{saving ? "Saving…" : "Save Rounds"}</button>
        <button onClick={onClose} disabled={saving} style={{ background: "var(--canvas)", border: "1px solid var(--border)", color: "var(--ink-soft)" }} className="rounded-xl px-5 h-10 text-sm font-bold cursor-pointer">Cancel</button>
      </div>
    </div>
  );
}

export default function RoundsView({ data, slug, onSaved }: { data: AnalyticsData; slug: string; onSaved: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [sort, setSort] = useState<SortState>(null);
  const rounds = data.rounds;
  const host = data.summary.domesticCountry;

  const settings = (
    <button onClick={() => setEditing((v) => !v)} style={{ background: "var(--muted)", color: "var(--ink-soft)", border: "1px solid var(--border)" }} className="inline-flex items-center gap-1.5 rounded-xl px-4 h-9 text-xs font-bold cursor-pointer"><Settings size="0.8125rem" /> Settings</button>
  );

  const editor = editing && (
    <RoundsEditor initial={rounds?.rows.map(({ name, start, end }) => ({ name, start, end })) ?? []} slug={slug} onClose={() => setEditing(false)} onSaved={onSaved} />
  );

  if (!rounds) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between"><h2 style={{ color: "var(--navy)" }} className="text-sm font-bold">Rounds Analysis</h2>{settings}</div>
        {editor}
        <AnalyticsCard>
          <AnalyticsEmptyState icon={Calendar} title="No rounds set" message="Use Settings to add your submission rounds (for example Early Bird, Regular, Extended) and see what came in during each." />
        </AnalyticsCard>
      </div>
    );
  }

  const filtered = rounds.rows.filter((r) => r.name.toLowerCase().includes(query.toLowerCase()));
  // The sort only changes the order of the rows: the chips and the Total / Overall row count the same rounds either way.
  const ordered = sortRows(filtered, sort, (key, r) => r[key as keyof RoundRow] as string | number);
  const totals = filtered.reduce(
    (a, r) => ({ total: a.total + r.total, accepted: a.accepted + r.accepted, rejected: a.rejected + r.rejected, domestic: a.domestic + r.domestic, international: a.international + r.international }),
    { total: 0, accepted: 0, rejected: 0, domestic: 0, international: 0 },
  );
  const acceptRate = totals.total ? Math.round((totals.accepted / totals.total) * 1000) / 10 : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 style={{ color: "var(--navy)" }} className="text-sm font-bold">Rounds Analysis</h2>{settings}</div>
      {editor}
      <AnalyticsCard>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <StatChip label="Rounds" value={filtered.length} />
            <StatChip label="Papers" value={fmt(totals.total)} />
            <StatChip label="Domestic" value={fmt(totals.domestic)} />
            <StatChip label="International" value={fmt(totals.international)} />
            <StatChip label="Accept %" value={`${acceptRate}%`} />
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search rounds…" />
        </div>
      </AnalyticsCard>
      {filtered.length === 0 ? (
        <p style={{ color: "var(--ink-faint)" }} className="text-xs">No rounds match &quot;{query}&quot;.</p>
      ) : (
        <AnalyticsCard>
          <TableFrame>
            <table className="ui-table w-full text-xs min-w-[47.5rem] border-separate" style={{ borderSpacing: 0 }}>
              <thead>
                <tr style={{ background: "var(--canvas)" }}>
                  <th colSpan={HEAD.length} style={{ color: "var(--navy)", borderBottom: "1px solid var(--border)" }} className="px-3 py-3 text-center text-sm font-bold">Rounds Analysis</th>
                </tr>
                <tr>
                  {HEAD.map((h, i) => (
                    <SortTh
                      key={h.key} id={h.key} align={i === 0 ? undefined : "right"} sort={sort}
                      label={h.key === "domestic" && host ? `Domestic (${host})` : h.label}
                      onSort={() => setSort((s) => nextSort(s, h.key, h.numeric))}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {ordered.map((r) => (
                  <tr key={r.name} className="[&>td]:border-b [&>td]:border-[var(--muted)]">
                    <td style={{ color: "var(--navy)" }} className="px-3 py-3 tabular-nums font-bold">{r.name}</td>
                    <td style={{ color: "var(--primary)" }} className="px-3 py-3 tabular-nums text-right">{show(r.start)}</td>
                    <td style={{ color: "var(--primary)" }} className="px-3 py-3 tabular-nums text-right">{show(r.end)}</td>
                    <td style={{ color: "var(--ink-muted)" }} className="px-3 py-3 tabular-nums text-right">{r.days}</td>
                    <td className="px-3 py-3 tabular-nums text-right">{fmt(r.total)}</td>
                    <td className="px-3 py-3 tabular-nums text-right">{fmt(r.accepted)}</td>
                    <td style={{ color: "var(--danger)" }} className="px-3 py-3 tabular-nums text-right">{fmt(r.rejected)}</td>
                    <td style={{ color: "var(--primary)" }} className="px-3 py-3 tabular-nums text-right">{fmt(r.domestic)}</td>
                    <td style={{ color: "var(--warning)" }} className="px-3 py-3 tabular-nums text-right">{fmt(r.international)}</td>
                    <td style={{ color: "var(--navy)" }} className="px-3 py-3 tabular-nums text-right font-bold">{r.acceptanceRate}%</td>
                  </tr>
                ))}
                <tr style={{ background: "var(--muted)" }}>
                  <td style={{ color: "var(--navy)" }} className="px-3 py-3 tabular-nums font-extrabold">Total / Overall</td>
                  <td style={{ color: "var(--ink-faint)" }} className="px-3 py-3 tabular-nums text-right">—</td>
                  <td style={{ color: "var(--ink-faint)" }} className="px-3 py-3 tabular-nums text-right">—</td>
                  <td style={{ color: "var(--ink-faint)" }} className="px-3 py-3 tabular-nums text-right">—</td>
                  <td style={{ color: "var(--navy)" }} className="px-3 py-3 tabular-nums text-right font-extrabold">{fmt(totals.total)}</td>
                  <td style={{ color: "var(--navy)" }} className="px-3 py-3 tabular-nums text-right font-extrabold">{fmt(totals.accepted)}</td>
                  <td style={{ color: "var(--danger)" }} className="px-3 py-3 tabular-nums text-right font-extrabold">{fmt(totals.rejected)}</td>
                  <td style={{ color: "var(--primary)" }} className="px-3 py-3 tabular-nums text-right font-extrabold">{fmt(totals.domestic)}</td>
                  <td style={{ color: "var(--warning)" }} className="px-3 py-3 tabular-nums text-right font-extrabold">{fmt(totals.international)}</td>
                  <td style={{ color: "var(--navy)" }} className="px-3 py-3 tabular-nums text-right font-extrabold">{acceptRate}%</td>
                </tr>
              </tbody>
            </table>
          </TableFrame>
          {rounds.outside > 0 && (
            <p style={{ color: "var(--ink-faint)" }} className="text-xs mt-3">
              {rounds.outside} paper{rounds.outside === 1 ? " was" : "s were"} submitted on days that are in none of the rounds, so {rounds.outside === 1 ? "it is" : "they are"} not counted here.
            </p>
          )}
        </AnalyticsCard>
      )}
    </div>
  );
}
