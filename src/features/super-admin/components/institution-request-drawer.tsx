"use client";
/* The review drawer for a waiting institution. Members type one place many ways ("GTU", "GTU Ahmedabad",
   "Gujarat Technological University, Gujarat"), so similar spellings arrive together:
   1 · What members typed — tick the spellings that are this place.
   2 · Find the official name — "Look it up with AI" (searches the web; the answer is saved) or a plain Google search.
   3 · Decide — add it to the list, say it is one already listed, or reject. Every spelling approved is kept as another
       name for it, so members who type any of them later find the official one. */
import { useMemo, useState } from "react";
import { AlertTriangle, Check, ExternalLink, RefreshCw, Search, Sparkles, X } from "lucide-react";
import { approveProfileRequest, lookupInstitution, loadInstitutions, rejectProfileRequest, type InstitutionLookup, type ProfileRequest } from "../services";
import { useData } from "../use-data";
import { Badge, Button, Drawer, errorText, ExtLink, TextField } from "./ui";

type Mode = "add" | "link" | "reject";

const lower = (s: string) => s.trim().toLowerCase();
const uniq = (list: string[]) => {
  const seen = new Set<string>();
  return list.filter((x) => {
    const k = lower(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};
const googleUrl = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const CONFIDENCE = { high: ["success", "Sure"], medium: ["warning", "Fairly sure"], low: ["danger", "Not sure"] } as const;

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2.5 text-[13.5px] font-bold" style={{ color: "var(--text)" }}>
        {n} · {title}
      </h3>
      {children}
    </section>
  );
}

/** The AI's answer, with "Use this" to copy it into the form. */
function LookupCard({ found, onUse, used }: { found: InstitutionLookup; onUse: () => void; used: boolean }) {
  if (!found.found) {
    return (
      <div className="rounded-xl p-3.5 text-[13px]" style={{ background: "var(--muted)", color: "var(--text)" }}>
        <p className="font-semibold">No real institution found for these names.</p>
        {found.note && <p className="mt-1" style={{ color: "var(--text-muted)" }}>{found.note}</p>}
      </div>
    );
  }
  const [tone, label] = CONFIDENCE[found.confidence];
  const place = [found.city, found.state, found.country].filter(Boolean).join(", ");
  return (
    <div className="rounded-xl p-3.5 text-[13px]" style={{ border: "1px solid var(--border)", background: "#FAFAFF" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14.5px] font-bold" style={{ color: "var(--text)" }}>{found.name}</p>
          {place && <p style={{ color: "var(--text-muted)" }}>{place}</p>}
          {found.website && <p className="mt-0.5"><ExtLink href={found.website} /></p>}
        </div>
        <Badge tone={tone}>{label}</Badge>
      </div>
      {found.aliases.length > 0 && (
        <p className="mt-2" style={{ color: "var(--text)" }}>
          <span style={{ color: "var(--text-muted)" }}>Also known as: </span>
          {found.aliases.join(", ")}
        </p>
      )}
      {found.note && <p className="mt-2" style={{ color: "var(--text-muted)" }}>{found.note}</p>}
      {found.sources.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-[12.5px]" style={{ color: "var(--text-muted)" }}>Where this came from ({found.sources.length})</summary>
          <ul className="mt-1.5 grid gap-1 text-[12.5px]">
            {found.sources.map((s) => (
              <li key={s.url} className="truncate">
                <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline" style={{ color: "var(--primary)" }}>{s.title || s.url}</a>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[12px]" style={{ color: "var(--text-faint)" }}>Looked up {new Date(found.lookedUpAt).toLocaleDateString()}</span>
        <Button variant="soft" onClick={onUse} disabled={used}>
          {used ? <><Check size={14} aria-hidden="true" /> Used</> : "Use this"}
        </Button>
      </div>
    </div>
  );
}

/** Other names people use: chips to remove, a box to add one. The ticked spellings are always kept. */
function NamesEditor({ kept, extra, setExtra }: { kept: string[]; extra: string[]; setExtra: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && ![...kept, ...extra].some((x) => lower(x) === lower(v))) setExtra([...extra, v]);
    setDraft("");
  };
  return (
    <div className="mb-4">
      <span className="mb-1.5 block text-[13px] font-semibold" style={{ color: "var(--text)" }}>Other names people use</span>
      <div className="flex flex-wrap gap-1.5 rounded-lg p-2" style={{ border: "1px solid var(--border)" }}>
        {kept.map((n) => (
          <span key={`k-${n}`} className="rounded-full px-2.5 py-1 text-[12.5px]" style={{ background: "var(--muted)", color: "var(--text)" }} title="A spelling members typed — always kept">
            {n}
          </span>
        ))}
        {extra.map((n) => (
          <span key={`e-${n}`} className="inline-flex items-center gap-1 rounded-full py-1 pl-2.5 pr-1.5 text-[12.5px]" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}>
            {n}
            <button type="button" aria-label={`Remove ${n}`} className="cursor-pointer rounded-full p-0.5 hover:bg-white/60" onClick={() => setExtra(extra.filter((x) => x !== n))}>
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          className="min-w-[140px] flex-1 px-1 text-[13px] outline-none"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder="Add a name, then press Enter"
          aria-label="Add another name"
        />
      </div>
      <span className="mt-1 block text-[12px]" style={{ color: "var(--text-muted)" }}>
        Members who type any of these will find the official name. The spellings you ticked above are always kept.
      </span>
    </div>
  );
}

export function InstitutionRequestDrawer({ group, onClose, onDone }: { group: ProfileRequest[]; onClose: () => void; onDone: (text: string) => void }) {
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(group.map((g) => g.id)));
  const chosen = group.filter((g) => ticked.has(g.id));
  const main = chosen[0];
  const alsoIds = chosen.slice(1).map((g) => g.id);
  const people = chosen.reduce((n, g) => n + g.requesters.length, 0);
  const onList = group.find((g) => g.onList)?.onList ?? null;

  const [lookup, setLookup] = useState<InstitutionLookup | null>(() => group.find((g) => g.lookup)?.lookup ?? null);
  const [looking, setLooking] = useState(false);
  const [used, setUsed] = useState(false);

  const [mode, setMode] = useState<Mode>(onList ? "link" : "add");
  const [name, setName] = useState(group[0].name);
  const [city, setCity] = useState("");
  const [country, setCountry] = useState(onList?.country ?? "");
  const [website, setWebsite] = useState("");
  const [extra, setExtra] = useState<string[]>([]);
  const [intoId, setIntoId] = useState(onList?.id ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listed = useData(loadInstitutions, []);
  const options = useMemo(() => (listed.data ?? []).filter((x) => x.status === "active").sort((a, b) => a.name.localeCompare(b.name)), [listed.data]);
  /** The AI's name may already be on the list under that exact name. */
  const lookupListed = lookup?.found ? options.find((o) => lower(o.name) === lower(lookup.name)) : undefined;
  const already = onList ?? (lookupListed ? { id: lookupListed.id, name: lookupListed.name } : null);

  const kept = uniq(chosen.map((g) => g.name)).filter((n) => lower(n) !== lower(name));

  const toggle = (id: string) => {
    const next = new Set(ticked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setTicked(next);
  };

  const look = async (refresh: boolean) => {
    if (!main) return;
    setLooking(true);
    setError(null);
    try {
      setLookup(await lookupInstitution(main.id, { alsoIds, refresh }));
      setUsed(false);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLooking(false);
    }
  };

  const use = () => {
    if (!lookup?.found) return;
    setName(lookup.name);
    setCity([lookup.city, lookup.state].filter(Boolean).join(", "));
    setCountry(lookup.country);
    setWebsite(lookup.website);
    const typed = new Set(chosen.map((g) => lower(g.name)));
    setExtra(uniq([...extra, ...lookup.aliases]).filter((a) => !typed.has(lower(a)) && lower(a) !== lower(lookup.name)));
    setUsed(true);
    if (lookupListed) {
      setIntoId(lookupListed.id);
      setMode("link");
    } else {
      setMode("add");
    }
  };

  const valid = chosen.length > 0 && (mode === "add" ? name.trim().length >= 2 : mode === "link" ? Boolean(intoId) : reason.trim().length >= 3);
  const n = chosen.length;
  const spellings = n === 1 ? "1 spelling" : `${n} spellings`;

  const submit = async () => {
    if (!main) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "reject") {
        await rejectProfileRequest(main.id, reason.trim(), alsoIds);
        onDone(`${n === 1 ? `“${main.name}” was` : `${n} spellings were`} rejected — the members were told why`);
      } else if (mode === "link") {
        await approveProfileRequest(main.id, { intoId, alsoIds, aliases: extra, city: city.trim() || undefined, country: country.trim() || undefined, website: website.trim() || undefined });
        const target = options.find((o) => o.id === intoId)?.name ?? onList?.name ?? "the listed institution";
        onDone(`Linked to “${target}” — its other names now include ${n === 1 ? `“${main.name}”` : `${n} more spellings`}`);
      } else {
        await approveProfileRequest(main.id, { name: name.trim(), alsoIds, aliases: extra, city: city.trim() || undefined, country: country.trim() || undefined, website: website.trim() || undefined });
        onDone(`“${name.trim()}” was added to Institutions — “Pending review” is cleared`);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const searchFor = main?.name ?? group[0].name;
  return (
    <Drawer
      open
      onClose={onClose}
      title={group[0].name}
      subtitle={group.length > 1 ? `New institution · ${group.length} similar spellings` : "New institution"}
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px]" style={{ color: "var(--text-muted)" }}>
            {people === 1 ? "1 member" : `${people} members`} will be updated
          </span>
          <div className="flex gap-2">
            <Button tone="neutral" variant="soft" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button tone={mode === "reject" ? "danger" : "primary"} onClick={() => void submit()} busy={busy} disabled={!valid}>
              {mode === "reject" ? `Reject ${spellings}` : mode === "link" ? `Link ${spellings}` : `Approve ${spellings} and add to list`}
            </Button>
          </div>
        </div>
      }
    >
      <Step n={1} title="What members typed">
        <div className="grid gap-1.5">
          {group.map((g) => (
            <label key={g.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2 text-[13.5px]" style={{ border: "1px solid var(--border)", background: ticked.has(g.id) ? "#FAFAFF" : "white" }}>
              <input type="checkbox" className="mt-0.5" checked={ticked.has(g.id)} onChange={() => toggle(g.id)} />
              <span className="min-w-0 flex-1">
                <span className="font-semibold" style={{ color: "var(--text)" }}>{g.name}</span>
                <span className="block text-[12.5px]" style={{ color: "var(--text-muted)" }}>
                  {g.requesters.map((p) => p.name).join(", ")}
                </span>
              </span>
              <Badge tone="neutral">{g.requesters.length}</Badge>
            </label>
          ))}
        </div>
        {group.length > 1 && (
          <p className="mt-1.5 text-[12px]" style={{ color: "var(--text-muted)" }}>
            These look like the same place. Untick any that is a different one — it stays waiting.
          </p>
        )}
      </Step>

      <Step n={2} title="Find the official name">
        <div className="mb-3 flex flex-wrap gap-2">
          <Button variant="soft" onClick={() => void look(Boolean(lookup))} busy={looking} disabled={!main}>
            {lookup ? <RefreshCw size={14} aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
            {looking ? "Searching the web…" : lookup ? "Look up again" : "Look it up with AI"}
          </Button>
          <a href={googleUrl(searchFor)} target="_blank" rel="noreferrer" className="sa-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13.5px] font-semibold" style={{ border: "1px solid var(--border)", color: "var(--text)" }}>
            <Search size={14} aria-hidden="true" /> Search on Google <ExternalLink size={12} aria-hidden="true" />
          </a>
        </div>
        {looking && !lookup && <p className="text-[12.5px]" style={{ color: "var(--text-muted)" }}>This takes about half a minute.</p>}
        {lookup && <LookupCard found={lookup} onUse={use} used={used} />}
        {already && (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-[13px]" style={{ background: "var(--warning-soft)", color: "var(--text)" }}>
            <AlertTriangle size={16} className="mt-0.5 shrink-0" style={{ color: "var(--warning)" }} aria-hidden="true" />
            <div className="flex-1">
              <p>
                <b>Already on the list:</b> {already.name}
              </p>
              {!(mode === "link" && intoId === already.id) && (
                <button type="button" className="mt-1 cursor-pointer font-semibold hover:underline" style={{ color: "var(--primary)" }} onClick={() => { setIntoId(already.id); setMode("link"); }}>
                  Link these spellings to it
                </button>
              )}
            </div>
          </div>
        )}
      </Step>

      <Step n={3} title="Decide">
        <div className="mb-4 grid gap-2" role="radiogroup" aria-label="Decision">
          {([
            ["add", "Add as a new institution"],
            ["link", "Same as one already on the list"],
            ["reject", "Reject"],
          ] as [Mode, string][]).map(([k, label]) => (
            <label key={k} className="flex cursor-pointer items-center gap-2 text-[13.5px]" style={{ color: "var(--text)" }}>
              <input type="radio" name="decision" checked={mode === k} onChange={() => setMode(k)} />
              {label}
            </label>
          ))}
        </div>

        {mode === "add" && (
          <>
            <TextField label="Official name" value={name} onChange={setName} required hint="The full name, no short forms — this is what the list and the members' profiles will show." />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="City" value={city} onChange={setCity} placeholder="e.g. Ahmedabad" />
              <TextField label="Country" value={country} onChange={setCountry} placeholder="e.g. India" />
            </div>
            <TextField label="Website" value={website} onChange={setWebsite} placeholder="https://" />
            <NamesEditor kept={kept} extra={extra} setExtra={setExtra} />
          </>
        )}
        {mode === "link" && (
          <>
            <label className="mb-4 block">
              <span className="mb-1.5 block text-[13px] font-semibold" style={{ color: "var(--text)" }}>Which institution is it?</span>
              <select className="sa-input cursor-pointer" value={intoId} onChange={(e) => setIntoId(e.target.value)}>
                <option value="">Choose…</option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                    {o.country ? ` · ${o.country}` : ""}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-[12px]" style={{ color: "var(--text-muted)" }}>
                The members&apos; profiles will show the listed name, and the spellings become its other names.
              </span>
            </label>
            <NamesEditor kept={uniq(chosen.map((g) => g.name))} extra={extra} setExtra={setExtra} />
          </>
        )}
        {mode === "reject" && (
          <label className="mb-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold" style={{ color: "var(--text)" }}>
              Reason (the members see this) <span style={{ color: "var(--danger-ink)" }}>*</span>
            </span>
            <textarea className="sa-input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. We couldn't find this institution. Please pick one from the list." />
          </label>
        )}
        {chosen.length === 0 && (
          <p className="text-[12.5px]" style={{ color: "var(--danger-ink)" }}>
            Tick at least one spelling above.
          </p>
        )}
        {error && (
          <p role="alert" className="text-[12.5px]" style={{ color: "var(--danger-ink)" }}>
            {error}
          </p>
        )}
      </Step>
    </Drawer>
  );
}
