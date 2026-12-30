"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SmartCfpHeader } from "./smart-cfp-header";
import { CountryName, PlaceName } from "@/features/smart-cfp/components/place-name";
import { SAMPLE_CALLS, SDG_NAMES, callPhoto, daysLeft, downloadIcs, loadCall, monthLabel, monthKey, placeOf, recentlyUpdated, shortDate, type KeyDate, type SmartCall, type TemplateId } from "../sample-data";
import { publicViewsLabel } from "../visit-stats";
import { OrganizerBadge } from "./claim-badge";
import { TEMPLATES } from "../templates";
import { SmartCfpFooter } from "./smart-cfp-footer";
import { SplitFlap } from "./split-flap";
import "./smart-cfp.css";
import "./call-page.css";

/* The call page, one page in six looks (Boarding Pass, City Spotlight, Classic Academic, Tech Grid, Life Sciences, Editorial).
   Port of the design file's call page: the look only changes colours and a few shapes (CSS variables in call-page.css).
   DESIGN PREVIEW: reads sample data (see ../sample-data.ts). Calendar files and the reminder form work; the buttons that
   need the backend (attend, register, submit, report) do nothing yet. */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fd = (iso: string) => shortDate(iso);
const rel = (n: number) => (n < 0 ? "Passed" : n === 0 ? "Today" : `In ${n} day${n > 1 ? "s" : ""}`);
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
};

const FALLBACK_SPEAKERS = [
  { name: "Prof. Anil Kumar", affiliation: "Columbia University", role: "Trustworthy AI at scale" },
  { name: "Dr. Sarah Lin", affiliation: "University of Toronto", role: "Learning from little data" },
  { name: "Dr. Kenji Watanabe", affiliation: "University of Tokyo", role: "Vision models in the wild" },
  { name: "Priya Nair", affiliation: "Google Research New York", role: "Language tech for 22 languages" },
];
const FALLBACK_COMMITTEE: { name: string; affiliation: string; role?: string }[] = [
  { name: "Prof. R. Srinivasan", affiliation: "General Chair, Columbia" },
  { name: "Dr. Meera Raghavan", affiliation: "Programme Chair, Columbia" },
  { name: "Prof. Laura Becker", affiliation: "Programme Co-chair, TU Munich" },
  { name: "Dr. Omar Haddad", affiliation: "Publications Chair, KAUST" },
  { name: "Dr. Ananya Das", affiliation: "Tutorials Chair, IIT Delhi" },
  { name: "Dr. Wei Zhang", affiliation: "Publicity Chair, NUS" },
];
const FALLBACK_TRACKS = [
  ["Machine Learning", "Deep learning", "Reinforcement learning", "Federated learning"],
  ["Language & Vision", "NLP", "Large language models", "Computer vision"],
  ["Data Engineering", "Big data platforms", "Data governance", "MLOps"],
  ["AI for Society", "Healthcare AI", "Responsible AI", "AgriTech"],
];

const initials = (name: string) => name.split(" ").slice(-2).map((x) => x[0]).join("");
const money = (v: string) => v.replace(/\s+/g, "");

