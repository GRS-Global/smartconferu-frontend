"use client";
/* Super Admin building blocks, ported from the prototype (src/super-admin/ui.jsx, format.js):
   same class names (super-admin.css) and token colours, typed for this app. */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, CheckCircle2, ChevronRight, Loader2, Search, User, X, type LucideProps } from "lucide-react";
import { ApiError } from "../api";

export type Icon = ComponentType<LucideProps>;

// ---------- formatting ----------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
export const fmtDateTime = (iso: string | null | undefined) =>
  iso ? `${fmtDate(iso)}, ${new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "—";
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
export const waitingLabel = (iso: string) => {
  const d = daysSince(iso);
  return d === 0 ? "Today" : d === 1 ? "1 day" : `${d} days`;
};
export const initials = (name: string) =>
  name
    .replace(/^(Dr\.|Prof\.)\s*/, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
export const errorText = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : "Something went wrong.");

/** "Chrome on Windows" from a user agent, for the devices lists. */
export function deviceOf(ua: string | null): { label: string; phone: boolean } {
  if (!ua) return { label: "Unknown device", phone: false };
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return { label: os ? `${browser} on ${os}` : browser, phone: /iPhone|Android|Mobile/.test(ua) };
}

/** Days a request may wait before it counts as late (the prototype's review promise). */
export const SLA_DAYS = 2;

export type Tone = "primary" | "secondary" | "accent" | "success" | "warning" | "danger" | "neutral";
export const TONES: Record<Tone, { bg: string; fg: string; solid: string }> = {
  primary: { bg: "var(--primary-soft)", fg: "var(--primary)", solid: "var(--primary)" },
  secondary: { bg: "var(--secondary-soft)", fg: "var(--secondary)", solid: "var(--secondary)" },
  accent: { bg: "#E6F8FB" /* var(--accent) at 10% on white */, fg: "var(--cat-virtual)", solid: "var(--accent)" },
  success: { bg: "var(--success-soft)", fg: "var(--success)", solid: "var(--success)" },
  warning: { bg: "var(--warning-soft)", fg: "var(--warning)", solid: "var(--warning)" },
  danger: { bg: "var(--danger-soft)", fg: "var(--danger)", solid: "var(--danger)" },
  neutral: { bg: "var(--muted)", fg: "var(--text-muted)", solid: "var(--text-faint)" },
};

// ---------- primitives ----------

export function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`sa-card ${className}`} style={style}>
      {children}
    </div>
  );
}

export function CardTitle({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-5">
      <div>
        <h3 className="text-[1.0625rem] font-semibold" style={{ color: "var(--text)" }}>
          {title}
        </h3>
        {subtitle && (
          <p className="text-[0.8125rem] mt-0.5" style={{ color: "var(--text-muted)" }}>
            {subtitle}
          </p>
        )}
      </div>
      {right}
    </div>
  );
}

export function Badge({ tone = "primary", solid = false, children, className = "" }: { tone?: Tone; solid?: boolean; children: ReactNode; className?: string }) {
  const t = TONES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold whitespace-nowrap ${className}`}
      style={solid ? { background: t.solid, color: "#FFFFFF" } : { background: t.bg, color: t.fg }}
    >
      {children}
    </span>
  );
}

const AVATAR_TONES: Tone[] = ["primary", "accent", "secondary", "success", "warning"];
export function Avatar({ name, size = 36, photoUrl }: { name: string; size?: number; photoUrl?: string }) {
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- an uploaded profile picture served by the API
    return <img src={photoUrl} alt="" width={size} height={size} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />;
  }
  const t = TONES[AVATAR_TONES[name.length % AVATAR_TONES.length]];
  const text = initials(name || "");
  return (
    <span className="inline-flex items-center justify-center rounded-full font-bold shrink-0" style={{ width: size, height: size, background: t.bg, color: t.fg, fontSize: size * 0.36 }}>
      {/^[A-Z0-9]/.test(text) ? text : <User size={Math.round(size * 0.5)} />}
    </span>
  );
}

