"use client";

import { useEffect, useMemo, useState } from "react";
import { daysLeft, loadCalls, monthKey, monthLabel, shortDate, type Attendance, type SmartCall } from "../sample-data";

/* The Smart CFP listing's data, search and filters, shared by every design of the page (components/listing-page.tsx). */

export const DESIGN_IDS = ["1", "2", "3", "4", "5"] as const;
export type DesignId = (typeof DESIGN_IDS)[number];

export const TABS = ["All open", "Closing soon", "Happening soon", "Newly added", "Promoted"] as const;
export type Tab = (typeof TABS)[number];
export const MODES: ("All" | Attendance)[] = ["All", "In person", "Online", "Hybrid"];
export const WINDOWS = [{ label: "Any time", days: 0 }, { label: "Within 7 days", days: 7 }, { label: "Within 30 days", days: 30 }, { label: "Within 90 days", days: 90 }];

export const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Counts of a value across calls, A–Z. */
export function countBy(calls: SmartCall[], pick: (c: SmartCall) => string[]): [string, number][] {
  const m = new Map<string, number>();
  calls.forEach((c) => new Set(pick(c).filter(Boolean)).forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)));
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
export const byCount = (list: [string, number][]) => [...list].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

/* Filters live in the address too (?topic=…&country=…&city=…&month=…&type=…&subject=…&q=…), so the details page's "Find what next"
   links open the listing already filtered, and a filtered listing can be shared. */
type UrlKey = "q" | "topic" | "country" | "city" | "month" | "type" | "subject" | "mode" | "from" | "to" | "tab" | "design";