/** Hours and minutes left in today's deadline / event day, set after the page has run in the browser. */
function useClock(iso: string) {
  const [hm, setHm] = useState<[number, number]>([21, 1]);
  useEffect(() => {
    const [y, m, d] = iso.split("-").map(Number);
    const tick = () => {
      const ms = Math.max(0, new Date(y, m - 1, d, 23, 59).getTime() - Date.now());
      setHm([Math.floor(ms / 3_600_000) % 24, Math.floor(ms / 60_000) % 60]);
    };
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 20_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [iso]);
  return hm;
}

const two = (n: number) => String(n).padStart(2, "0");

function CallPage({ call, look }: { call: SmartCall; look: TemplateId }) {
  const [tab, setTab] = useState("");
  const [cur, setCur] = useState<"inr" | "usd">("inr");
  const [msg, setMsg] = useState("");
  const [hrs, mins] = useClock(call.deadline);
  const [sHrs, sMins] = useClock(call.start);

  const dl = call.deadline, ev = call.start, ev2 = call.end || call.start;
  const left = daysLeft(dl);
  const place = placeOf(call);
  const online = call.mode === "Online";
  const topics = call.topics.length ? call.topics : ["Machine learning"];
  const idx = call.indexing.length ? call.indexing : ["Scopus"];
  const mon = `${MON[+ev.split("-")[1] - 1]} ${ev.split("-")[0]}`;
  const tech = look === "tech";
  const photo = callPhoto(call);
  const slug = call.acronym.toLowerCase().replace(/\s+/g, "-");

  const kindOf = (d: KeyDate) => d.event ? "CONFERENCE" : d.kind === "notification" ? "RESULT" : d.kind === "registration" || d.kind === "earlybird" ? "REGISTRATION" : "SUBMISSION";
  const rows = ([
    ...call.dates.filter((d) => !d.event).map((d): [string, string, string] => [d.date, d.label, kindOf(d)]),
    [ev, ev2 !== ev ? "Conference starts" : "Conference day", "CONFERENCE"] as [string, string, string],
    ...(ev2 !== ev ? [[ev2, "Conference ends", "CONFERENCE"] as [string, string, string]] : []),
  ] as [string, string, string][]).sort((a, b) => a[0].localeCompare(b[0]));
  const notice = call.dates.find((d) => d.kind === "notification");
  const early = call.dates.find((d) => d.kind === "earlybird");
  const closes = call.dates.find((d) => d.kind === "registration");
  const cam = call.dates.find((d) => /camera/i.test(d.label))?.date ?? addDays(dl, 41);

  const nowItems = ([
    ...call.dates.filter((d) => !d.kind || d.kind === "submission" || d.kind === "notification").slice(0, 4).map((d): [string, string] => [d.date, d.label]),
    [ev, "Conference days"] as [string, string],
  ] as [string, string][]).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 5);
  const nx = nowItems.findIndex((x) => daysLeft(x[0]) >= 0);

  const tabs: [string, string][] = [["about", "About"], ["dates", "Key dates"], ["cfp", "Call for papers"], ["prog", "Programme"], ["spk", "Speakers"], ["sub", "Submission"], ["idx", "Publication"], ["fees", "Fees"], ["venue", "Venue"]];
  const go = (id: string) => {
    setTab(id);
    document.querySelector(`[data-s="${id}"]`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  const facts: [string, string][] = [["deadline", fd(dl)], ["venue", place], ["dates", fd(ev) + (ev2 !== ev ? ` – ${fd(ev2)}` : "")], ["mode", call.mode], ["indexed", idx.join(", ")]];
  const tracks = (call.tracks.length ? call.tracks.slice(0, 4).map((t) => [t.name, ...t.topics.slice(0, 3)]) : FALLBACK_TRACKS);
  const speakers = call.speakers.length ? call.speakers.slice(0, 4) : FALLBACK_SPEAKERS;
  const committee = call.committee.length ? call.committee.slice(0, 6) : FALLBACK_COMMITTEE;
  const agenda = call.programme.slice(0, 4);
  const sdgs = (call.sdgs.length ? call.sdgs : [4, 9]).slice(0, 3);
  const days = Math.round((Date.parse(ev2) - Date.parse(ev)) / 86_400_000) + 1;
  const topicCount = call.tracks.reduce((n, t) => n + t.topics.length, 0) || 12;
  const similar = SAMPLE_CALLS.filter((c) => c.slug !== call.slug && daysLeft(c.deadline) >= 0).slice(0, 3);
  const ls = (q: Record<string, string>) => `/smart-cfp?${new URLSearchParams(q).toString()}`;
  const early16 = early?.date ?? addDays(dl, 16);

  const remind: [string, string, boolean][] = [
    ["Full paper submission", fd(dl), true],
    ["Acceptance notification", fd(notice?.date ?? addDays(dl, 26)), false],
    ["Camera-ready & registration", fd(cam), false],
    ["Early-bird registration ends", fd(early16), false],
    ["Registration closes", fd(closes?.date ?? addDays(dl, 49)), false],
    ["Conference days", fd(ev), false],
  ];
  const submitRemind = (e: FormEvent) => { e.preventDefault(); setMsg("We will remind you 3 days before each ticked date (preview)."); };
  const inert = (e: { preventDefault: () => void }) => e.preventDefault();
  const addDate = (date: string, label: string) => downloadIcs(`${call.acronym}: ${label}`, date, date, `${call.title}\n${call.website}`, `${call.slug}-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
  const addConference = () => downloadIcs(call.acronym, ev, ev2, `${call.title}\n${place}\n${call.website}`, call.slug);

  return (
    <div className="cp3" data-look={look} style={photo ? ({ "--photo": `url(${photo.src})` } as React.CSSProperties) : undefined}>
      <div className="hero">
        <div className="w">
          <div className="crumb">
            <span><Link href="/smart-cfp">Smart CFP</Link> / <Link href={ls({ subject: call.subject })}>{call.subject}</Link> / <Link href={ls({ topic: topics[0] })}>{topics[0]}</Link> / <b>{call.acronym}</b></span>
            {photo && <span style={{ opacity: 0.7 }}>Photo: {photo.landmark}</span>}
          </div>
          <div className="hg">
            <div>
              {tech && <div className="st">&gt; call_for_papers --status <b>open</b></div>}
              <h1>{call.title}</h1>
              <div style={{ opacity: 0.8, fontWeight: 600 }}>{call.acronym} · {call.edition} · {call.organizer}</div>
              <div className="bds">
                <span>{online ? "Online" : <><PlaceName parts={[call.city]} country={call.country} /></>}</span>
                <span className="ok">● Accepting papers</span>
                <OrganizerBadge call={call} chip="" />
                {publicViewsLabel(call) && <span title="How many times this call has been opened">👁 {publicViewsLabel(call)}</span>}
                <span title="When the organizer last changed this call">{recentlyUpdated(call) ? "● Recently updated · " : "Updated "}{fd(call.updated)}</span>
                <span>{call.type}</span>
                <span>{call.mode}</span>
              </div>
              <div className="cs">CONFERENCE STARTS IN <b>{Math.max(daysLeft(ev), 0)}d {sHrs}h {two(sMins)}m</b></div>
              <div className="ba">
                <a className="bt p" href="#" onClick={inert}>Attend as presenter</a>
                <a className="bt" href="#" onClick={inert}>Attend as listener</a>
                <a className="bt" href={call.website} target="_blank" rel="noopener noreferrer">Website ↗</a>
                <a className="bt sq" href="#" onClick={inert} aria-label="Bookmark">🔖</a>
                <a className="bt sq" href="#" onClick={(e) => { inert(e); addConference(); }} aria-label="Add to calendar">📅</a>
                <a className="bt sq" href="#" onClick={(e) => { inert(e); void navigator.clipboard?.writeText(window.location.href); }} aria-label="Share">↗</a>
              </div>
            </div>
            <div className="side">
              <div className="lb">{tech ? `${slug}.json` : "AT A GLANCE"}</div>
              <div className="json" style={{ margin: "0.625rem 0" }}>
                {facts.map(([k, v]) => tech
                  ? <div key={k}><u>&quot;{k}&quot;</u>: <i>&quot;{v}&quot;</i>,</div>
                  : <div key={k}><b>{k[0].toUpperCase() + k.slice(1)}</b> · {v}</div>)}
              </div>
              <div className="lb" style={{ color: "#F59E0B" }}>FULL PAPER CLOSES IN {Math.max(left, 0)} DAYS</div>
            </div>
          </div>
          <div className="now">
            <h2>Where this call is now <small>All deadlines 23:59 {call.timeZone}</small></h2>
            <div className="tlr">
              {nowItems.map((x, i) => {
                const n = daysLeft(x[0]);
                const c = n < 0 ? "done" : i === nx ? "nx" : "";
                return (
                  <div key={`${i}-${x[1]}${x[0]}`} className={c}>
                    <div className="dot">{n < 0 ? "✓" : ""}</div>
                    <span className="tg">{n < 0 ? "CLOSED" : i === nx ? `NEXT · ${n} DAYS` : ""}</span>
                    <b>{x[1]}</b>{fd(x[0])}{n === 0 ? " · TODAY" : ""}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="tabs"><div className="w">
        {tabs.map(([id, label], i) => <a key={id} href="#" className={tab === id ? "on" : undefined} onClick={(e) => { inert(e); go(id); }}><small>{two(i + 1)}</small>{label}</a>)}
      </div></div>

      <div className="w main">
        <div>
          <section className="sec" data-s="about"><span className="n">01</span><h2>About the conference</h2>
            <p className="lead2">{call.about[0]}</p>
            <div className="stat"><div><b>{days}</b><span>{days === 1 ? "Day" : "Days"}</span></div><div><b>{call.tracks.length || 4}</b><span>Session tracks</span></div><div><b>{topicCount}</b><span>Research topics</span></div><div><b>{idx.length}</b><span>{idx.length === 1 ? "Index" : "Indexes"}</span></div></div>
            <div className="lbl">FIELDS &amp; TOPICS</div>
            <div className="chp"><span className="f">{call.subject}</span>{topics.map((t) => <span key={t}>{t}</span>)}</div>
            <div className="ba" style={{ marginTop: "0.875rem" }}>
              <a className="bt p" href={call.website} target="_blank" rel="noopener noreferrer">Official website</a>
              <a className="bt" href="#" onClick={(e) => { inert(e); document.getElementById("cp3-remind")?.scrollIntoView({ behavior: "smooth", block: "center" }); }} style={{ color: "var(--ink)" }}>Subscribe to this event</a>
              <a className="bt" href="#" onClick={(e) => { inert(e); addConference(); }} style={{ color: "var(--ink)" }}>Add to calendar</a>
            </div>
          </section>

          <section className="sec" data-s="dates"><span className="n">02</span><h2>Key dates</h2>
            <div className="rows">{rows.map(([date, label, kind]) => {
              const n = daysLeft(date);
              return <div key={label + date} className={`r${n < 0 ? " ps" : ""}`}><span className="d">{fd(date)}</span><span><b>{label}</b><br /><span className="k">{kind}</span></span><span className="in">{rel(n)}</span><button className="ad" type="button" onClick={() => addDate(date, label)}>+ Add</button></div>;
            })}</div>
          </section>

          <section className="sec" data-s="cfp"><span className="n">03</span><h2>Call for papers &amp; session tracks</h2>
            <p>We invite original, unpublished research in the {tracks.length === 4 ? "four" : tracks.length} tracks below. Accepted papers are presented in parallel sessions.</p>
            <div className="tr4">{tracks.map((t, i) => <div key={t[0]} className="trk"><span className="bn">T{i + 1}</span><span className="lb">TRACK {i + 1}</span><h3>{t[0]}</h3><div className="chp">{t.slice(1).map((x) => <span key={x}>{x}</span>)}</div></div>)}</div>
          </section>

          <section className="sec" data-s="prog"><span className="n">04</span><h2>Programme at a glance</h2>
            <div className="pg2">
              <div className="agenda">{agenda.map((a) => <div key={a.time + a.title}><time>{a.time}</time><span>{a.title}</span></div>)}<a href="#" onClick={inert} style={{ color: "var(--pri)", fontWeight: 700, fontSize: "0.875rem" }}>View full programme →</a></div>
              <div>
                <div className="glance"><div><b>{days}</b>{days === 1 ? "day" : "days"}</div><div><b>{call.tracks.length || 4}</b>tracks</div><div><b>{topicCount}</b>topics</div></div>
                <div className="sdg"><div className="lbl" style={{ marginTop: 0 }}>SUSTAINABLE DEVELOPMENT GOALS</div>{sdgs.map((g) => <span key={g}><i>{g}</i>{SDG_NAMES[g]}</span>)}</div>
              </div>
            </div>
          </section>

          <section className="sec" data-s="spk"><span className="n">05</span><h2>Speakers &amp; committee</h2>
            <div className="lbl">KEYNOTE SPEAKERS</div>
            <div className="ppl">{speakers.map((p) => <div key={p.name} className="pr"><div className="av">{initials(p.name)}</div><div><b>{p.name}</b><small>{p.affiliation}</small>{p.role && <q>{p.role}</q>}</div></div>)}</div>
            <div className="lbl" style={{ marginTop: "1.25rem" }}>ORGANIZING COMMITTEE</div>
            <div className="ppl">{committee.map((p) => <div key={p.name} className="pr"><div className="av">{initials(p.name)}</div><div><b>{p.name}</b><small>{p.role ? `${p.role}, ${p.affiliation}` : p.affiliation}</small></div></div>)}</div>
          </section>

          <section className="sec" data-s="sub"><span className="n">06</span><h2>How to submit</h2>
            <div className="sub4"><div><small>PAPER TYPES</small><b>{call.paperTypes}</b></div><div><small>PAGE LIMIT</small><b>{call.pageLimit}</b></div><div><small>TEMPLATE</small><b>{call.template}</b></div><div><small>REVIEW</small><b>{call.review}</b></div></div>
            <ul style={{ color: "var(--soft)", lineHeight: 1.9 }}>{call.rules.map((r) => <li key={r}>{r}</li>)}</ul>
            <div className="dl"><a href="#" onClick={inert}>⬇ Paper template<small>.docx</small></a><a href="#" onClick={inert}>⬇ LaTeX template<small>.zip</small></a><a href="#" onClick={inert}>⬇ Full CFP brochure<small>.pdf</small></a></div>
          </section>

          <section className="sec" data-s="idx"><span className="n">07</span><h2>Publication &amp; indexing</h2>
            <p>{call.publication}</p>
            <h3 style={{ fontSize: "1rem", margin: "1.25rem 0 0.5rem" }}>Published by</h3>
            <p style={{ margin: 0, fontWeight: 700 }}>{call.publisher.length ? call.publisher.join(" · ") : "Publisher to be announced"}</p>
            <h3 style={{ fontSize: "1rem", margin: "1.25rem 0 0.5rem" }}>Indexed in</h3>
            <div className="stamps">{idx.map((x) => <div key={x} className="stamp"><small>★ {ev.slice(0, 4)} ★</small><b>{x.toUpperCase()}</b></div>)}</div>
          </section>

          <section className="sec" data-s="fees"><span className="n">08</span><h2>Registration &amp; fees</h2>
            <div className="cur" role="group" aria-label="Currency"><button type="button" aria-pressed={cur === "inr"} onClick={() => setCur("inr")}>Indian (₹)</button><button type="button" aria-pressed={cur === "usd"} onClick={() => setCur("usd")}>Foreign ($)</button></div>
            <p style={{ margin: "0 0 0.75rem" }}><b style={{ color: "#10B981" }}>● Registration open</b> · Early-bird rate until {fd(early16)}</p>
            <div className="fee4">{call.fees.map((f, i) => {
              const now = money(cur === "inr" ? f.earlyInr ?? f.inr : f.earlyUsd ?? f.usd);
              const was = f.earlyInr ? money(cur === "inr" ? f.inr : f.usd) : "";
              return <div key={f.category} className="fee">{i === 1 && <span className="mc">MOST COMMON</span>}<small>{f.category}</small><b>{now}</b>{was && <s>{was}</s>}<div style={{ fontSize: "0.75rem", color: "var(--soft)" }}>{f.mode}</div></div>;
            })}</div>
            <p style={{ fontSize: "0.8125rem" }}>{call.feeNote}</p>
            <a className="bt p" href="#" onClick={inert}>Register to attend</a>
          </section>

          <section className="sec" data-s="venue"><span className="n">09</span><h2>Venue</h2>
            <div className="venue">
              <div className="im" style={{ ["--g" as string]: photo ? `url(${photo.src}) center/cover no-repeat` : "linear-gradient(160deg,#4C2DD6,#14103f)" }} />
              <div>
                <b style={{ fontSize: "1.125rem" }}>{online ? "Online event" : call.venue.name}</b>
                <p style={{ margin: "0.25rem 0 0.625rem" }}>{online ? "Link shared after registration." : `${call.venue.address}.`}{call.venue.note ? ` ${call.venue.note}` : ""}</p>
                {!online && <a className="bt" href={`https://www.google.com/maps/search/${encodeURIComponent(`${call.venue.name} ${place}`)}`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--ink)" }}>Open in Maps ↗</a>}
              </div>
            </div>
          </section>

          <div className="lbl">KEEP EXPLORING · Find what&apos;s next</div>
          <div className="keep">
            <Link href={ls({ topic: topics[0] })}>More on {topics[0]}</Link>
            <Link href={ls({ subject: call.subject })}>More on {call.subject}</Link>
            {call.city && <Link href={ls({ q: call.city })}>Conferences in {call.city}</Link>}
            {call.country && <Link href={ls({ country: call.country })}>Conferences in {call.country}</Link>}
            <Link href={ls({ month: monthKey(ev) })}>Happening in {monthLabel(monthKey(ev))}</Link>
            <Link href="/smart-cfp">All open calls</Link>
          </div>
          <h2 style={{ font: "700 1.625rem var(--hf)", margin: "0 0 0.75rem" }}>Similar events</h2>
          <div className="sim">{similar.map((s) => <div key={s.slug} className="c"><b>{s.acronym}</b><br /><small>{daysLeft(s.deadline)} days left</small><p><Link href={`/smart-cfp/${s.slug}`} style={{ color: "var(--pri)", fontWeight: 700 }}>View details →</Link></p></div>)}</div>
        </div>

        <aside className="rail">
          <div className="rc dk">
            <div style={{ font: "700 0.625rem ui-monospace,monospace", letterSpacing: ".14em", opacity: 0.8 }}>FULL PAPER DEADLINE</div>
            <div className="cds"><div><b>{Math.max(left, 0)}</b>DAYS</div><div><b>{two(hrs)}</b>HRS</div><div><b>{two(mins)}</b>MIN</div></div>
            <div style={{ fontSize: "0.8125rem", opacity: 0.85, marginBottom: "0.625rem" }}>{fd(dl)} · 23:59 {call.timeZone.split(" ")[0]}</div>
            <div style={{ fontSize: "0.75rem", opacity: 0.75, marginBottom: "0.625rem" }}>Last updated {fd(call.updated)}{recentlyUpdated(call) ? " · recent" : ""}</div>
            <a className="bt p" href="#" onClick={inert} style={{ width: "100%", justifyContent: "center" }}>Submit via Smartconferu</a>
          </div>
          <form className="rc remind" id="cp3-remind" onSubmit={submitRemind}>
            <b>Remind me about</b>
            {remind.map(([label, date, on]) => <label key={label} className="ck"><input type="checkbox" defaultChecked={on} /><span>{label} <small>{date}</small></span></label>)}
            <div style={{ margin: "0.5rem 0" }}><input type="email" placeholder="Your email" aria-label="Your email" /></div>
            <label className="ck"><input type="checkbox" /><span>Monthly digest of new calls in {call.subject}</span></label>
            <label className="ck"><input type="checkbox" /><span>Conference news and offers</span></label>
            <button className="bt p btn" style={{ marginTop: "0.5rem", justifyContent: "center" }}>Remind me 3 days before</button>
            <small style={{ color: "#10B981", display: "block", marginTop: "0.375rem" }}>{msg}</small>
          </form>
          <div className="rc"><div className="lbl" style={{ marginTop: 0 }}>QUICK INFO</div>
            <dl className="qi"><dt>Event type</dt><dd>{call.type}</dd><dt>Format</dt><dd>{call.mode}</dd><dt>Country</dt><dd>{call.country ? <CountryName country={call.country} /> : "Online"}</dd><dt>Month</dt><dd>{mon}</dd><dt>Series</dt><dd>{call.edition}</dd><dt>Language</dt><dd>{call.language}</dd><dt>Listed</dt><dd>{fd(call.listed)}</dd></dl>
          </div>
          <div className="rc"><div className="lbl" style={{ marginTop: 0 }}>ORGANIZER</div><b>{call.organizer}</b>{call.verified && <> <span style={{ color: "#10B981", fontSize: "0.75rem" }}>✓ Verified</span></>}<div className="lbl">CONTACT</div><b>{call.contact.name}</b><br /><a href={`mailto:${call.contact.email}`} style={{ color: "var(--pri)" }}>{call.contact.email}</a></div>
          <div style={{ fontSize: "0.75rem", color: "var(--soft)" }}>Last updated {fd(call.updated)} · <a href="#" onClick={inert} style={{ color: "var(--pri)" }}>Suggest an edit</a> · <a href="#" onClick={inert} style={{ color: "var(--pri)" }}>Report an issue</a></div>
        </aside>
      </div>
    </div>
  );
}

/** Design preview: the six looks, as the design file's look switcher. */
function LookBar({ value, onChange }: { value: TemplateId; onChange: (t: TemplateId) => void }) {
  return (
    <div role="group" aria-label="Design preview: page look" className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-[#0b1020]/95 p-1.5 pl-4 text-white shadow-[0_1.25rem_2.5rem_-0.75rem_rgba(0,0,0,.6)] backdrop-blur">
      <span className="mr-1 hidden text-[0.625rem] font-bold tracking-[0.16em] text-violet-200 sm:inline">PREVIEW LOOK</span>
      {TEMPLATES.map((t) => (
        <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={`h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-[0.8125rem] font-semibold transition-colors ${value === t.id ? "bg-white text-[#2e1065]" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>{t.name}</button>
      ))}
    </div>
  );
}

export function CallPageRoute({ slug, fontClass }: { slug: string; fontClass: string }) {
  const [call, setCall] = useState<SmartCall | null | undefined>(undefined);
  const [look, setLook] = useState<TemplateId | null>(null);
  useEffect(() => {
    void loadCall(slug).then((c) => {
      const q = new URLSearchParams(window.location.search).get("look");
      if (TEMPLATES.some((t) => t.id === q)) setLook(q as TemplateId);
      setCall(c);
    });
  }, [slug]);

  if (call === undefined) return <div className={`${fontClass} min-h-screen bg-[#f5f7fd]`}><SmartCfpHeader /></div>;
  if (call === null) {
    return (
      <div className={`${fontClass} min-h-screen bg-canvas text-ink`}>
        <SmartCfpHeader />
        <main className="sc-night flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center text-white">
          <SplitFlap text="CANCELLED" length={9} size="lg" tone="red" />
          <h1 className="m-0 text-3xl font-semibold" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>This call isn&apos;t on the board</h1>
          <p className="m-0 text-slate-300">It may have closed or been removed by its organizer.</p>
          <Link href="/smart-cfp" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-hover">Back to the board</Link>
        </main>
      </div>
    );
  }
  const shown = look ?? call.look;
  const choose = (t: TemplateId) => {
    setLook(t);
    const u = new URL(window.location.href);
    if (t === call.look) u.searchParams.delete("look"); else u.searchParams.set("look", t);
    window.history.replaceState(window.history.state, "", u.toString());
  };
  return (
    <div className={`${fontClass} min-h-screen`}>
      <SmartCfpHeader />
      <CallPage call={call} look={shown} />
      <SmartCfpFooter />
      <LookBar value={shown} onChange={choose} />
    </div>
  );
}