export function WaitingBadge({ since }: { since: string }) {
  const d = daysSince(since);
  return <Badge tone={d > SLA_DAYS ? "danger" : d === SLA_DAYS ? "warning" : "neutral"}>{waitingLabel(since)}</Badge>;
}

/** Breadcrumb, icon + title (+ description), page actions on the right. */
export function PageTitle({ title, crumb, icon: IconC, description, actions, parent }: { title: ReactNode; crumb?: string; icon?: Icon; description?: ReactNode; actions?: ReactNode; parent?: { label: string; href: string } }) {
  return (
    <div className="sa-page-head">
      <div className="min-w-0">
        <nav className="sa-crumb" aria-label="Breadcrumb">
          <Link href="/super-admin" className="hover:underline hover:text-[var(--primary)]">
            Dashboard
          </Link>
          {parent && (
            <>
              <ChevronRight size="0.8125rem" style={{ color: "var(--text-faint)" }} />
              <Link href={parent.href} className="hover:underline hover:text-[var(--primary)]">
                {parent.label}
              </Link>
            </>
          )}
          <ChevronRight size="0.8125rem" style={{ color: "var(--text-faint)" }} />
          <span className="truncate" style={{ color: "var(--text-soft)" }}>
            {crumb || title}
          </span>
        </nav>
        <div className="flex items-center gap-3">
          {IconC && (
            <span className="sa-page-icon" aria-hidden="true">
              <IconC size={21} strokeWidth={1.9} />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-[1.5rem] font-bold leading-tight tracking-tight truncate" style={{ color: "var(--text)" }}>
              {title}
            </h1>
            {description && (
              <p className="text-[0.8438rem] mt-0.5" style={{ color: "var(--text-muted)" }}>
                {description}
              </p>
            )}
          </div>
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export type Sort<K extends string> = { key: K; dir: "asc" | "desc" };
export function SortTh<K extends string>({ label, sortKey, sort, onSort, className = "" }: { label: string; sortKey: K; sort: Sort<K>; onSort: (k: K) => void; className?: string }) {
  const on = sort.key === sortKey;
  const IconC = !on ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className={className} aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(sortKey)} title={`Sort by ${label.toLowerCase()}`} className="inline-flex items-center gap-1 font-semibold hover:text-[var(--primary)]" style={{ color: on ? "var(--primary)" : "var(--text)" }}>
        {label}
        <IconC size={13} strokeWidth={2.4} style={{ opacity: on ? 1 : 0.4 }} />
      </button>
    </th>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; variant?: "solid" | "soft" | "outline"; busy?: boolean };
export function Button({ tone = "primary", variant = "solid", busy = false, children, className = "", disabled, ...rest }: ButtonProps) {
  const t = TONES[tone];
  const style = variant === "solid" ? { background: t.solid, color: "#FFFFFF" } : variant === "soft" ? { background: t.bg, color: t.fg } : { background: "transparent", color: t.fg, border: `1px solid ${t.fg}` };
  return (
    <button className={`sa-btn inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[0.8438rem] font-semibold disabled:opacity-50 ${className}`} style={style} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy && <Loader2 size="0.9375rem" className="sa-spin" />}
      {children}
    </button>
  );
}

function useEscape(onClose: () => void, capture = false) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (capture) e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, capture);
    return () => window.removeEventListener("keydown", onKey, capture);
  }, [onClose, capture]);
}

