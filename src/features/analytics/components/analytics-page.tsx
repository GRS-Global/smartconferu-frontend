"use client";

import { useState } from "react";
import { LayoutGrid, FileText, Users, Building2, Globe2, MapPinned, ClipboardList, CalendarRange, GitCompareArrows, type LucideIcon } from "lucide-react";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import type { Conference } from "@/types/conference";
import type { AnalyticsData } from "../data";
import { useAnalyticsPage } from "../use-analytics-page";
import OverviewTab from "../tabs/overview-tab";
import SubmissionsTab from "../tabs/submissions-tab";
import AuthorsTab from "../tabs/authors-tab";
import InstitutionsTab from "../tabs/institutions-tab";
import CountriesTab from "../tabs/countries-tab";
import RegionTab from "../tabs/region-tab";
import ReviewTab from "../tabs/review-tab";
import RoundsView from "../tabs/rounds-view";
import CompareTab from "../compare/compare-tab";

/* The chair's Analytics (the prototype's ChairAnalyticsPage): a banner with the acceptance rate and eight tabs. The backend works the figures out
   from the conference's own submitted papers (Backend/src/modules/analytics) and `useAnalyticsPage` reads them: the page does not load the conference's
   papers. A tab whose data the database does not hold shows the prototype's empty state. Master Data is not part of this page (owner's decision
   2026-12-08); the prototype's "Ask AI" button and "Master Link" widget are left out too: they imply features that do not exist. */

const TABS: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "submissions", label: "Submissions", icon: FileText },
  { id: "rounds", label: "Rounds", icon: CalendarRange },
  { id: "authors", label: "Authors", icon: Users },
  { id: "institutions", label: "Institutions", icon: Building2 },
  { id: "countries", label: "Countries", icon: Globe2 },
  { id: "region", label: "Region", icon: MapPinned },
  { id: "review", label: "Review", icon: ClipboardList },
  { id: "compare", label: "Compare", icon: GitCompareArrows },
];

// Banner card: eyebrow + conference title / location on the left, the acceptance-rate pill on the right.
function AnalyticsBanner({ conference, data, onCompare }: { conference: Conference; data: AnalyticsData; onCompare: () => void }) {
  const s = data.summary;
  const location = [conference.city, conference.country].filter(Boolean).join(", ");
  const subtitle = [conference.name, location].filter(Boolean).join(" · ");

  return (
    <div className="px-4 sm:px-8 pt-8 sm:pt-4 pb-0">
      <div
        style={{
          borderTop: "1px solid var(--border)", borderRight: "1px solid var(--border)", borderBottom: "1px solid var(--border)",
          borderLeft: "3px solid var(--primary)", boxShadow: "var(--shadow-card)",
        }}
        className="bg-white rounded-2xl pl-5 pr-5 py-4 sm:py-3 flex items-center justify-between gap-4 flex-wrap"
      >
        <div className="min-w-0">
          <div style={{ color: "var(--primary)" }} className="text-[0.6875rem] font-bold uppercase tracking-wide">Conference Analytics</div>
          <h1 style={{ color: "var(--navy)", letterSpacing: "-0.02em" }} className="text-xl leading-tight font-extrabold mt-0.5 truncate">
            {conference.acronym || conference.name || "Analytics"}
          </h1>
          {subtitle && <p style={{ color: "var(--ink-muted)" }} className="text-xs mt-0.5 truncate">{subtitle}</p>}
        </div>
        <button onClick={onCompare} style={{ background: "var(--canvas)", border: "1px solid var(--border)", color: "var(--navy)" }} className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3.5 h-10 text-xs font-bold hover:bg-white transition-colors cursor-pointer shrink-0">
          <GitCompareArrows size="0.875rem" /> Compare with another conference
        </button>
        <div style={{ background: "var(--primary-soft)", border: "1px solid var(--primary-soft-border)" }} className="rounded-xl px-4 py-2 text-center shrink-0">
          <div style={{ color: "var(--primary)" }} className="text-lg font-extrabold leading-tight">{s.acceptanceRate}%</div>
          <div style={{ color: "var(--primary)" }} className="text-[0.625rem] font-bold uppercase tracking-wide">Acceptance</div>
        </div>
      </div>
    </div>
  );
}

function AnalyticsView({ conference, others, data, refresh }: { conference: Conference; others: Conference[]; data: AnalyticsData; refresh: () => Promise<void> }) {
  const [activeTab, setActiveTab] = useState("overview");
  const active = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  return (
    <div>
      <AnalyticsBanner conference={conference} data={data} onCompare={() => setActiveTab("compare")} />

      <div className="px-4 sm:px-8 pt-5 sm:pt-3">
        <div className="flex items-center gap-1 overflow-x-auto" style={{ borderBottom: "1px solid var(--border)" }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = t.id === activeTab;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                style={{
                  color: isActive ? "var(--primary)" : "var(--ink-muted)",
                  borderBottom: isActive ? "2px solid var(--primary)" : "2px solid transparent",
                }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors hover:text-[var(--primary)] shrink-0 cursor-pointer"
              >
                <Icon size="0.9375rem" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 sm:p-8 pt-6 sm:pt-4">
        {active.id === "overview" && <OverviewTab conference={conference} data={data} onTabChange={setActiveTab} />}
        {active.id === "submissions" && <SubmissionsTab data={data} />}
        {active.id === "rounds" && <RoundsView data={data} slug={conference.id} onSaved={refresh} />}
        {active.id === "authors" && <AuthorsTab data={data} />}
        {active.id === "institutions" && <InstitutionsTab data={data} />}
        {active.id === "countries" && <CountriesTab data={data} />}
        {active.id === "region" && <RegionTab data={data} />}
        {active.id === "review" && <ReviewTab conference={conference} />}
        {active.id === "compare" && <CompareTab conference={conference} data={data} others={others} />}
      </div>
    </div>
  );
}

export function AnalyticsPage({ slug }: { slug: string }) {
  const { state, retry, refresh } = useAnalyticsPage(slug);

  const gate = workspaceGate(state, retry, { title: "Analytics", loadingLabel: "Loading the analytics", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you are not a chair of it. Pick one from My Conferences.", errorTitle: "Couldn't load the analytics." });
  if (gate || state.status !== "ready") return gate;
  const { conference, roles, others, screening, data } = state;

  return (
    <ConferenceShell role="chair" conference={conference} roles={roles} others={others} active="analytics" screening={screening}>
      <AnalyticsView key={conference.id} conference={conference} others={others} data={data} refresh={refresh} />
    </ConferenceShell>
  );
}
