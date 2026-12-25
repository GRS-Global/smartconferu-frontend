"use client";
/* Master data (the prototype's CataloguePages.jsx and MasterPages.jsx › ResearchAreasPage), kept in
   the database through the API. Nothing is deleted: societies are deactivated, institutions and
   research areas retired (and can come back). Society logo upload waits for file storage (S3): the
   shipped logos (public/societies/<key>.*) are shown, else the acronym tile. A society's member
   count needs backend work. */
import { useState } from "react";
import { Building2, GitMerge, Landmark, Network, Pencil, Plus, Power, RefreshCw, RotateCcw, Sparkles, Upload } from "lucide-react";
import { SOCIETIES } from "@/lib/societies";
import {
  createInstitution,
  createResearchArea,
  createSociety,
  loadInstitutionPage,
  loadPrimaryAreas,
  loadSubareaPage,
  loadSocietyPage,
  mergeInstitution,
  suggestInstitution,
  updateInstitution,
  updateResearchArea,
  updateSociety,
  type Institution,
  type InstitutionLookup,
  type SecondaryArea,
  type Society,
} from "../services";
import { useData } from "../use-data";
import { useDebounced, usePagedList, useServerSort } from "../use-paged-list";
import { InstitutionSearchSelect } from "./institution-search";
import { ProfileRequestsPanel, useProfileRequests } from "./profile-requests-section";
import { useSearchParams } from "next/navigation";
import { TagsInput } from "./tags-input";
import { Badge, Button, Card, CardTitle, ScrollMore, Drawer, errorText, ExtLink, Failed, Loading, PageTitle, SortTh, TextField, Toast, Toolbar } from "./ui";

const LOGOS = new Map(SOCIETIES.map((s) => [s.id, s.logo]));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function DrawerFooter({ onCancel, onSave, label, busy, disabled }: { onCancel: () => void; onSave: () => void; label: string; busy: boolean; disabled?: boolean }) {
  return (
    <div className="flex justify-end gap-2">
      <Button tone="neutral" variant="soft" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
      <Button onClick={onSave} busy={busy} disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}

function FormError({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-[0.7813rem] -mt-2 mb-3" style={{ color: "var(--danger-ink)" }}>
      {error}
    </p>
  ) : null;
}

/** Runs a save, keeps the drawer open with the API's message when it fails. */
function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, save };
}

function Monogram({ text, logo }: { text: string; logo?: string | null }) {
  if (logo) {
    return (
      <span className="w-10 h-10 rounded-lg inline-flex items-center justify-center shrink-0 overflow-hidden border" style={{ borderColor: "var(--border)", background: "#FFFFFF" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" className="max-w-[2.125rem] max-h-[2.125rem] object-contain" />
      </span>
    );
  }
  return (
    <span className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[0.6563rem] font-bold shrink-0 text-center leading-tight px-1" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}>
      {text.slice(0, 7)}
    </span>
  );
}

function FootNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[0.7813rem] mt-3" style={{ color: "var(--text-muted)" }}>
      {children}
    </p>
  );
}

// ---------- Societies ----------

function SocietyDrawer({ society, existing, onClose, onSaved }: { society: Society | "new"; existing: Society[]; onClose: () => void; onSaved: (s: Society, isNew: boolean) => void }) {
  const isNew = society === "new";
  const [form, setForm] = useState({ name: isNew ? "" : society.name, acronym: isNew ? "" : society.acronym, url: isNew ? "" : (society.url ?? "") });
  const { busy, error, save } = useSave();
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const duplicate = existing.some((s) => (isNew || s.id !== society.id) && (norm(s.name) === norm(form.name) || (form.acronym.trim() && s.acronym.toLowerCase() === form.acronym.trim().toLowerCase())));
  const valid = form.name.trim() && form.acronym.trim() && !duplicate;
  const submit = () =>
    void save(async () => {
      const values = { name: form.name.trim(), acronym: form.acronym.trim(), url: form.url.trim() || null };
      onSaved(isNew ? await createSociety(values) : await updateSociety(society.id, values), isNew);
    });
  const logo = isNew ? null : LOGOS.get(society.key);
  return (
    <Drawer
      open
      onClose={onClose}
      title={isNew ? "Add a society" : `Edit ${society.acronym}`}
      subtitle={isNew ? "It appears in the Memberships dropdown for every member." : "Changes show everywhere this society is used."}
      footer={<DrawerFooter onCancel={onClose} onSave={submit} label={isNew ? "Add society" : "Save changes"} busy={busy} disabled={!valid} />}
    >
      <TextField label="Official name" value={form.name} onChange={set("name")} placeholder="e.g. Indian Society for Technical Education" required />
      <TextField label="Acronym" value={form.acronym} onChange={set("acronym")} placeholder="e.g. ISTE" required />
      {duplicate && <FormError error="A society with this name or acronym is already in the list." />}
      <TextField label="Website" value={form.url} onChange={set("url")} placeholder="https://" />
      <div>
        <span className="block text-[0.8125rem] font-semibold mb-1.5" style={{ color: "var(--text)" }}>
          Logo
        </span>
        <div className="flex items-center gap-3">
          <Monogram text={form.acronym || "?"} logo={logo} />
          <span className="inline-flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-[0.8125rem] cursor-not-allowed" style={{ borderColor: "var(--border-strong)", color: "var(--text-faint)" }} title="Coming soon">
            <Upload size="0.9375rem" /> {logo ? "Replace logo" : "Upload logo"}
          </span>
        </div>
        <p className="text-[0.75rem] mt-1.5" style={{ color: "var(--text-muted)" }}>
          Square PNG or SVG. Without one, the acronym tile is shown. Uploading logos is coming soon.
        </p>
      </div>
      <div className="mt-4">
        <FormError error={error} />
      </div>
    </Drawer>
  );
}