export function useListing() {
  const [calls, setCalls] = useState<SmartCall[] | null>(null);
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState("");
  const [tab, setTab] = useState<Tab>("All open");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [mode, setMode] = useState<(typeof MODES)[number]>("All");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [months, setMonths] = useState<string[]>([]);
  const [range, setRange] = useState<{ from: string; to: string }>({ from: "", to: "" });
  const [draft, setDraft] = useState<{ from: string; to: string }>({ from: "", to: "" });
  const [windowDays, setWindowDays] = useState(0);
  const [indexes, setIndexes] = useState<string[]>([]);
  const [sort, setSort] = useState<"deadline" | "event" | "new" | "updated">("deadline");
  const [saved, setSaved] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [design, setDesign] = useState<DesignId>("1");

  // Load, then take any filters from the address.
  useEffect(() => {
    void loadCalls().then((list) => {
      const u = new URLSearchParams(window.location.search);
      const many = (k: string) => u.getAll(k).flatMap((v) => v.split(",")).filter(Boolean);
      setQuery(u.get("q") ?? "");
      setTopics(many("topic"));
      setCountry(u.get("country") ?? "");
      setCity(u.get("city") ?? "");
      setMonths(many("month"));
      setTypes(many("type"));
      setSubjects(many("subject"));
      const m = u.get("mode");
      if (m && (MODES as string[]).includes(m)) setMode(m as Attendance);
      const r = { from: u.get("from") ?? "", to: u.get("to") ?? "" };
      setRange(r); setDraft(r);
      const t = u.get("tab");
      if (t && (TABS as readonly string[]).includes(t)) setTab(t as Tab);
      const d = u.get("design");
      if (d && (DESIGN_IDS as readonly string[]).includes(d)) setDesign(d as DesignId);
      setCalls(list);
      setReady(true);
      // The sections above grow once the calls are in, so the browser's own jump to #results lands too high.
      if (window.location.hash === "#results") setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" }), 300);
    });
  }, []);

  // Keep the address in step (replace, so Back still leaves the page).
  useEffect(() => {
    if (!ready) return;
    const u = new URLSearchParams();
    const put = (k: UrlKey, v: string | string[]) => { const s = Array.isArray(v) ? v.join(",") : v; if (s) u.set(k, s); };
    put("q", query.trim()); put("topic", topics); put("country", country); put("city", city); put("month", months); put("type", types);
    put("subject", subjects); put("mode", mode === "All" ? "" : mode); put("from", range.from); put("to", range.to); put("tab", tab === "All open" ? "" : tab); put("design", design === "1" ? "" : design);
    const qs = u.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  }, [ready, query, topics, country, city, months, types, subjects, mode, range, tab, design]);

  const open = useMemo(() => (calls ?? []).filter((c) => daysLeft(c.deadline) >= 0).sort((a, b) => a.deadline.localeCompare(b.deadline)), [calls]);
  const countryOptions = useMemo(() => {
    const list = countBy(open, (c) => [c.country]);
    return { names: list.map(([c]) => c), counts: Object.fromEntries(list.map(([c, n]) => [c, String(n)])) };
  }, [open]);
  const cities = useMemo(() => countBy(open, (c) => [c.city]), [open]);
  const topicCounts = useMemo(() => countBy(open, (c) => c.topics), [open]);
  const monthCounts = useMemo(() => countBy(open, (c) => [monthKey(c.start)]).sort((a, b) => a[0].localeCompare(b[0])), [open]);
  const popularTopics = byCount(topicCounts).slice(0, 4);
  const cityTiles = useMemo(() => byCount(cities.filter(([c]) => c)).map(([c, n]): [string, number, string] => [c, n, open.find((x) => x.city === c)?.country ?? ""]), [cities, open]);
  const subjectCounts = useMemo(() => Object.fromEntries(countBy(open, (c) => [c.subject])), [open]);

  const shown = useMemo(() => {
    // Every word has to be somewhere in the call, so "robotics tokyo" works.
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const p = place.trim().toLowerCase();
    const list = open.filter((c) => {
      const left = daysLeft(c.deadline);
      if (words.length) {
        const text = [c.title, c.acronym, c.organizer, ...c.topics, ...c.indexing, c.subject, c.city, c.country, c.mode, c.type].join(" ").toLowerCase();
        if (!words.every((w) => text.includes(w))) return false;
      }
      if (p && ![c.city, c.country, c.mode].some((s) => s.toLowerCase().includes(p))) return false;
      if (tab === "Closing soon" && left > 15) return false;
      if (tab === "Happening soon" && daysLeft(c.start) > 90) return false;
      if (tab === "Newly added" && daysLeft(c.listed) < -21) return false;
      if (tab === "Promoted" && !c.featured) return false;
      if (subjects.length && !subjects.includes(c.subject)) return false;
      if (topics.length && !topics.some((t) => c.topics.includes(t))) return false;
      if (types.length && !types.includes(c.type)) return false;
      if (mode !== "All" && c.mode !== mode) return false;
      if (country && c.country !== country) return false;
      if (city && c.city !== city) return false;
      if (months.length && !months.includes(monthKey(c.start))) return false;
      if (range.from && (c.end || c.start) < range.from) return false;
      if (range.to && c.start > range.to) return false;
      if (windowDays && left > windowDays) return false;
      if (indexes.length && !indexes.some((i) => c.indexing.includes(i))) return false;
      return true;
    });
    const key = (c: SmartCall) => (sort === "deadline" ? c.deadline : sort === "event" ? c.start : sort === "updated" ? c.updated : c.listed);
    // Promoted calls (paid placement, `featured` in the data) always come first; inside each group the chosen sort applies.
    return list.sort((a, b) => (Number(b.featured) - Number(a.featured)) || (sort === "new" || sort === "updated" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  }, [open, query, place, tab, subjects, topics, types, mode, country, city, months, range, windowDays, indexes, sort]);

  const chips = [
    ...topics.map((t) => ({ label: t, clear: () => setTopics(topics.filter((x) => x !== t)) })),
    ...subjects.map((s) => ({ label: s, clear: () => setSubjects(subjects.filter((x) => x !== s)) })),
    ...types.map((t) => ({ label: t, clear: () => setTypes(types.filter((x) => x !== t)) })),
    ...(mode !== "All" ? [{ label: mode, clear: () => setMode("All") }] : []),
    ...(country ? [{ label: country, country: true, clear: () => setCountry("") }] : []),
    ...(city ? [{ label: city, clear: () => setCity("") }] : []),
    ...months.map((m) => ({ label: monthLabel(m), clear: () => setMonths(months.filter((x) => x !== m)) })),
    ...(range.from || range.to ? [{ label: `Event ${range.from ? shortDate(range.from) : "…"} – ${range.to ? shortDate(range.to) : "…"}`, clear: () => { setRange({ from: "", to: "" }); setDraft({ from: "", to: "" }); } }] : []),
    ...(windowDays ? [{ label: `Deadline ≤ ${windowDays} days`, clear: () => setWindowDays(0) }] : []),
    ...indexes.map((i) => ({ label: i, clear: () => setIndexes(indexes.filter((x) => x !== i)) })),
  ];
  const clearAll = () => {
    setSubjects([]); setTopics([]); setTypes([]); setMode("All"); setCountry(""); setCity(""); setMonths([]);
    setRange({ from: "", to: "" }); setDraft({ from: "", to: "" }); setWindowDays(0); setIndexes([]);
  };
  const resetAll = () => { clearAll(); setQuery(""); setPlace(""); setTab("All open"); };
  const toResults = () => setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  const pick = (kind: "Topic" | "City", value: string) => {
    resetAll();
    if (kind === "Topic") setTopics([value]);
    if (kind === "City") setCity(value);
    toResults();
  };
  const pickSubject = (v: string) => { resetAll(); setSubjects([v]); toResults(); };
  const pickOnline = () => { resetAll(); setMode("Online"); toResults(); };

  /** Another design of the page: it starts clean, at the top. */
  const openDesign = (d: DesignId) => { resetAll(); setSort("deadline"); setDesign(d); window.scrollTo({ top: 0 }); };

  return {
    calls, open, shown, ready, design, query, setQuery, place, setPlace, tab, setTab, subjects, setSubjects, topics, setTopics, types,
    setTypes, mode, setMode, country, setCountry, city, setCity, months, setMonths, range, setRange, draft, setDraft, windowDays,
    setWindowDays, indexes, setIndexes, sort, setSort, saved, setSaved, countryOptions, cities, topicCounts, monthCounts,
    popularTopics, cityTiles, subjectCounts, chips, clearAll, resetAll, pick, pickSubject, pickOnline, toResults,
    openDesign,
  };
}

export type Listing = ReturnType<typeof useListing>;
