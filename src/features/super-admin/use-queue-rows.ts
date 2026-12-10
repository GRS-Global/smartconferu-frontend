"use client";

import { useState } from "react";
import type { Sort } from "./components/ui";
import { useDebounced, usePagedList, type PagedList } from "./use-paged-list";

/** The approval queues (Conference Requests, License Extensions, CFP Page Review) are read one page at a time: the server splits them into
 *  Pending / Resolved / All, searches, sorts and counts. */
export type QueueTab = "pending" | "resolved" | "all";
export interface QueueCounts { pending: number; resolved: number; all: number }
export interface QueuePageResult<T> { rows: T[]; total: number; counts: QueueCounts }
export interface QueueQuery { tab: QueueTab; search: string; sort?: string; dir?: "asc" | "desc"; offset: number; /** Asked on or after / on or before this day (YYYY-MM-DD). */ from?: string; to?: string }

/** Tab, search box and column sort of a queue, and its rows. Until a column is clicked the server's own order applies (what waits longest first,
 *  then what was decided last). */
export function useQueueRows<T>(load: (q: QueueQuery) => Promise<QueuePageResult<T>>): {
  tab: QueueTab; setTab: (t: QueueTab) => void; query: string; setQuery: (v: string) => void; sort: Sort<string>; toggle: (k: string) => void;
  /** The day range of "asked on" (empty = no limit) and how to set it. */
  from: string; to: string; setRange: (from: string, to: string) => void;
  list: PagedList<T, QueueCounts>;
} {
  const [tab, setTab] = useState<QueueTab>("pending");
  const [query, setQuery] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const searched = useDebounced(query, 300);
  const [chosen, setChosen] = useState<Sort<string> | null>(null);
  const firstDir = (k: string): "asc" | "desc" => (k === "waiting" && tab !== "pending" ? "desc" : "asc");
  const sort: Sort<string> = chosen ?? { key: "waiting", dir: firstDir("waiting") };
  const toggle = (k: string) => setChosen(sort.key === k ? { key: k, dir: sort.dir === "asc" ? "desc" : "asc" } : { key: k, dir: firstDir(k) });
  const list = usePagedList<T, QueueCounts>(
    `${tab}|${searched}|${chosen?.key ?? ""}|${chosen?.dir ?? ""}|${range.from}|${range.to}`,
    (offset) => load({ tab, search: searched, sort: chosen?.key, dir: chosen?.dir, offset, from: range.from || undefined, to: range.to || undefined }).then((p) => ({ rows: p.rows, total: p.total, extra: p.counts })),
  );
  return { tab, setTab, query, setQuery, sort, toggle, from: range.from, to: range.to, setRange: (from: string, to: string) => setRange({ from, to }), list };
}