/** Right-hand panel for details and edit forms. */
export function Drawer({ open, onClose, title, subtitle, children, footer }: { open: boolean; onClose: () => void; title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  if (!open) return null;
  return (
    <DrawerBody onClose={onClose} title={title} subtitle={subtitle} footer={footer}>
      {children}
    </DrawerBody>
  );
}
function DrawerBody({ onClose, title, subtitle, children, footer }: { onClose: () => void; title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0" style={{ background: "rgba(11,16,32,0.35)" }} onClick={onClose} />
      <aside className="absolute top-0 right-0 bottom-0 w-full max-w-[35rem] bg-white flex flex-col" style={{ boxShadow: "var(--shadow-pop)" }} role="dialog" aria-modal="true" aria-label={title}>
        <header className="flex items-start justify-between gap-3 px-6 py-5" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="min-w-0">
            <h3 className="text-[1.0625rem] font-semibold leading-snug" style={{ color: "var(--text)" }}>
              {title}
            </h3>
            {subtitle && (
              <p className="text-[0.8125rem] mt-0.5" style={{ color: "var(--text-muted)" }}>
                {subtitle}
              </p>
            )}
          </div>
          <button onClick={onClose} className="sa-icon-btn shrink-0" aria-label="Close">
            <X size="1.125rem" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <footer className="px-6 py-4" style={{ borderTop: "1px solid var(--border)" }}>
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}

/** Centred popup (e.g. "Approve this conference?"). */
export function Modal({ title, subtitle, children, footer, onClose, wide }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; onClose: () => void; wide?: boolean }) {
  useEscape(onClose, true);
  return createPortal(
    <div className="sa-root fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: "transparent", minHeight: 0 }}>
      <div className="absolute inset-0" style={{ background: "rgba(11,16,32,0.45)" }} onClick={onClose} />
      <div className={`relative w-full ${wide ? "max-w-[45rem]" : "max-w-[32.5rem]"} max-h-[calc(100vh-2rem)] bg-white rounded-2xl flex flex-col`} style={{ boxShadow: "var(--shadow-pop)" }} role="dialog" aria-modal="true" aria-label={title}>
        <header className="flex items-start justify-between gap-3 px-6 py-4" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="min-w-0">
            <h3 className="text-[1rem] font-semibold leading-snug" style={{ color: "var(--text)" }}>
              {title}
            </h3>
            {subtitle && (
              <p className="text-[0.8125rem] mt-0.5" style={{ color: "var(--text-muted)" }}>
                {subtitle}
              </p>
            )}
          </div>
          <button onClick={onClose} className="sa-icon-btn shrink-0" aria-label="Close">
            <X size="1.125rem" />
          </button>
        </header>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <footer className="px-6 py-4" style={{ borderTop: "1px solid var(--border)" }}>
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** How long a decision can be undone before it is sent (the prototype's UNDO_MS). */
export const UNDO_MS = 10_000;

/* `undo`: the toast offers Undo while a decision is held back (and stays for UNDO_MS). */
export function Toast({ text, onDone, undo }: { text: string | null; onDone: () => void; undo?: () => void }) {
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(onDone, undo ? UNDO_MS : 3200);
    return () => clearTimeout(t);
  }, [text, onDone, undo]);
  if (!text) return null;
  return (
    <div className="fixed bottom-6 right-6 z-[60] sa-rise" role="status">
      <div className="flex items-center gap-2.5 rounded-xl pl-4 pr-2 py-2 min-h-[2.875rem] text-[0.8438rem] font-medium text-white" style={{ background: "var(--navy)", boxShadow: "var(--shadow-pop)" }}>
        <CheckCircle2 size="1.125rem" className="shrink-0" style={{ color: "#4ADE80" }} />
        <span className="pr-2">{text}</span>
        {undo && (
          <button type="button" onClick={undo} className="shrink-0 rounded-lg px-3 py-1.5 text-[0.8125rem] font-semibold hover:bg-white/10 cursor-pointer" style={{ color: "#C4B5FD" }}>
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

export function Fields({ rows }: { rows: ([string, ReactNode] | false | null)[] }) {
  return (
    <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-3 text-[0.8438rem]">
      {rows.filter((r): r is [string, ReactNode] => Boolean(r)).map(([k, v]) => (
        <div key={k} className="contents">
          <dt style={{ color: "var(--text-muted)" }}>{k}</dt>
          <dd className="font-medium break-words" style={{ color: "var(--text)" }}>
            {v || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h4 className="text-[0.75rem] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--text-faint)" }}>
        {title}
      </h4>
      {children}
    </section>
  );
}

export function ExtLink({ href }: { href: string | null }) {
  if (!href) return <>—</>;
  const url = href.startsWith("http") ? href : `https://${href}`;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="hover:underline break-all" style={{ color: "var(--primary)" }}>
      {href.replace(/^https?:\/\//, "")}
    </a>
  );
}

export function TextField({ label, value, onChange, placeholder, hint, required, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: ReactNode; required?: boolean; type?: string }) {
  return (
    <label className="block mb-4">
      <span className="block text-[0.8125rem] font-semibold mb-1.5" style={{ color: "var(--text)" }}>
        {label}
        {required && <span style={{ color: "var(--danger-ink)" }}> *</span>}
      </span>
      <input className="sa-input" type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      {hint && (
        <span className="block text-[0.75rem] mt-1" style={{ color: "var(--text-muted)" }}>
          {hint}
        </span>
      )}
    </label>
  );
}

/** Loading / failed / empty states, so a page never shows invented data. */
export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>
      <Loader2 size="1.125rem" className="sa-spin" /> {label}
    </div>
  );
}
export function Failed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Card className="text-center">
      <p className="text-[0.875rem] font-semibold" style={{ color: "var(--text)" }}>
        Couldn&apos;t load this page
      </p>
      <p className="text-[0.8125rem] mt-1 mb-4" style={{ color: "var(--text-muted)" }}>
        {errorText(error)}
      </p>
      <Button variant="soft" onClick={onRetry}>
        Try again
      </Button>
    </Card>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="text-center py-12 text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>
      {children}
    </p>
  );
}

/** Tabs with counts (Active / Deactivated / All …), a search box and optional buttons (the prototype's Toolbar). */
export function Toolbar<K extends string>({ tabs, tab, setTab, query, setQuery, placeholder, right }: { tabs: [K, string, number][]; tab: K; setTab: (k: K) => void; query: string; setQuery: (q: string) => void; placeholder: string; right?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-6 pt-5 pb-4">
      <div className="flex gap-1 flex-wrap" role="tablist">
        {tabs.map(([k, label, n]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`sa-tab ${tab === k ? "active" : ""} cursor-pointer`} onClick={() => setTab(k)}>
            {label} <span className="ml-1 opacity-70">{n}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 max-lg:flex-wrap">
        <label className="relative flex-1 max-lg:min-w-[11.25rem] md:w-72">
          <Search size="1rem" className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-faint)" }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="sa-input !pl-9" />
        </label>
        {right}
      </div>
    </div>
  );
}

/* Header sorting (the prototype's sort.js): click a column to sort by it, again to flip. Each column
   says how to read its value and which way it sorts first (numbers and dates usually newest/largest first). */
/* Paging by scrolling: a list shows its first 25 rows and the next 25 load as you scroll near its end. Changing what is
   listed (`resetKey`: tab, filters, search, sort) starts again from the first 25. */
export const PAGE_SIZE = 25;
export function usePaging<T>(rows: T[], resetKey: string) {
  const [state, setState] = useState({ count: PAGE_SIZE, key: resetKey });
  const count = state.key === resetKey ? state.count : PAGE_SIZE;
  const more = useCallback(() => setState({ count: count + PAGE_SIZE, key: resetKey }), [count, resetKey]);
  return { rows: rows.slice(0, count), total: rows.length, shown: Math.min(count, rows.length), hasMore: count < rows.length, more };
}

/** The end of a list: loads more rows when it scrolls into view (a button is there too, for keyboards), then says all are shown. */
export function ScrollMore({ shown, total, hasMore, onMore, busy = false, noun = "rows" }: { shown: number; total?: number; hasMore: boolean; onMore: () => void; busy?: boolean; noun?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore || busy) return;
    const io = new IntersectionObserver((entries) => { if (entries[0]?.isIntersecting) onMore(); }, { rootMargin: "320px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, busy, onMore, shown]);
  if (shown === 0) return null;
  return (
    <div ref={ref} className="flex items-center justify-center gap-3 px-6 py-4 text-[0.8125rem]" style={{ borderTop: "1px solid var(--border)", color: "var(--text-muted)" }}>
      {hasMore ? (
        <button type="button" onClick={onMore} disabled={busy} className="inline-flex items-center gap-2 font-semibold cursor-pointer disabled:cursor-default" style={{ color: "var(--primary)" }}>
          <Loader2 size="0.875rem" className={busy ? "animate-spin" : ""} aria-hidden="true" />
          {busy ? "Loading more…" : `Showing ${shown.toLocaleString("en-US")}${total !== undefined ? ` of ${total.toLocaleString("en-US")}` : ""} · load more`}
        </button>
      ) : (
        <span>{total !== undefined && total > PAGE_SIZE ? `All ${total.toLocaleString("en-US")} ${noun} shown` : `${shown.toLocaleString("en-US")} ${noun}`}</span>
      )}
    </div>
  );
}

/** The shared list ending for a usePaging list. */
export function Pagination({ paging, noun }: { paging: ReturnType<typeof usePaging<unknown>>; noun?: string }) {
  return <ScrollMore shown={paging.shown} total={paging.total} hasMore={paging.hasMore} onMore={paging.more} noun={noun} />;
}

export type SortSpec<T> = Record<string, { get: (row: T) => string | number | null; first?: "asc" | "desc" }>;
export function useSort<T>(rows: T[], spec: SortSpec<T>, initial: Sort<string> | null = null) {
  const [sort, setSort] = useState<Sort<string> | null>(initial);
  const sorted = useMemo(() => {
    if (!sort || !spec[sort.key]) return rows;
    const { get } = spec[sort.key];
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" })) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);
  const toggle = (key: string) => setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: spec[key]?.first ?? "asc" }));
  return { sorted, sort: sort ?? { key: "", dir: "asc" as const }, toggle };
}

/* ---------- lists: counts that filter, dropdown filters, little bars, CSV ---------- */

export const fmtNum = (n: number) => n.toLocaleString("en-US");
export const fmtMoney = (n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { maximumFractionDigits: n >= 1000 ? 0 : 2 })}`;

/** A count above a list; clicking it filters the list (the active one has a violet border). */
export function FilterTile({ label, n, note, active, onClick }: { label: string; n: ReactNode; note?: ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`sa-tile ${active ? "active" : ""}`}>
      <span className="text-[0.7813rem] font-semibold" style={{ color: "var(--text-muted)" }}>{label}</span>
      <span className="text-[1.5rem] font-extrabold leading-tight" style={{ color: "var(--text)" }}>{n}</span>
      {note && <span className="text-[0.75rem] truncate max-w-full" style={{ color: "var(--text-muted)" }}>{note}</span>}
    </button>
  );
}

/** A dropdown filter; violet while it narrows the list. The first option is "everything". */
export function SelectFilter<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  // As wide as its longest option, so the filter row does not move when another one is picked.
  const longest = Math.max(...options.map(([, l]) => l.length));
  return (
    <select style={{ width: `calc(${longest}ch * 0.92 + 3rem)`, maxWidth: "100%" }} aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)} className={`sa-select ${value !== options[0]?.[0] ? "on" : ""}`}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

/** A thin progress bar under a figure: amber below half, violet from half, green when done. */
export function MiniMeter({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <span className="sa-mini-meter block" aria-hidden="true">
      <span style={{ width: `${p}%`, background: p >= 100 ? "#16A34A" : p >= 50 ? "#7C3AED" : "#F59E0B" }} />
    </span>
  );
}

/** "12 min ago", "Today, 08:10", "Yesterday", "3 days ago", else the date. */
export function seenLabel(iso: string | null): string {
  if (!iso) return "Never signed in";
  const at = new Date(iso);
  const mins = Math.floor((Date.now() - at.getTime()) / 60_000);
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const today = new Date();
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(at)) / 86_400_000);
  if (days === 0) return `Today, ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return fmtDate(iso);
}

/** Downloads rows as a CSV file (opens in Excel). */
export function downloadCsv(fileName: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
