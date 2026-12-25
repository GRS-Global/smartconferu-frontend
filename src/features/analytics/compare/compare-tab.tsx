import { useEffect, useState } from "react";
import { GitCompareArrows, AlertTriangle, LayoutGrid, FileText, Users, Building2, Globe2, MapPinned, ClipboardList, type LucideIcon } from "lucide-react";
import type { Conference } from "@/types/conference";
import { getAnalyticsService } from "@/services/analytics";
import type { AnalyticsData, ReviewAnalytics } from "../data";
import { AnalyticsCard, AnalyticsEmptyState } from "../components";
import { SideLegend, Note, SIDE } from "./compare-ui";
import { OverviewCompare, SubmissionsCompare, AuthorsCompare, InstitutionsCompare, CountriesCompare, RegionCompare, ReviewCompare, type Pack } from "./compare-sections";

/* The Compare tab: this conference (A) against another conference the chair also runs (B, the baseline). The chair picks B in the select; the same
   two reads the single-conference tabs use (GET conferences/:id/analytics and .../analytics/reviews) are made for both, so no endpoint of its own is
   needed and the figures are exactly the ones the other tabs show. Every module of the page has a section here; Rounds is the one module left out
   (each conference sets its own rounds, so there is nothing to line up). */

const MODULES: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "submissions", label: "Submissions", icon: FileText },
  { id: "authors", label: "Authors", icon: Users },
  { id: "institutions", label: "Institutions", icon: Building2 },
  { id: "countries", label: "Countries", icon: Globe2 },
  { id: "region", label: "Region", icon: MapPinned },
  { id: "review", label: "Review", icon: ClipboardList },
];

type Loaded = { a: Pack; b: Pack };
type State = { status: "idle" } | { status: "loading" } | { status: "error" } | { status: "ready"; slug: string; value: Loaded };

const nameOf = (c: Conference) => c.acronym || c.name || c.id;
const load = (slug: string): Promise<[AnalyticsData, ReviewAnalytics]> => Promise.all([getAnalyticsService().load(slug), getAnalyticsService().loadReviews(slug)]);

export default function CompareTab({ conference, data, others }: { conference: Conference; data: AnalyticsData; others: Conference[] }) {
  const [picked, setPicked] = useState("");
  const [module, setModule] = useState("overview");
  const [state, setState] = useState<State>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const other = others.find((c) => c.id === picked);

  useEffect(() => {
    if (!picked) return;
    let live = true;
    // This conference's figures are already on the page; only its reviews (a separate read) and the other conference's two reads are made.
    Promise.all([getAnalyticsService().loadReviews(conference.id), load(picked)]).then(
      ([ownReviews, [otherData, otherReviews]]) => {
        if (!live) return;
        const o = others.find((c) => c.id === picked);
        setState({ status: "ready", slug: picked, value: { a: { name: nameOf(conference), data, reviews: ownReviews }, b: { name: o ? nameOf(o) : picked, data: otherData, reviews: otherReviews } } });
      },
      () => { if (live) setState({ status: "error" }); },
    );
    return () => { live = false; };
  }, [picked, attempt, conference, data, others]);

  const choose = (slug: string) => { setPicked(slug); setState(slug ? { status: "loading" } : { status: "idle" }); };

  if (!others.length) {
    return (
      <AnalyticsCard>
        <AnalyticsEmptyState icon={GitCompareArrows} title="No other conference to compare with" message="Compare needs a second conference that you also chair. Once you chair another one, pick it here to see both side by side." />
      </AnalyticsCard>
    );
  }

  const ready = state.status === "ready" && state.slug === picked ? state.value : null;
  const props = ready ? { a: ready.a, b: ready.b } : null;

  return (
    <div className="space-y-5">
      <AnalyticsCard>
        <div className="flex items-center gap-3 flex-wrap">
          <span style={{ background: SIDE.a }} className="w-2.5 h-2.5 rounded-full shrink-0" />
          <span style={{ color: "var(--navy)" }} className="text-sm font-extrabold">{nameOf(conference)}</span>
          <span style={{ color: "var(--ink-faint)" }} className="text-xs font-bold uppercase tracking-wide">compared with</span>
          <span style={{ background: SIDE.b }} className="w-2.5 h-2.5 rounded-full shrink-0" />
          <select
            aria-label="Conference to compare with" value={picked} onChange={(e) => choose(e.target.value)}
            style={{ borderColor: "var(--border)", color: "var(--navy)" }} className="h-10 min-w-[15rem] max-w-full rounded-xl border bg-white px-3 text-sm font-semibold cursor-pointer"
          >
            <option value="">Choose a conference…</option>
            {others.map((c) => <option key={c.id} value={c.id}>{nameOf(c)}{c.name && c.acronym && c.name !== c.acronym ? ` — ${c.name}` : ""}</option>)}
          </select>
        </div>
        {other && ready && (
          <div className="mt-3"><SideLegend aName={ready.a.name} bName={ready.b.name} /></div>
        )}
        <div className="mt-3"><Note>Changes read as this conference against the one you pick (the baseline): +12 means this conference has 12 more. Only conferences you chair are listed. Rounds are not compared: each conference sets its own.</Note></div>
      </AnalyticsCard>

      {state.status === "idle" && !picked && (
        <AnalyticsCard><AnalyticsEmptyState icon={GitCompareArrows} title="Pick a conference to compare" message="Choose one of your other conferences above to see every Analytics module side by side." /></AnalyticsCard>
      )}
      {picked && !ready && state.status === "loading" && (
        <AnalyticsCard><AnalyticsEmptyState icon={GitCompareArrows} title="Loading the comparison…" message="Reading the figures of both conferences." /></AnalyticsCard>
      )}
      {picked && state.status === "error" && (
        <AnalyticsCard>
          <AnalyticsEmptyState icon={AlertTriangle} title="Couldn't load the comparison." message="The other conference's figures could not be read." />
          <div className="text-center -mt-2 pb-3">
            <button onClick={() => { setState({ status: "loading" }); setAttempt((n) => n + 1); }} style={{ color: "var(--primary)" }} className="text-xs font-semibold hover:underline cursor-pointer">Try again</button>
          </div>
        </AnalyticsCard>
      )}

      {props && (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              const active = mod.id === module;
              return (
                <button
                  key={mod.id} onClick={() => setModule(mod.id)}
                  style={{ background: active ? "var(--primary-soft)" : "transparent", color: active ? "var(--primary)" : "var(--ink-muted)", border: `1px solid ${active ? "var(--primary-soft-border)" : "var(--border)"}` }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors hover:bg-[var(--canvas)] cursor-pointer"
                >
                  <Icon size="0.8125rem" /> {mod.label}
                </button>
              );
            })}
          </div>
          {module === "overview" && <OverviewCompare {...props} />}
          {module === "submissions" && <SubmissionsCompare {...props} />}
          {module === "authors" && <AuthorsCompare {...props} />}
          {module === "institutions" && <InstitutionsCompare {...props} />}
          {module === "countries" && <CountriesCompare {...props} />}
          {module === "region" && <RegionCompare {...props} />}
          {module === "review" && <ReviewCompare {...props} />}
        </>
      )}
    </div>
  );
}