export function SocietiesPage() {
  const reqs = useProfileRequests("society");
  const [tab, setTab] = useState<"active" | "inactive" | "all" | "requests">(useSearchParams().get("tab") === "requests" ? "requests" : "active");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Society | "new" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // The server searches, filters by tab, sorts, counts and pages the list (50 at a time); the search waits for a pause in typing.
  const searched = useDebounced(query, 300);
  const { sort, toggle: sortBy } = useServerSort({ key: "society", dir: "asc" });
  const status = tab === "requests" ? "all" : tab;
  const list = usePagedList<Society, { all: number; active: number; inactive: number }>(
    `${status}|${searched}|${sort.key}|${sort.dir}`,
    (offset) => loadSocietyPage({ search: searched, status, sort: sort.key, dir: sort.dir, offset }).then((p) => ({ rows: p.rows, total: p.total, extra: p.counts })),
    tab !== "requests",
  );
  const rows = list.rows;
  const reload = list.reload;
  if (tab !== "requests" && list.extra === null && list.loading) return <Loading />;
  if (tab !== "requests" && list.extra === null && list.error) return <Failed error={list.error} onRetry={list.reload} />;
  const count = (k: typeof tab) => (k === "requests" ? reqs.waiting : list.extra?.[k] ?? 0);
  const th = (label: string, key: string, className?: string) => <SortTh label={label} sortKey={key} sort={sort} onSort={sortBy} className={className} />;
  // A saved change can move a row to another tab, change a count or the order: read the list again.
  const replace = () => list.reload();
  const toggle = async (s: Society) => {
    try {
      const next = await updateSociety(s.id, { status: s.status === "active" ? "inactive" : "active" });
      replace();
      setToast(next.status === "active" ? `${s.acronym} is back in the dropdown` : `${s.acronym} hidden from new memberships`);
    } catch (e) {
      setToast(errorText(e));
    }
  };
  return (
    <>
      <PageTitle title="Societies" icon={Landmark} />
      <Card className="!p-0">
        <Toolbar
          tabs={[
            ["active", "Active", count("active")],
            ["inactive", "Deactivated", count("inactive")],
            ["all", "All", count("all")],
            ["requests", "New requests", reqs.waiting],
          ]}
          tab={tab}
          setTab={setTab}
          query={query}
          setQuery={setQuery}
          placeholder="Search name or acronym"
          right={
            <Button onClick={() => setEditing("new")} className="shrink-0">
              <Plus size="1rem" />
              Add
            </Button>
          }
        />
        {tab === "requests" ? (
          <ProfileRequestsPanel kind="society" reqs={reqs} query={query} onApproved={reload} />
        ) : (
          <>
          <div className="overflow-x-auto">
          <table className="sa-table">
            <thead>
              <tr>
                {th("Society", "society", "!pl-6")}
                {th("Website", "website")}
                {th("Status", "status")}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} style={s.status === "inactive" ? { opacity: 0.65 } : undefined}>
                  <td className="!pl-6">
                    <div className="flex items-center gap-3">
                      <Monogram text={s.acronym} logo={LOGOS.get(s.key)} />
                      <div className="min-w-0">
                        <p className="font-semibold" style={{ color: "var(--text)" }}>
                          {s.acronym}
                        </p>
                        <p className="text-[0.7813rem] truncate max-w-[21.25rem]" style={{ color: "var(--text-muted)" }}>
                          {s.name}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="text-[0.8125rem]">
                    <ExtLink href={s.url} />
                  </td>
                  <td>{s.status === "inactive" ? <Badge tone="neutral">Deactivated</Badge> : <Badge tone="success">Active</Badge>}</td>
                  <td className="pr-6">
                    <div className="flex justify-end gap-1">
                      <button className="sa-icon-btn cursor-pointer" aria-label={`Edit ${s.acronym}`} title="Edit" onClick={() => setEditing(s)}>
                        <Pencil size="1rem" />
                      </button>
                      <button
                        className="sa-icon-btn cursor-pointer"
                        aria-label={s.status === "inactive" ? `Reactivate ${s.acronym}` : `Deactivate ${s.acronym}`}
                        title={s.status === "inactive" ? "Reactivate" : "Deactivate — hide from new memberships"}
                        onClick={() => void toggle(s)}
                      >
                        {s.status === "inactive" ? <RotateCcw size="1rem" /> : <Power size="1rem" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={4} className="!py-12 text-center" style={{ color: "var(--text-muted)" }}>
                    No societies match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
            <ScrollMore shown={rows.length} total={list.total} hasMore={list.hasMore} onMore={list.more} busy={list.loadingMore} noun="societies" />
          </>
        )}
      </Card>
      <FootNote>Deactivated societies stay on existing members&apos; profiles but can&apos;t be picked for new memberships.</FootNote>
      {editing && (
        <SocietyDrawer
          society={editing}
          existing={rows}
          onClose={() => setEditing(null)}
          onSaved={(s, isNew) => {
            replace();
            setEditing(null);
            setToast(isNew ? `${s.acronym} added to the list` : `${s.acronym} saved`);
          }}
        />
      )}
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}

// ---------- Institutions ----------

function InstitutionDrawer({ institution, onClose, onSaved }: { institution: Institution | "new"; onClose: () => void; onSaved: (i: Institution, isNew: boolean) => void }) {
  const isNew = institution === "new";
  const [form, setForm] = useState({
    name: isNew ? "" : institution.name,
    aliases: isNew ? ([] as string[]) : institution.aliases,
    country: isNew ? "" : (institution.country ?? ""),
    city: isNew ? "" : (institution.city ?? ""),
    website: isNew ? "" : (institution.website ?? ""),
    departments: isNew ? "" : institution.departments.join("\n"),
  });
  const { busy, error, save } = useSave();
  const set = (k: Exclude<keyof typeof form, "aliases">) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const [ai, setAi] = useState<InstitutionLookup | null>(null);
  const [asking, setAsking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const askAi = async (refresh: boolean) => {
    setAsking(true);
    setAiError(null);
    try {
      setAi(await suggestInstitution(form.name.trim(), refresh));
    } catch (e) {
      setAiError(errorText(e));
    } finally {
      setAsking(false);
    }
  };
  const aiSuggestions = ai?.found ? [...(norm(ai.name) !== norm(form.name) ? [ai.name] : []), ...ai.aliases].filter((a) => norm(a) !== norm(form.name)) : [];
  const aiCity = ai?.found ? [ai.city, ai.state].filter(Boolean).join(", ") : "";
  // What the AI can fill in that is still empty in the form.
  const aiFill = ai?.found ? { city: form.city.trim() ? "" : aiCity, country: form.country.trim() ? "" : ai.country, website: form.website.trim() ? "" : ai.website } : null;
  const canFill = Boolean(aiFill && (aiFill.city || aiFill.country || aiFill.website));
  // One per line; duplicates (by normalized name) are dropped, first spelling kept.
  const departments = form.departments
    .split("\n")
    .map((d) => d.trim())
    .filter(Boolean)
    .filter((d, i, list) => list.findIndex((x) => norm(x) === norm(d)) === i);
  const submit = () =>
    void save(async () => {
      const values = { name: form.name.trim(), aliases: form.aliases, country: form.country.trim() || null, city: form.city.trim() || null, website: form.website.trim() || null, departments };
      onSaved(isNew ? await createInstitution(values) : await updateInstitution(institution.id, values), isNew);
    });
  return (
    <Drawer
      open
      onClose={onClose}
      title={isNew ? "Add an institution" : `Edit ${institution.name}`}
      subtitle="One official name, the other names people type, and its verified departments."
      footer={<DrawerFooter onCancel={onClose} onSave={submit} label={isNew ? "Add institution" : "Save changes"} busy={busy} disabled={!form.name.trim()} />}
    >
      <TextField label="Official name" value={form.name} onChange={set("name")} placeholder="e.g. Indian Institute of Technology Bombay" required hint="Full name, no abbreviations; add the city only to tell campuses apart." />
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
          Not sure of its other names? Let the AI search the web.
        </span>
        <Button variant="soft" onClick={() => void askAi(Boolean(ai))} busy={asking} disabled={form.name.trim().length < 2}>
          {ai ? <RefreshCw size="0.875rem" aria-hidden="true" /> : <Sparkles size="0.875rem" aria-hidden="true" />}
          {asking ? "Searching the web…" : ai ? "Suggest again" : "Suggest with AI"}
        </Button>
      </div>
      {aiError && <FormError error={aiError} />}
      {ai && !ai.found && (
        <p className="mb-3 rounded-lg px-3 py-2 text-[0.7813rem]" style={{ background: "var(--muted)", color: "var(--text-muted)" }}>
          The AI found no institution by this name.{ai.note ? ` ${ai.note}` : ""}
        </p>
      )}
      {ai?.found && norm(ai.name) !== norm(form.name) && (
        <p className="mb-3 rounded-lg px-3 py-2 text-[0.7813rem]" style={{ background: "var(--warning-soft)", color: "var(--text)" }}>
          Its official name may be <b>{ai.name}</b>.{" "}
          <button type="button" className="cursor-pointer font-semibold hover:underline" style={{ color: "var(--primary)" }} onClick={() => setForm((f) => ({ ...f, name: ai.name, aliases: f.aliases.some((a) => norm(a) === norm(f.name)) || !f.name.trim() ? f.aliases : [...f.aliases, f.name.trim()] }))}>
            Use this name
          </button>
        </p>
      )}
      <TagsInput
        label="Other names people use"
        value={form.aliases}
        onChange={(aliases) => setForm((f) => ({ ...f, aliases }))}
        placeholder="e.g. IIT Bombay, then press Enter"
        hint="Short forms, old names, other spellings. A member searching any of them finds this institution."
        suggestions={aiSuggestions}
        suggestionsLabel="Suggested by AI — click to add"
      />
      {canFill && aiFill && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-[0.7813rem]" style={{ background: "#FAFAFF", border: "1px dashed var(--border)" }}>
          <span className="min-w-0" style={{ color: "var(--text)" }}>
            <span style={{ color: "var(--text-muted)" }}>Suggested place and website: </span>
            {[aiFill.city, aiFill.country, aiFill.website.replace(/^https?:\/\//, "")].filter(Boolean).join(" · ")}
          </span>
          <button type="button" className="shrink-0 cursor-pointer font-semibold hover:underline" style={{ color: "var(--primary)" }} onClick={() => setForm((f) => ({ ...f, city: f.city.trim() || aiCity, country: f.country.trim() || ai?.country || "", website: f.website.trim() || ai?.website || "" }))}>
            Fill in
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <TextField label="City" value={form.city} onChange={set("city")} placeholder="e.g. Mumbai" />
        <TextField label="Country" value={form.country} onChange={set("country")} placeholder="e.g. India" />
      </div>
      <TextField label="Website" value={form.website} onChange={set("website")} placeholder="https://" />
      <label className="block mb-4">
        <span className="block text-[0.8125rem] font-semibold mb-1.5" style={{ color: "var(--text)" }}>
          Departments{" "}
          <span className="font-normal" style={{ color: "var(--text-muted)" }}>
            ({departments.length})
          </span>
        </span>
        <textarea className="sa-input !h-auto py-2.5 leading-relaxed" rows={7} value={form.departments} onChange={(e) => set("departments")(e.target.value)} placeholder={"Department of Computer Science & Engineering\nSchool of Management"} />
        <span className="block text-[0.7813rem] mt-1.5" style={{ color: "var(--text-muted)" }}>
          One per line, full official name (“Department of …”, “School of …”). Members pick from this list; anything else comes to Approvals › Department Names.
        </span>
      </label>
      <FormError error={error} />
    </Drawer>
  );
}

function MergeDrawer({ institution, onClose, onMerged }: { institution: Institution; onClose: () => void; onMerged: (kept: Institution) => void }) {
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const into = target?.id ?? "";
  const { busy, error, save } = useSave();
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Merge ${institution.name}`}
      subtitle="Use this when two entries are the same institution."
      footer={<DrawerFooter onCancel={onClose} onSave={() => void save(async () => onMerged(await mergeInstitution(institution.id, into)))} label="Merge" busy={busy} disabled={!into} />}
    >
      <label className="block">
        <span className="block text-[0.8125rem] font-semibold mb-1.5" style={{ color: "var(--text)" }}>
          Keep this one
        </span>
        <InstitutionSearchSelect value={target} onChange={setTarget} excludeId={institution.id} />
      </label>
      {target && (
        <p className="text-[0.8125rem] mt-4 rounded-xl p-4" style={{ background: "var(--muted)", color: "var(--text-soft)" }}>
          “{institution.name}” is retired and becomes a short form of <b>{target.name}</b>, so searching for it still finds the right one. Profiles and reviewer records that used it point at {target.name}, and conflict-of-interest checks run again.
        </p>
      )}
      <div className="mt-4">
        <FormError error={error} />
      </div>
    </Drawer>
  );
}

/** Columns that start with the biggest first when clicked (counts). */
const DESC_FIRST = ["aliases", "departments", "people"] as const;

export function InstitutionsPage() {
  const reqs = useProfileRequests("institution");
  const [tab, setTab] = useState<"active" | "retired" | "all" | "requests">(useSearchParams().get("tab") === "requests" ? "requests" : "active");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ mode: "new" } | { mode: "edit" | "merge"; institution: Institution } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // The server searches, filters by tab, sorts, counts and pages the list (50 at a time); the search waits for a pause in typing.
  const searched = useDebounced(query, 300);
  const { sort, toggle: sortBy } = useServerSort({ key: "institution", dir: "asc" }, DESC_FIRST);
  const status = tab === "requests" ? "all" : tab;
  const list = usePagedList<Institution, { all: number; active: number; retired: number }>(
    `${status}|${searched}|${sort.key}|${sort.dir}`,
    (offset) => loadInstitutionPage({ search: searched, status, sort: sort.key, dir: sort.dir, offset }).then((p) => ({ rows: p.rows, total: p.total, extra: p.counts })),
    tab !== "requests",
  );
  const rows = list.rows;
  const paging = { rows };
  const reload = list.reload;
  if (tab !== "requests" && list.extra === null && list.loading) return <Loading />;
  if (tab !== "requests" && list.extra === null && list.error) return <Failed error={list.error} onRetry={list.reload} />;
  const count = (k: typeof tab) => (k === "requests" ? reqs.waiting : list.extra?.[k] ?? 0);
  const th = (label: string, key: string, className?: string) => <SortTh label={label} sortKey={key} sort={sort} onSort={sortBy} className={className} />;
  // A saved change can move a row to another tab, change a count or the order: read the list again.
  const replace = () => list.reload();
  const toggle = async (i: Institution) => {
    try {
      const next = await updateInstitution(i.id, { status: i.status === "active" ? "retired" : "active" });
      replace();
      setToast(next.status === "active" ? `${i.name} restored` : `${i.name} retired`);
    } catch (e) {
      setToast(errorText(e));
    }
  };
  return (
    <>
      <PageTitle title="Institutions" icon={Building2} />
      <Card className="!p-0">
        <Toolbar
          tabs={[
            ["active", "Active", count("active")],
            ["retired", "Retired", count("retired")],
            ["all", "All", count("all")],
            ["requests", "New requests", reqs.waiting],
          ]}
          tab={tab}
          setTab={setTab}
          query={query}
          setQuery={setQuery}
          placeholder="Search name or short form"
          right={
            <Button onClick={() => setEditing({ mode: "new" })} className="shrink-0">
              <Plus size="1rem" />
              Add
            </Button>
          }
        />
        {tab === "requests" ? (
          <ProfileRequestsPanel kind="institution" reqs={reqs} query={query} onApproved={reload} />
        ) : (
          <>
          <div className="overflow-x-auto">
          <table className="sa-table">
            <thead>
              <tr>
                {th("Institution", "institution", "!pl-6")}
                {th("Other names", "aliases")}
                {th("Where", "country")}
                {th("Departments", "departments")}
                {th("People", "people")}
                {th("Status", "status")}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {paging.rows.map((i) => (
                <tr key={i.id} style={i.status === "retired" ? { opacity: 0.65 } : undefined}>
                  <td className="!pl-6">
                    <p className="font-semibold" style={{ color: "var(--text)" }}>
                      {i.name}
                    </p>
                    {i.website && (
                      <p className="text-[0.75rem]">
                        <ExtLink href={i.website} />
                      </p>
                    )}
                    {i.mergedInto && (
                      <p className="text-[0.75rem]" style={{ color: "var(--text-muted)" }}>
                        Merged into {i.mergedInto.name}
                      </p>
                    )}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1 max-w-[17.5rem] min-w-0">
                      {i.aliases.slice(0, 4).map((a) => (
                        <Badge key={a} tone="neutral" className="max-w-full min-w-0">
                          <span className="truncate" title={a}>
                            {a}
                          </span>
                        </Badge>
                      ))}
                      {i.aliases.length > 4 && <Badge tone="neutral">+{i.aliases.length - 4}</Badge>}
                      {!i.aliases.length && (
                        <span className="text-[0.7813rem]" style={{ color: "var(--text-faint)" }}>
                          None
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="text-[0.8125rem]">{[i.city, i.country].filter(Boolean).join(", ") || "—"}</td>
                  <td>
                    {i.departments.length ? (
                      <span title={i.departments.join("\n")}>
                        <Badge tone="primary">{i.departments.length}</Badge>
                      </span>
                    ) : (
                      <span className="text-[0.7813rem]" style={{ color: "var(--text-faint)" }}>
                        None
                      </span>
                    )}
                  </td>
                  <td>{i.status === "retired" ? "—" : i.people}</td>
                  <td>{i.status === "retired" ? <Badge tone="neutral">Retired</Badge> : <Badge tone="success">Active</Badge>}</td>
                  <td className="pr-6">
                    <div className="flex justify-end gap-1">
                      {i.status === "retired" ? (
                        <button className="sa-icon-btn cursor-pointer" aria-label={`Restore ${i.name}`} title="Restore" onClick={() => void toggle(i)}>
                          <RotateCcw size="1rem" />
                        </button>
                      ) : (
                        <>
                          <button className="sa-icon-btn cursor-pointer" aria-label={`Edit ${i.name}`} title="Edit" onClick={() => setEditing({ mode: "edit", institution: i })}>
                            <Pencil size="1rem" />
                          </button>
                          <button className="sa-icon-btn cursor-pointer" aria-label={`Merge ${i.name}`} title="Merge into another" onClick={() => setEditing({ mode: "merge", institution: i })}>
                            <GitMerge size="1rem" />
                          </button>
                          <button className="sa-icon-btn cursor-pointer" aria-label={`Retire ${i.name}`} title="Retire — hide from search" onClick={() => void toggle(i)}>
                            <Power size="1rem" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={7} className="!py-12 text-center" style={{ color: "var(--text-muted)" }}>
                    No institutions match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
            <ScrollMore shown={rows.length} total={list.total} hasMore={list.hasMore} onMore={list.more} busy={list.loadingMore} noun="institutions" />
          </>
        )}
      </Card>
      <FootNote>Retired institutions don&apos;t appear in search. Merging keeps the old name as a short form, so people typing it still find the right one.</FootNote>
      {editing?.mode === "new" && (
        <InstitutionDrawer
          institution="new"
          onClose={() => setEditing(null)}
          onSaved={(i) => {
            replace();
            setEditing(null);
            setToast(`${i.name} added`);
          }}
        />
      )}
      {editing?.mode === "edit" && (
        <InstitutionDrawer
          institution={editing.institution}
          onClose={() => setEditing(null)}
          onSaved={(i) => {
            replace();
            setEditing(null);
            setToast(`${i.name} saved`);
          }}
        />
      )}
      {editing?.mode === "merge" && (
        <MergeDrawer
          institution={editing.institution}
          onClose={() => setEditing(null)}
          onMerged={(kept) => {
            setEditing(null);
            setToast(`Merged into ${kept.name}`);
            reload();
          }}
        />
      )}
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}

// ---------- Research areas ----------

export function ResearchAreasPage() {
  // The page reads the primary areas (with counts) once, and the secondary areas of the chosen primary 50 at a time.
  const { data, error, loading, reload: reloadPrimaries } = useData(loadPrimaryAreas);
  const reqs = useProfileRequests("research_area");
  const [view, setView] = useState<"areas" | "requests">(useSearchParams().get("tab") === "requests" ? "requests" : "areas");
  const [selected, setSelected] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null); // area id being renamed inline
  const [draft, setDraft] = useState("");
  const [newSub, setNewSub] = useState("");
  const [newPrimary, setNewPrimary] = useState<{ group: string | null; name: string }>({ group: null, name: "" });
  const [toast, setToast] = useState<string | null>(null);
  const [subQuery, setSubQuery] = useState("");
  const { error: saveError, setError, save } = useSave();
  const primaries = (data ?? []).flatMap((g) => g.areas.map((a) => ({ ...a, group: g.label })));
  const current = primaries.find((p) => p.id === selected) ?? primaries[0];
  const subSearched = useDebounced(subQuery, 300);
  const subs = usePagedList<SecondaryArea>(
    `${current?.id}|${subSearched}`,
    (offset) => loadSubareaPage(current!.id, { search: subSearched, offset }),
    view === "areas" && !!current,
  );
  const reload = () => {
    reloadPrimaries();
    subs.reload();
  };
  if (loading && !data) return <Loading />;
  if (error || !data) return <Failed error={error} onRetry={reload} />;
  const totalSubs = primaries.reduce((n, a) => n + a.activeSubareas, 0);
  const group = newPrimary.group ?? data[0]?.label ?? "Other";

  const rename = (area: SecondaryArea) => {
    const name = draft.trim();
    setRenaming(null);
    if (!name || name === area.name) return;
    void save(async () => {
      const res = await updateResearchArea(area.id, { name });
      setToast(`Renamed to ${name}${res.conferencesRenamed ? ` — conferences using it now show the new name` : ""}`);
      reload();
    });
  };
  const toggleRetire = (area: SecondaryArea) =>
    void save(async () => {
      await updateResearchArea(area.id, { status: area.status === "active" ? "retired" : "active" });
      setToast(area.status === "active" ? `${area.name} retired — existing conferences keep it, new ones can't pick it` : `${area.name} restored`);
      reload();
    });
  const addSub = () => {
    const name = newSub.trim();
    if (!current || !name || subs.rows.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
    void save(async () => {
      await createResearchArea({ name, parentId: current.id });
      setToast(`${name} added under ${current.name}`);
      setNewSub("");
      reload();
    });
  };
  const addPrimary = () => {
    const name = newPrimary.name.trim();
    if (!name || primaries.some((a) => a.name.toLowerCase() === name.toLowerCase())) return;
    void save(async () => {
      const created = await createResearchArea({ name, groupLabel: group });
      setToast(`${name} added`);
      setNewPrimary({ group, name: "" });
      setSelected(created.id);
      reload();
    });
  };
  const nameCell = (area: SecondaryArea, big = false) =>
    renaming === area.id ? (
      <input
        className="sa-input flex-1"
        value={draft}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") rename(area);
          if (e.key === "Escape") setRenaming(null);
        }}
        onBlur={() => rename(area)}
        aria-label={`New name for ${area.name}`}
      />
    ) : (
      <span className={`flex-1 min-w-0 ${big ? "" : "text-[0.8438rem]"}`} style={{ color: "var(--text)" }}>
        {area.name}
        {area.status === "retired" && (
          <Badge tone="neutral" className="ml-2">
            Retired
          </Badge>
        )}
      </span>
    );

  return (
    <>
      <PageTitle title="Research Areas" icon={Network} />
      <div className="flex gap-1 mb-5" role="tablist">
        <button role="tab" aria-selected={view === "areas"} className={`sa-tab ${view === "areas" ? "active" : ""} cursor-pointer`} onClick={() => setView("areas")}>
          Research areas
        </button>
        <button role="tab" aria-selected={view === "requests"} className={`sa-tab ${view === "requests" ? "active" : ""} cursor-pointer`} onClick={() => setView("requests")}>
          New requests <span className="ml-1 opacity-70">{reqs.waiting}</span>
        </button>
      </div>
      {view === "requests" && (
        <Card className="!p-0 pt-5">
          <ProfileRequestsPanel kind="research_area" reqs={reqs} onApproved={reload} />
        </Card>
      )}
      {view === "areas" && (
      <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Card className="!p-5">
          <p className="text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
            Primary areas
          </p>
          <p className="text-[1.375rem] font-bold" style={{ color: "var(--text)" }}>
            {primaries.filter((a) => a.status === "active").length}
          </p>
        </Card>
        <Card className="!p-5">
          <p className="text-[0.7813rem]" style={{ color: "var(--text-muted)" }}>
            Secondary areas in use
          </p>
          <p className="text-[1.375rem] font-bold" style={{ color: "var(--text)" }}>
            {totalSubs}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
        <Card className="!p-0 overflow-hidden self-start">
          <div className="max-h-[35rem] overflow-y-auto py-2">
            {data.map((g) => (
              <div key={g.label}>
                <p className="px-5 pt-3 pb-1 text-[0.6875rem] font-bold uppercase tracking-wider" style={{ color: "var(--text-faint)" }}>
                  {g.label}
                </p>
                {g.areas.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => {
                      setSelected(a.id);
                      setSubQuery("");
                      setRenaming(null);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-5 py-2 text-left text-[0.8438rem] cursor-pointer"
                    style={{ ...(a.id === current?.id ? { background: "var(--primary-soft)", color: "var(--primary)", fontWeight: 600 } : { color: "var(--text-soft)" }), opacity: a.status === "retired" ? 0.6 : 1 }}
                  >
                    <span className="truncate">{a.name}</span>
                    <span className="text-[0.75rem] shrink-0" style={{ color: "var(--text-faint)" }}>
                      {a.activeSubareas}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="border-t p-4" style={{ borderColor: "var(--border)" }}>
            <p className="text-[0.7813rem] font-semibold mb-2" style={{ color: "var(--text)" }}>
              Add a primary area
            </p>
            <select className="sa-input mb-2 cursor-pointer" value={group} onChange={(e) => setNewPrimary((p) => ({ ...p, group: e.target.value }))} aria-label="Group">
              {data.map((g) => (
                <option key={g.label}>{g.label}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <input className="sa-input" placeholder="e.g. Maritime Studies" value={newPrimary.name} onChange={(e) => setNewPrimary((p) => ({ ...p, name: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && addPrimary()} aria-label="New primary area" />
              <Button variant="soft" onClick={addPrimary} disabled={!newPrimary.name.trim()} aria-label="Add primary area">
                <Plus size="0.9375rem" />
              </Button>
            </div>
          </div>
        </Card>

        {current && (
          <Card>
            <CardTitle
              title={nameCell(current, true)}
              subtitle={`${current.activeSubareas} secondary areas · used by ${current.conferences} conference${current.conferences === 1 ? "" : "s"}`}
              right={
                <div className="flex gap-1 shrink-0">
                  <button
                    className="sa-icon-btn cursor-pointer"
                    title="Rename"
                    aria-label={`Rename ${current.name}`}
                    onClick={() => {
                      setRenaming(current.id);
                      setDraft(current.name);
                    }}
                  >
                    <Pencil size="0.9375rem" />
                  </button>
                  <button className="sa-icon-btn cursor-pointer" title={current.status === "active" ? "Retire — hide from new conferences" : "Restore"} aria-label={current.status === "active" ? `Retire ${current.name}` : `Restore ${current.name}`} onClick={() => toggleRetire(current)}>
                    {current.status === "active" ? <Power size="0.9375rem" /> : <RotateCcw size="0.9375rem" />}
                  </button>
                </div>
              }
            />
            {(current.totalSubareas > 50 || subQuery) && (
              <input className="sa-input mb-3" placeholder={`Search the secondary areas of ${current.name}`} value={subQuery} onChange={(e) => setSubQuery(e.target.value)} aria-label="Search secondary areas" />
            )}
            <ul className="divide-y divide-[var(--border)]">
              {subs.rows.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5" style={s.status === "retired" ? { opacity: 0.55 } : undefined}>
                  {nameCell(s)}
                  <span className="text-[0.75rem] w-[6rem] text-right shrink-0" style={{ color: "var(--text-muted)" }}>
                    {s.conferences} conference{s.conferences === 1 ? "" : "s"}
                  </span>
                  <button
                    className="sa-icon-btn cursor-pointer"
                    aria-label={`Rename ${s.name}`}
                    title="Rename"
                    onClick={() => {
                      setRenaming(s.id);
                      setDraft(s.name);
                    }}
                  >
                    <Pencil size="0.9375rem" />
                  </button>
                  <button className="sa-icon-btn cursor-pointer" aria-label={`${s.status === "retired" ? "Restore" : "Retire"} ${s.name}`} title={s.status === "retired" ? "Restore" : "Retire — hide from new conferences"} onClick={() => toggleRetire(s)}>
                    {s.status === "retired" ? <RotateCcw size="0.9375rem" /> : <Power size="0.9375rem" />}
                  </button>
                </li>
              ))}
              {!subs.loading && subs.rows.length === 0 && (
                <li className="py-3 text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>
                  {subSearched ? "No secondary area matches this search." : "No secondary areas yet."}
                </li>
              )}
              {subs.loading && subs.rows.length === 0 && (
                <li className="py-3 text-[0.8438rem]" style={{ color: "var(--text-muted)" }}>
                  Loading…
                </li>
              )}
            </ul>
            <ScrollMore shown={subs.rows.length} total={subs.total} hasMore={subs.hasMore} onMore={subs.more} busy={subs.loadingMore} noun="secondary areas" />
            <div className="flex gap-2 mt-4">
              <input className="sa-input" placeholder={`Add a secondary area under ${current.name}`} value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSub()} aria-label="New secondary area" />
              <Button onClick={addSub} disabled={!newSub.trim()}>
                <Plus size="0.9375rem" />
                Add
              </Button>
            </div>
            {saveError && (
              <p role="alert" className="text-[0.8125rem] mt-3" style={{ color: "var(--danger-ink)" }} onClick={() => setError(null)}>
                {saveError}
              </p>
            )}
            <FootNote>Renaming updates every conference that uses the area. Retired areas stay on existing conferences but can&apos;t be picked for new ones.</FootNote>
          </Card>
        )}
      </div>
      </>
      )}
      <Toast text={toast} onDone={() => setToast(null)} />
    </>
  );
}
