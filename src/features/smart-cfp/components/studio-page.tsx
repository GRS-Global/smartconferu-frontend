"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SmartCfpHeader } from "./smart-cfp-header";
import { CountrySelect } from "@/components/ui/country-select";
import { SAMPLE_CALLS, photoOptions, shortDate, type Attendance, type PlacePhoto, type SmartCall, type TemplateId } from "../sample-data";
import { TEMPLATES, suggestTemplate, templateInfo } from "../templates";
import { LookPreview } from "./look-picker";
import { SmartCfpFooter } from "./smart-cfp-footer";
import { FollowText } from "./follow-text";
import "./studio.css";
import "./polish.css";

/* The creation studio ("Post a CFP"), as in the design file: paste the conference link, the AI reads the pages, the organizer
   reviews every field on one desk (AI / Check / Missing marks, a ticket and a completeness ring beside it), then a final check.
   DESIGN PREVIEW: no AI call yet. The reading is a timed animation and the form holds sample answers. Save and Submit do nothing yet. */

type Phase = "link" | "manual" | "pdf" | "looks" | "published" | "mycfp" | "scan" | "review" | "submit" | "status";
type Mark = "ai" | "check" | "missing" | "ok";
interface Fv { v: string; m: Mark; mk: string; label: string }

/** Preview rule: a call that was sent for review is approved by itself after this long (the live app will have a real review). */
const APPROVE_MS = 2 * 60 * 1000;
const PROMOTED_FEE = "$49";
/** The time of day in ms (outside the component so it is only read when a button is pressed). */
const clock = () => Date.now();

const STEPS = ["Paste link", "AI extracts", "Review & pick a look", "Submit"];
const PG: [string, string, [string, string][]][] = [
  ["Home page", "🏠", [["Title", "ICAIDS 2027"], ["Format", "Hybrid"]]],
  ["Call for papers", "📣", [["Topics", "AI, Data, Health +9"], ["Tracks", "4 tracks"]]],
  ["Important dates", "📅", [["Event dates", "15–17 Jun 2027"], ["Abstract due", "15 Dec 2026"], ["Full paper due", "15 Jan 2027"]]],
  ["Registration & fees", "💳", [["Fees from", "$199"], ["Publisher", "IEEE"], ["Indexed in", "Scopus"]]],
  ["Committee", "👥", [["Committee", "42 members"], ["Contact", "chairs@icaids2027.org"]]],
  ["Venue", "📍", [["Venue", "New York, United States"]]],
];
const MARK_TEXT: Record<Exclude<Mark, "ok">, string> = { ai: "✦ AI", check: "Check", missing: "Missing" };
const SUBJECTS = ["Computer Science & IT", "Engineering & Technology", "Medical & Health Sciences", "Business & Economics", "Social Sciences & Humanities"];
const LOOK_G: Record<TemplateId, string> = {
  boarding: "linear-gradient(160deg,#4C2DD6,#1B1458)", spotlight: "linear-gradient(160deg,#E0B26B,#5B2A86)", classic: "linear-gradient(160deg,#FBF6EA,#E9D9C0)",
  tech: "linear-gradient(160deg,#0B1020,#1E2A55)", life: "linear-gradient(160deg,#CFF3EC,#7DD3C0)", editorial: "linear-gradient(160deg,#fff,#FFE4CC)",
};
const LDESC: Record<TemplateId, string> = {
  boarding: "A ticket-style page: your dates read like a boarding pass.", spotlight: "The venue photo leads: a destination-first page.", classic: "Ivory paper, serif type and a society seal.",
  tech: "Dark, code-style page with a JSON facts card.", life: "Soft teal, rounded shapes and a round venue photo.", editorial: "Magazine layout: huge headline, bold black bars.",
};
/** The small page drawings of the look cards (same markup as the design file). g = the venue photo as a CSS background. */
const MINI: Record<TemplateId, (g: string) => string> = {
  boarding: (g) => `<div class="th" style="--g:${g}"><i style="inset:0;background:linear-gradient(#1B145899,#1B1458cc);border-radius:0"></i><i style="left:14%;top:22%;width:72%;height:56%;background:#fff;border-radius:10px"></i><i style="left:56%;top:22%;width:2px;height:56%;background:repeating-linear-gradient(#cfc8f5 0 4px,transparent 4px 8px);border-radius:0"></i><i style="left:20%;top:32%;width:30%;height:6px;background:#5B3FE8"></i><i style="left:20%;top:46%;width:24%;height:5px;background:#cfd6ea"></i><i style="left:20%;top:58%;width:28%;height:5px;background:#cfd6ea"></i><i style="left:63%;top:34%;width:16%;height:24px;background:#EFEBFF"></i></div>`,
  spotlight: (g) => `<div class="th" style="--g:linear-gradient(transparent 30%,#0b102ccc),${g}"><i style="left:8%;bottom:30%;width:60%;height:9px;background:#fff"></i><i style="left:8%;bottom:20%;width:40%;height:6px;background:#ffffffaa"></i><i style="left:8%;bottom:9%;width:26%;height:16px;background:#fff;border-radius:99px"></i></div>`,
  classic: (g) => `<div class="th" style="--g:#FBF6EA"><i style="inset:0;background:${g};opacity:.38;border-radius:0"></i><i style="inset:0;background:linear-gradient(#FBF6EAcc,#FBF6EA);border-radius:0"></i><i style="left:36%;top:12%;width:28%;height:46%;background:${g};border-radius:50% 50% 8px 8px;box-shadow:0 0 0 4px #FBF6EA,0 0 0 6px #8B1E3F"></i><i style="left:20%;top:70%;width:60%;height:6px;background:#2A0F18"></i><i style="left:30%;top:84%;width:40%;height:4px;background:#C9B793"></i></div>`,
  tech: (g) => `<div class="th" style="--g:#070B16"><i style="inset:0;background:${g};opacity:.55;border-radius:0"></i><i style="inset:0;background:repeating-linear-gradient(0deg,#16224a99 0 1px,transparent 1px 22px),repeating-linear-gradient(90deg,#16224a99 0 1px,transparent 1px 22px),linear-gradient(#070B16aa,#070B16ee);border-radius:0"></i><i style="left:8%;top:14%;width:34%;height:5px;background:#34d399"></i><i style="left:8%;top:30%;width:70%;height:8px;background:#E8EEFF"></i><i style="left:8%;top:46%;width:56%;height:8px;background:#E8EEFF"></i><i style="left:8%;top:68%;width:26%;height:18px;background:#8B6BFF;border-radius:6px"></i><i style="left:68%;top:62%;width:24%;height:28px;border:1px solid #2A3A7A;background:#0E1530cc"></i></div>`,
  life: (g) => `<div class="th" style="--g:#CFF3EC"><i style="inset:0;background:${g};opacity:.45;border-radius:0"></i><i style="inset:0;background:linear-gradient(100deg,#EAF8F5f2 35%,#CFF3EC66);border-radius:0"></i><i style="left:56%;top:12%;width:34%;height:66%;background:${g};border-radius:50%;box-shadow:0 0 0 4px #fff"></i><i style="left:8%;top:26%;width:40%;height:8px;background:#0F766E;border-radius:8px"></i><i style="left:8%;top:42%;width:30%;height:6px;background:#9BD3C8;border-radius:8px"></i><i style="left:8%;top:62%;width:28%;height:18px;background:#0F766E;border-radius:99px"></i></div>`,
  editorial: (g) => `<div class="th" style="--g:#fff"><i style="inset:0;background:${g};opacity:.14;border-radius:0"></i><i style="left:6%;top:12%;width:66%;height:14px;background:#111;border-radius:0"></i><i style="left:6%;top:34%;width:52%;height:14px;background:#111;border-radius:0"></i><i style="left:6%;top:56%;width:34%;height:14px;background:#111;border-radius:0"></i><i style="right:6%;top:12%;width:22%;height:62%;background:${g};border-radius:0;box-shadow:0 0 0 3px #111"></i><i style="left:6%;bottom:8%;width:88%;height:3px;background:#111;border-radius:0"></i></div>`,
};
const LOOK_BAR: Record<TemplateId, string> = { boarding: "#5B3FE8", spotlight: "#7C3AED", classic: "#8B1E3F", tech: "#5B3FE8", life: "#0F766E", editorial: "#C2410C" };
const photoBg = (p: PlacePhoto | null) => (p ? `url(${p.src}) center/cover no-repeat` : "#EAEEF8");

interface Combo { n: string; d: string; bg: string; surf: string; pri: string; acc: string; ink: string; tags: number[] }
const COMBOS: Combo[] = [
  { n: "Signal Violet", d: "Cool violet with cyan: modern, technical", bg: "#F6F4FF", surf: "#FFFFFF", pri: "#5B3FE8", acc: "#CFF4FB", ink: "#17133A", tags: [0, 1] },
  { n: "Ocean Teal", d: "Calm teal and sky: clean, scientific", bg: "#F1FAF8", surf: "#FFFFFF", pri: "#0F766E", acc: "#D7F0FF", ink: "#0B2B2A", tags: [2] },
  { n: "Ember Editorial", d: "Warm orange and rose: expressive", bg: "#FFF6EE", surf: "#FFFFFF", pri: "#B93A0B", acc: "#FFE0EC", ink: "#3B1408", tags: [4] },
  { n: "Royal Academic", d: "Burgundy and gold: formal, journal-like", bg: "#FBF7EE", surf: "#FFFFFF", pri: "#8B1E3F", acc: "#F6E7B8", ink: "#2A0F18", tags: [3] },
  { n: "Graphite Mint", d: "Neutral slate with a mint accent: understated", bg: "#F2F5F8", surf: "#FFFFFF", pri: "#334155", acc: "#C9F4E2", ink: "#0F172A", tags: [] },
];
const lum = (h: string) => { const n = parseInt(h.slice(1), 16); const [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const INDEXES = ["Scopus", "Web of Science", "IEEE Xplore", "DBLP", "Google Scholar", "UGC-CARE"];
const PUBLISHERS = ["Springer", "IEEE", "ACM", "Elsevier", "Taylor & Francis", "Wiley"];

const INIT: Record<string, [string, string, Mark]> = {
  title: ["Conference title", "International Conference on Artificial Intelligence and Data Science", "ai"],
  acr: ["Acronym", "ICAIDS 2027", "ai"], edition: ["Edition", "5th", "ai"], etype: ["Event type", "Conference", "ai"],
  subj: ["Subject area", "Computer Science & IT", "ai"], org: ["Organizer", "Columbia University", "ai"],
  about: ["About / description", "ICAIDS 2027 brings together researchers, practitioners and industry leaders to present original work in artificial intelligence, machine learning and data science, with keynotes, peer-reviewed sessions and tutorials.", "ai"],
  absdl: ["Abstract deadline", "2026-12-15", "ai"], dl: ["Full paper deadline", "2027-01-15", "ai"], notice: ["Acceptance notification", "2027-02-10", "ai"],
  cam: ["Camera-ready", "2027-02-25", "check"], start: ["Conference starts", "2027-03-18", "ai"], end: ["Conference ends", "2027-03-20", "ai"],
  tz: ["Deadline time zone", "IST (UTC+05:30)", "ai"],
  venue: ["Venue", "Low Memorial Library, Columbia University", "check"], city: ["City", "New York", "ai"], country: ["Country", "United States", "ai"],
  ptypes: ["Paper types", "Full, Short, Poster", "ai"], plimit: ["Page limit", "8 pages", "ai"], review: ["Review process", "Double-blind", "ai"],
  email: ["Contact email", "icaids2027@columbia.edu", "ai"], phone: ["Phone", "", "missing"], person: ["Contact person", "", "missing"],
};
const initFields = (): Record<string, Fv> =>
  Object.fromEntries(Object.entries(INIT).map(([k, [label, v, m]]) => [k, { v, m, mk: m === "ok" ? "" : MARK_TEXT[m], label }]));

const CARD_FIELDS: Record<string, string[]> = {
  basic: ["title", "acr", "edition", "etype", "subj", "org", "about"],
  dates: ["absdl", "dl", "notice", "cam", "start", "end", "tz"],
  loc: ["venue", "city", "country"],
  sub: ["ptypes", "plimit", "review"],
  contact: ["email", "phone", "person"],
};

const dateLabel = (iso: string) => (iso ? shortDate(iso) : "");

function Stepper({ step }: { step: number }) {
  return (
    <ol className="stepper">
      {STEPS.map((s, i) => (
        <li key={s} className={i < step ? "done" : i === step ? "cur" : ""} aria-current={i === step ? "step" : undefined}><span className="orb">{i < step ? "✓" : i + 1}</span>{s}</li>
      ))}
    </ol>
  );
}

function Flap({ text }: { text: string }) {
  return <span className="flap">{text.toUpperCase().slice(0, 14).padEnd(14).split("").map((c, i) => <span key={i}>{c === " " ? "\u00a0" : c}</span>)}</span>;
}

/** Tilts a card toward the pointer (the design file's .tk3). */
function useTilt() {
  return {
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== "mouse") return;
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
      e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 9}deg`);
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg"); },
  };
}

export function StudioPage({ fontClass }: { fontClass: string }) {
  const [phase, setPhase] = useState<Phase>("link");
  const [url, setUrl] = useState("https://icaids2027.org/call-for-papers");
  const [urlBad, setUrlBad] = useState(false);
  const [fields, setFields] = useState(initFields);
  const [mode, setMode] = useState("Hybrid");
  const [topics, setTopics] = useState(["Machine learning", "Deep learning", "NLP", "Large language models", "Computer vision", "Big data", "MLOps", "Responsible AI", "Healthcare AI"]);
  const [topicDraft, setTopicDraft] = useState("");
  const [tracksNote, setTracksNote] = useState(false);
  const [external, setExternal] = useState(false);
  const [idx, setIdx] = useState<string[]>(["Scopus", "IEEE Xplore", "DBLP"]);
  const [pub, setPub] = useState<string[]>(["IEEE"]);
  const [fees, setFees] = useState<[string, string, string, boolean][]>([["Student author", "6,000", "150", false], ["Academic / Researcher", "9,000", "250", true], ["Industry professional", "12,000", "350", true]]);
  const [only, setOnly] = useState<"" | "check" | "missing">("");
  const [lookPick, setLookPick] = useState<TemplateId | null>(null);
  const [photoPick, setPhotoPick] = useState<PlacePhoto | null | undefined>(undefined);
  const [preview, setPreview] = useState<TemplateId | null>(null);
  const [accent, setAccent] = useState<string | null>(null);
  const [background, setBackground] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [sent, setSent] = useState(false);
  const [listing, setListing] = useState<"free" | "promoted">("free");
  const [status, setStatus] = useState<"none" | "choose" | "pending" | "live">("none");
  const [submittedAt, setSubmittedAt] = useState(0);
  // A Standard call waiting for review turns approved by itself after APPROVE_MS (design preview). Nothing counts down on screen.
  useEffect(() => {
    if (status !== "pending") return undefined;
    const done = setTimeout(() => setStatus("live"), Math.max(0, submittedAt + APPROVE_MS - Date.now()));
    return () => clearTimeout(done);
  }, [status, submittedAt]);
  /** The last step of Final check: the call is sent, and the next screen asks how to list it. */
  const submitCall = () => { setSent(true); setStatus("choose"); go("status"); };
  /** The choice on the status screen: Standard waits for approval, Promoted is paid and goes live at once. */
  const chooseListing = () => { setSubmittedAt(clock()); setStatus(listing === "promoted" ? "live" : "pending"); };
  const [man, setMan] = useState({ title: "", acr: "", dl: "", email: "", org: "" });
  const [manErr, setManErr] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [pdfErr, setPdfErr] = useState("");
  const [over, setOver] = useState(false);
  const [lc, setLc] = useState(0);
  const upRef = useRef<HTMLInputElement>(null);
  const uploaded = useRef<string | null>(null);
  useEffect(() => () => { if (uploaded.current) URL.revokeObjectURL(uploaded.current); }, []);
  const [combo, setCombo] = useState<number | null>(null);
  const [applied, setApplied] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const tilt = useTilt();
  const closePreview = useCallback(() => setPreview(null), []);

  /* ---------- the AI reading (timed animation) ---------- */
  const [scan, setScan] = useState<{ status: "run" | "done" | "cancel"; at: number; chips: [string, string][] }>({ status: "run", at: 0, chips: [] });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ticker = useRef<ReturnType<typeof setInterval>>(undefined);
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const per = reduce ? 120 : 1300;
  const clearScan = useCallback(() => { clearInterval(ticker.current); timers.current.forEach(clearTimeout); timers.current = []; }, []);
  useEffect(() => clearScan, [clearScan]);

  const startScan = useCallback(() => {
    clearScan();
    setScan({ status: "run", at: 0, chips: [] });
    let i = 0;
    const tick = () => {
      if (i >= PG.length) {
        clearInterval(ticker.current);
        setScan((s) => ({ ...s, status: "done", at: PG.length }));
        timers.current.push(setTimeout(() => setPhase((p) => (p === "scan" ? "review" : p)), reduce ? 100 : 4000));
        return;
      }
      const at = i;
      setScan((s) => ({ ...s, at }));
      PG[at][2].forEach((chip, k) => timers.current.push(setTimeout(() => setScan((s) => (s.status === "run" ? { ...s, chips: [...s.chips, chip] } : s)), reduce ? 0 : 350 + k * 320)));
      i += 1;
    };
    tick();
    ticker.current = setInterval(tick, per);
  }, [clearScan, per, reduce]);
  const stopScan = () => { clearScan(); setScan((s) => ({ ...s, status: "cancel" })); };
  const skipScan = () => { clearScan(); setPhase("review"); };

  const fetchAI = (e?: React.FormEvent) => {
    e?.preventDefault();
    try { new URL(url); setUrlBad(false); } catch { setUrlBad(true); return; }
    setPhase("scan");
    startScan();
  };

  const takeFile = (f?: File) => {
    setPdfErr("");
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { setPdf(null); setPdfErr("Only PDF files are accepted."); return; }
    if (!f.size) { setPdf(null); setPdfErr("That file is empty."); return; }
    setPdf(f);
  };
  const manualNext = (e: React.FormEvent) => {
    e.preventDefault();
    const miss = Object.values(man).filter((v) => !v.trim()).length;
    if (miss) { setManErr(`Please fill in ${miss} required field${miss > 1 ? "s" : ""}.`); return; }
    setManErr("");
    setFields((f) => ({ ...f, title: { ...f.title, v: man.title, m: "ok", mk: "You" }, acr: { ...f.acr, v: man.acr, m: "ok", mk: "You" }, dl: { ...f.dl, v: man.dl, m: "ok", mk: "You" }, email: { ...f.email, v: man.email, m: "ok", mk: "You" }, org: { ...f.org, v: man.org, m: "ok", mk: "You" } }));
    go("review");
  };

  const go = (p: Phase) => { setPhase(p); window.scrollTo(0, 0); };

  /* ---------- fields ---------- */
  const edit = (k: string, v: string) => setFields((f) => {
    const cur = f[k];
    return { ...f, [k]: cur.m === "missing" && v.trim() ? { ...cur, v, m: "ok", mk: "You" } : { ...cur, v } };
  });
  const confirm = (k: string) => setFields((f) => ({ ...f, [k]: { ...f[k], m: "ok", mk: "Confirmed" } }));
  const all = Object.values(fields);
  const count = (m: Mark) => all.filter((f) => f.m === m).length;
  const filled = all.filter((f) => f.v.trim()).length;
  const pct = Math.round((filled / all.length) * 100);
  const todo = all.filter((f) => f.m === "check" || f.m === "missing").map((f) => [f.label, f.m === "check" ? "Review" : "Add"]);
  const shownField = (k: string) => !only || fields[k].m === only;
  const shownCard = (card: string) => !only || CARD_FIELDS[card].some((k) => fields[k].m === only);
  const toggleOnly = (o: "check" | "missing") => setOnly(only === o ? "" : o);

  const city = fields.city.v, country = fields.country.v, title = fields.title.v, acronym = fields.acr.v, subject = fields.subj.v;
  const options = mode === "Online" ? [] : photoOptions(city, country);
  const photo = photoPick === undefined ? (options[0] ?? null) : photoPick;
  const suggested = suggestTemplate(subject, mode, !!photo);
  const look = lookPick ?? suggested;
  const previewCall: SmartCall = ({
    ...SAMPLE_CALLS[0], title, acronym, subject, start: fields.start.v, end: fields.end.v, deadline: fields.dl.v,
    mode: (mode === "On-site" ? "In person" : mode) as Attendance,
    city: mode === "Online" ? "" : city, country: mode === "Online" ? "" : country,
    topics: topics.slice(0, 4), look, photo, accent, background,
  });

  const addTopic = () => { const t = topicDraft.trim(); if (t && !topics.includes(t)) setTopics([...topics, t]); setTopicDraft(""); };
  const host = (() => { try { return new URL(url).host; } catch { return "the website"; } })();

  /** One form field with its AI / Check / Missing mark. */
  const fld = (k: string, opts: { type?: string; select?: string[]; area?: boolean; note?: string; placeholder?: string; mkOverride?: string } = {}): ReactNode => {
    const f = fields[k];
    if (!shownField(k)) return null;
    const common = { value: f.v, onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement>) => edit(k, e.target.value), "aria-label": f.label };
    return (
      <label className="fld" data-m={f.m} key={k}>
        <span>{f.label}<span className="mk">{opts.mkOverride && f.m === "ai" ? opts.mkOverride : f.mk}</span></span>
        {opts.select ? <select {...common}>{opts.select.map((o) => <option key={o}>{o}</option>)}</select>
          : opts.area ? <textarea {...common} />
          : <input {...common} type={opts.type ?? "text"} placeholder={opts.placeholder} />}
        {opts.note && f.m === "check" && <span className="note">{opts.note} <button type="button" className="lnk" onClick={() => confirm(k)}>Confirm</button></span>}
      </label>
    );
  };

  const ticket = (
    <div className="tk" style={{ textAlign: "left", marginTop: "0.625rem" }}>
      <small className="eye" style={{ fontSize: "0.625rem" }}>{acronym} · {mode}</small>
      <h3 className="serif" style={{ margin: "0.25rem 0", fontSize: "0.9375rem" }}>{title}</h3>
      <small>{mode === "Online" ? "Online" : `${city}, ${country}`}<br />Full paper · {dateLabel(fields.dl.v)}</small>
    </div>
  );

  const stepIdx = phase === "link" ? 0 : phase === "scan" ? 1 : phase === "review" ? 2 : 3;

  return (
    <div className={`${fontClass} st3`}>
      <SmartCfpHeader />

      {/* ============ 1. paste link ============ */}
      {phase === "link" && (
        <section className="stage-d stage-hero">
          <div className="wrap sgrid">
            <div>
              <Stepper step={stepIdx} />
              <span className="eye">Creation studio</span>
              <h1 className="serif" style={{ fontSize: "clamp(2.2rem,4.4vw,3.8rem)" }}><FollowText text="Paste your conference link." /><br /><span className="grad">We&apos;ll draft the CFP for you.</span></h1>
              <p className="lead">Our AI reads the website and its CFP pages, then pre-fills every field. Fields marked <b style={{ color: "var(--warn)" }}>Check</b> were unclear: please confirm them before you submit.</p>
              <form className="urlbar" onSubmit={fetchAI} noValidate>
                <input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Conference website" />
                <button className="btn">✦ Fetch with AI</button>
              </form>
              <p style={{ fontSize: "0.875rem", color: "var(--soft)", marginTop: "0.875rem" }}>No website? <button type="button" className="lnk" onClick={() => go("pdf")}>Upload a CFP brochure (PDF)</button> or <button type="button" className="lnk" onClick={() => go("manual")}>fill the form manually</button>.</p>
              {urlBad && <p className="err" role="alert">Enter a full web address, for example https://your-conference.org</p>}
            </div>
            <div>
              <div className="printer tk3" {...tilt}><div className="disp"><Flap text="READY" /><i className="led" /></div><div className="slot" /></div>
              <div className="lktk"><span className="eye" style={{ fontSize: "0.625rem" }}>{acronym} · {mode}</span><b className="serif" style={{ display: "block", margin: "0.25rem 0", fontSize: "0.9375rem" }}>{title}</b>
                <dl><dt>WHERE</dt><dd>{city}, {country}</dd><dt>WHEN</dt><dd>{dateLabel(fields.start.v)} – {dateLabel(fields.end.v)}</dd><dt>NEXT DEADLINE</dt><dd>Full paper · {dateLabel(fields.dl.v)}</dd></dl></div>
            </div>
          </div>
          <div className="wrap ex3">
            {[["1", "Paste your link", "Your conference website or its Call for Papers page."], ["2", "AI drafts the listing", "Dates, topics, venue, fees and indexing, read from your pages."], ["3", "Review and submit", "Fix anything marked Check, add what's missing, then submit for review."]].map(([n, t, d]) => (
              <div key={n} className="card tk3" {...tilt}><span className="eye">{n}</span><h3 className="serif">{t}</h3><span style={{ color: "var(--soft)" }}>{d}</span></div>
            ))}
          </div>
        </section>
      )}

      {/* ============ manual ============ */}
      {phase === "manual" && (
        <section className="stage-d"><div className="wrap">
          <span className="eye">Manual creation</span>
          <h2 className="serif">Create your CFP</h2>
          <p className="lead">No AI marks. Required fields carry an asterisk and are checked when you continue.</p>
          <form className="card" style={{ maxWidth: "52.5rem", marginTop: "1.25rem" }} onSubmit={manualNext} noValidate>
            <label className="fld" data-m="missing"><span>Conference title *</span><input value={man.title} onChange={(e) => setMan({ ...man, title: e.target.value })} placeholder="Full name of the conference" /></label>
            <div className="g2">
              <label className="fld" data-m="missing"><span>Acronym *</span><input value={man.acr} onChange={(e) => setMan({ ...man, acr: e.target.value })} /></label>
              <label className="fld" data-m="missing"><span>Full paper deadline *</span><input type="date" value={man.dl} onChange={(e) => setMan({ ...man, dl: e.target.value })} /></label>
              <label className="fld" data-m="missing"><span>Contact email *</span><input type="email" value={man.email} onChange={(e) => setMan({ ...man, email: e.target.value })} /></label>
              <label className="fld" data-m="missing"><span>Organizer *</span><input value={man.org} onChange={(e) => setMan({ ...man, org: e.target.value })} /></label>
            </div>
            {manErr && <p className="err" role="alert">{manErr}</p>}
            <button className="btn">Continue to review</button> <button type="button" className="btn g" onClick={() => go("link")}>Back to link</button>
          </form>
        </div></section>
      )}

      {/* ============ pdf ============ */}
      {phase === "pdf" && (
        <section className="stage-d" style={{ minHeight: "60vh" }}><div className="wrap">
          <Stepper step={0} />
          <span className="eye">Upload brochure</span>
          <h2 className="serif">Drop your CFP brochure <span className="grad">(PDF)</span></h2>
          <div className={`drop${over ? " over" : ""}`} tabIndex={0} role="button" aria-label="Drop a PDF here, or press Enter to choose a file"
            onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) fileRef.current?.click(); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
            onDragEnter={(e) => { e.preventDefault(); setOver(true); }} onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={(e) => { e.preventDefault(); setOver(false); }}
            onDrop={(e) => { e.preventDefault(); setOver(false); takeFile(e.dataTransfer.files[0]); }}>
            <div style={{ fontSize: "2.625rem" }}>📄</div>
            <b style={{ fontSize: "1.125rem" }}>{pdf ? "Ready to read" : "Drop a PDF here"}</b><br />
            <span style={{ color: "var(--soft)", fontSize: "0.875rem" }}>or press Enter to choose a file · PDF only · size limit set by the backend</span>
            {pdfErr && <div className="err" role="alert">{pdfErr}</div>}
            {pdf && (
              <div style={{ marginTop: "0.875rem" }}><span>{pdf.name} · {(pdf.size / 1048576).toFixed(2)} MB</span>{" "}
                <button type="button" className="btn sm" onClick={() => { setPhase("scan"); startScan(); }}>Read brochure</button>{" "}
                <button type="button" className="btn g sm" onClick={() => setPdf(null)}>Remove</button></div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { takeFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div></section>
      )}

      {/* ============ 2. AI scan ============ */}
      {phase === "scan" && (
        <section className="stage-d">
          <div className="wrap">
            <Stepper step={stepIdx} />
            <div className="sc5g">
              <div className="sc5l">
                <div className="sc5br">
                  <div className="sc5bar"><i /><i /><i /><span>{host}</span><em style={{ visibility: scan.status === "run" ? "visible" : "hidden" }}>● LIVE</em></div>
                  <div className="sc5pg">
                    {PG.map((p, i) => {
                      const c = scan.status === "done" || i < scan.at ? "ok" : i === scan.at && scan.status === "run" ? "now" : "";
                      return <div key={p[0]} className={`sc5blk ${c}`}><span className="ic">{p[1]}</span><div style={{ flex: 1 }}><b>{p[0]}</b><u /><u /></div><span className="st">{c === "ok" ? "✓" : i + 1}</span></div>;
                    })}
                  </div>
                </div>
                <div className="sc5hint">🔒 We only read public pages. Nothing is published.</div>
              </div>
              <div className={`sc5r ${scan.status === "done" ? "done" : ""}`}>
                <span className="eye">{scan.status === "done" ? "Scan complete" : scan.status === "cancel" ? "Cancelled" : "Reading"}</span>
                <h2 className="serif">{scan.status === "done" ? "All set. Your listing is drafted." : scan.status === "cancel" ? "Scan paused" : `Reading ${host}…`}</h2>
                <div className="sc5top">
                  <div className="sc5ring">
                    <svg viewBox="0 0 100 100"><defs><linearGradient id="st3g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5B3FE8" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs>
                      <circle cx="50" cy="50" r="44" fill="none" stroke="#e7e2fb" strokeWidth="9" />
                      <circle cx="50" cy="50" r="44" fill="none" stroke="url(#st3g1)" strokeWidth="9" strokeLinecap="round" strokeDasharray="276.5" strokeDashoffset={276.5 * (1 - (scan.status === "done" ? 1 : scan.at / PG.length))} transform="rotate(-90 50 50)" /></svg>
                    <b>{Math.round((scan.status === "done" ? 1 : scan.at / PG.length) * 100)}%</b>
                  </div>
                  <div>
                    <div className="sc5now">{scan.status === "done" ? "Done ✓" : scan.status === "cancel" ? "Cancelled (your link is kept)" : `Reading: ${PG[Math.min(scan.at, PG.length - 1)][0]}`}</div>
                    <div className="sc5eta">{scan.status === "done" ? "12 key details found · 31 fields drafted for you" : scan.status === "cancel" ? "You can scan again or fill the form by hand." : `About ${Math.max(1, Math.round(((PG.length - scan.at) * per) / 1000))} seconds left`}</div>
                  </div>
                </div>
                <ul className="sc5ls">{PG.map((p, i) => {
                  const c = scan.status === "done" || i < scan.at ? "ok" : i === scan.at && scan.status === "run" ? "now" : "";
                  return <li key={p[0]} className={c}><i>{c === "ok" ? "✓" : ""}</i>{p[0]}</li>;
                })}</ul>
                <div className="sc5ac">
                  <button type="button" className="btn sc5go" onClick={skipScan}>{scan.status === "done" ? "Review & pick a look →" : "Skip to review →"}</button>
                  {scan.status === "run" ? <button type="button" className="btn g" onClick={stopScan}>Cancel</button> : <button type="button" className="btn g" onClick={startScan}>Scan again</button>}
                </div>
                <p className="sc5note">{scan.status === "done" ? "Opening the review desk in a moment. Click Scan again to repeat." : "✎ You can edit every field on the next screen."}</p>
                <div className="sc5fh"><b>What we found</b><span>{scan.chips.length} details</span></div>
                <div className="sc5ff">{scan.chips.map(([k, v]) => <div key={k} className="sc5ch"><small>{k}</small><b>{v}</b></div>)}</div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============ 3. review desk ============ */}
      {phase === "review" && (
        <div className="wrap" style={{ paddingTop: "1.875rem" }}>
          <Stepper step={stepIdx} />
          <div className="banner">
            <b style={{ color: "#4631C7" }}>✦ AI filled {count("ai") + count("check") + count("ok")} of {all.length} fields</b>
            <span><span className="mk" style={{ background: "#FDEBC8", color: "#7A3A05", margin: 0 }}>Check</span> {count("check")} need review</span>
            <span><span className="mk" style={{ background: "#FFE0E8", color: "#8D1230", margin: 0 }}>Missing</span> {count("missing")} not found</span>
            <span style={{ marginLeft: "auto" }}>
              <button type="button" className="pill" aria-pressed={only === "check"} onClick={() => toggleOnly("check")}>Show only Check</button>{" "}
              <button type="button" className="pill" aria-pressed={only === "missing"} onClick={() => toggleOnly("missing")}>Show only Missing</button>
            </span>
          </div>
          <div className="cols">
            <ul className="idx" aria-label="Sections">
              {[["k", "1 Basic"], ["c", "2 Dates"], ["c", "3 Location"], ["k", "4 Topics"], ["k", "5 Submission"], ["c", "6 Fees"], ["", "7 Page look"], ["m", "8 Contact"]].map(([d, t]) => <li key={t}><i className={`dot ${d}`} />{t}</li>)}
            </ul>

            <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>
              {shownCard("basic") && (
                <div className="card" style={{ marginBottom: "1.125rem" }}><h3 className="serif" style={{ fontSize: "1.375rem" }}>1 · Basic information</h3>
                  {fld("title")}
                  <div className="g3">{fld("acr")}{fld("edition")}{fld("etype", { select: ["Conference", "Workshop", "Symposium", "Webinar"] })}</div>
                  <div className="g2">{fld("subj", { select: SUBJECTS })}{fld("org")}</div>
                  {fld("about", { area: true, mkOverride: "✦ AI summary" })}
                  {!only && <div style={{ display: "flex", gap: "0.875rem", alignItems: "center" }}><div style={{ width: "5.25rem", height: "5.25rem", borderRadius: "1rem", background: "#EAEEF8", display: "grid", placeItems: "center", fontSize: "0.75rem", color: "var(--soft)" }}>Logo</div><small style={{ color: "var(--soft)" }}>The venue photo and the page&apos;s look are chosen in step 7.</small></div>}
                </div>
              )}
              {shownCard("dates") && (
                <div className="card" style={{ marginBottom: "1.125rem" }}><h3 className="serif" style={{ fontSize: "1.375rem" }}>2 · Important dates</h3>
                  <div className="g3">{fld("absdl", { type: "date" })}{fld("dl", { type: "date" })}{fld("notice", { type: "date" })}{fld("cam", { type: "date", note: "Two dates found on site (20 Feb, 25 Feb): latest used." })}{fld("start", { type: "date" })}{fld("end", { type: "date" })}</div>
                  <div style={{ maxWidth: "18.75rem" }}>{fld("tz", { select: ["IST (UTC+05:30)", "AoE (UTC−12)", "GMT (UTC+00:00)"] })}</div>
                </div>
              )}
              {shownCard("loc") && (
                <div className="card" style={{ marginBottom: "1.125rem" }}><h3 className="serif" style={{ fontSize: "1.375rem" }}>3 · Location</h3>
                  <div style={{ fontSize: "0.875rem", fontWeight: 700, marginBottom: "0.5rem" }}>Attendance mode <span className="mk">✦ AI</span></div>
                  <div className="seg" role="group" aria-label="Attendance mode">{["On-site", "Online", "Hybrid"].map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}</div>
                  {mode !== "Online" && (
                    <div className="g3" style={{ marginTop: "1rem" }}>
                      {fld("venue", { note: "Venue named differently on two pages." })}{fld("city")}
                      {shownField("country") && (
                        <div className="fld" data-m={fields.country.m}><span>Country<span className="mk">{fields.country.mk}</span></span>
                          <CountrySelect value={country} onChange={(v) => edit("country", v)} ariaLabel="Country" className="st3-country" /></div>
                      )}
                    </div>
                  )}
                </div>
              )}
              {!only && (
                <>
                  <div className="card" style={{ marginBottom: "1.125rem" }}><h3 className="serif" style={{ fontSize: "1.375rem" }}>4 · Tracks &amp; topics</h3>
                    <div className="chips">
                      {topics.map((t) => <span className="c" key={t}>{t}<button type="button" aria-label={`Remove topic ${t}`} onClick={() => setTopics(topics.filter((x) => x !== t))}>✕</button></span>)}
                      <input className="t" value={topicDraft} onChange={(e) => setTopicDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTopic(); } }} placeholder="Add a topic and press Enter…" aria-label="Add topic" />
                    </div>
                    <small style={{ color: "var(--soft)" }}>AI also found 4 tracks: Machine Learning · Language &amp; Vision · Data Engineering · AI for Society — <button type="button" className="lnk" onClick={() => setTracksNote(true)}>edit tracks</button> {tracksNote && <span className="note">(no handler in the live page yet)</span>}</small>
                  </div>
                </>
              )}
              {shownCard("sub") && (
                <div className="card" style={{ marginBottom: "1.125rem" }}><h3 className="serif" style={{ fontSize: "1.375rem" }}>5 · Submission &amp; publication</h3>
                  <div className="g3">{fld("ptypes")}{fld("plimit")}{fld("review", { select: ["Double-blind", "Single-blind", "Open"] })}</div>
                  {!only && (
                    <>
                      <div style={{ fontSize: "0.875rem", fontWeight: 700, margin: "0.375rem 0" }}>How authors submit</div>
                      <label className="opt"><input type="radio" name="sub" checked={!external} onChange={() => setExternal(false)} /><span><b>Through Smartconferu</b>: collect papers, reviews and plagiarism reports here</span></label>
                      <label className="opt"><input type="radio" name="sub" checked={external} onChange={() => setExternal(true)} /><span>External link (EasyChair, CMT, email…)</span></label>
                      {external && <label className="fld"><span>External submission link <span className="mk">proposed field</span></span><input placeholder="https://easychair.org/…" style={{ borderLeftWidth: 1 }} /></label>}
                      <div style={{ fontSize: "0.875rem", fontWeight: 700, margin: "0.875rem 0 0.125rem" }}>Publication (publisher) <span className="mk">✦ AI</span></div>
                      <div style={{ fontSize: "0.8125rem", color: "var(--soft)", margin: "0 0 0.375rem" }}>Who prints the proceedings. Leave all off if it is not decided yet.</div>
                      <div className="chips">{PUBLISHERS.map((n) => <label className="chk2" key={n}><input type="checkbox" checked={pub.includes(n)} onChange={() => setPub(pub.includes(n) ? pub.filter((x) => x !== n) : [...pub, n])} /> {n}</label>)}</div>
                      <div style={{ fontSize: "0.875rem", fontWeight: 700, margin: "0.875rem 0 0.125rem" }}>Indexed in <span className="mk">✦ AI</span></div>
                      <div style={{ fontSize: "0.8125rem", color: "var(--soft)", margin: "0 0 0.375rem" }}>Where the published papers can be searched and counted.</div>
                      <div className="chips">{INDEXES.map((n) => <label className="chk2" key={n}><input type="checkbox" checked={idx.includes(n)} onChange={() => setIdx(idx.includes(n) ? idx.filter((x) => x !== n) : [...idx, n])} /> {n}</label>)}</div>
                    </>
                  )}
                </div>
              )}
              {!only && (
                <>
                  <div className="card" style={{ marginBottom: "1.125rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h3 className="serif" style={{ fontSize: "1.375rem" }}>6 · Registration fees <span className="mk" style={{ background: "#FDEBC8", color: "#7A3A05" }}>Check</span></h3><button type="button" className="lnk" onClick={() => setFees([...fees, ["", "", "", false]])}>+ Add category</button></div>
                    <div style={{ overflowX: "auto" }}>
                      <table className="fees"><thead><tr><th>Category</th><th>INR</th><th>USD</th><th /></tr></thead>
                        <tbody>{fees.map((r, i) => (
                          <tr key={i}>
                            {[0, 1, 2].map((c) => <td key={c}><input className={c === 2 && r[3] ? "ck" : ""} value={r[c] as string} aria-label={["Category", "INR", "USD"][c]} onChange={(e) => setFees(fees.map((x, j) => (j === i ? (x.map((y, n) => (n === c ? e.target.value : y)) as typeof r) : x)))} /></td>)}
                            <td><button type="button" className="lnk" aria-label="Remove row" onClick={() => setFees(fees.filter((_, j) => j !== i))}>✕</button></td>
                          </tr>
                        ))}</tbody></table>
                    </div>
                    <small className="note">USD amounts were converted from a 2026 fee table: confirm they are current.</small>
                  </div>

                  <div className="card" id="look" style={{ marginBottom: "1.125rem", scrollMarginTop: "7rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "0.5rem" }}>
                      <div><h3 className="serif" style={{ fontSize: "1.375rem", margin: 0 }}>7 · Page look</h3><small style={{ color: "var(--soft)" }}>Every look shows the same details; only the style changes. You can change it later.</small></div>
                      <span style={{ display: "flex", gap: "1rem" }}><button type="button" className="lnk" onClick={() => { setLc(Math.max(0, TEMPLATES.findIndex((t) => t.id === look))); go("looks"); }}>Browse looks ›</button><button type="button" className="lnk" onClick={() => setPreview(look)}>Preview your page ↗</button></span>
                    </div>
                    {mode !== "Online" && (
                      <>
                        <div style={{ fontSize: "0.875rem", fontWeight: 700, margin: "1rem 0 0" }}>Venue photo <span className="mk">✦ Landmarks found for <b>{city || "your city"}</b></span></div>
                        <div className="phs" role="group" aria-label="Venue photo">
                          {options.map((p) => (
                            <button type="button" className="ph3" key={p.src} aria-pressed={(photo?.src ?? null) === p.src} onClick={() => setPhotoPick(p)}>
                              <em>✓</em><i style={{ ["--g" as string]: photoBg(p) }} /><span>{p.landmark.split(",")[0]}<small className="cy">{city}</small></span>
                            </button>
                          ))}
                          {photo && photo.link === "" && <button type="button" className="ph3" aria-pressed><em>✓</em><i style={{ ["--g" as string]: photoBg(photo) }} /><span>Your photo</span></button>}
                          <button type="button" className="ph3" aria-pressed="false" onClick={() => upRef.current?.click()}><em>✓</em><i style={{ ["--g" as string]: "repeating-linear-gradient(45deg,#EAEEF8,#EAEEF8 8px,#F5F7FD 8px,#F5F7FD 16px)" }}><b className="up">⬆ Choose a photo</b></i><span>Upload your own</span></button>
                          <button type="button" className="ph3" aria-pressed={photo === null} onClick={() => setPhotoPick(null)}><em>✓</em><i style={{ ["--g" as string]: "#F5F7FD" }} /><span>No photo</span></button>
                        </div>
                        <input ref={upRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (uploaded.current) URL.revokeObjectURL(uploaded.current); uploaded.current = URL.createObjectURL(f); setPhotoPick({ src: uploaded.current, landmark: "Your photo", credit: "", license: "", link: "" }); e.target.value = ""; }} />
                        <small style={{ color: "var(--soft)" }}>Shown at the top of your page. Photo credits are added for you.</small>
                      </>
                    )}
                    <div className="pcp"><span className="pci">🎨</span><div><b>Want different colours?</b><small>Open the preview and tap a colour. Text, buttons and links adjust by themselves.</small></div><button type="button" className="btn" onClick={() => setPreview(look)}>Choose colours in preview →</button></div>
                    <div style={{ fontSize: "0.875rem", fontWeight: 700, margin: "1.125rem 0 0" }}>Look <span className="mk">Suggested for {subject.replace(/ & .*/, "")}</span></div>
                    <div className="lkg">
                      {TEMPLATES.map((t) => (
                        <div className="lkc" role="button" tabIndex={0} key={t.id} aria-pressed={t.id === look} onClick={() => setLookPick(t.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLookPick(t.id); } }}>
                          {t.id === suggested && <span className="sg">Suggested</span>}<span className="ck">✓</span>
                          <div dangerouslySetInnerHTML={{ __html: MINI[t.id](photoBg(photo)) }} style={{ display: "contents" }} />
                          <div className="bd"><b className="serif" style={{ fontSize: "1.125rem" }}>{t.name}</b><small>{LDESC[t.id]}</small><span className="bs">BEST FOR · {t.bestFor.toUpperCase()}</span>
                            <button type="button" className="pb" onClick={(e) => { e.stopPropagation(); setPreview(t.id); }}>👁 Preview full page</button></div>
                        </div>
                      ))}
                    </div>
                    <div />
                  </div>
                </>
              )}
              {shownCard("contact") && (
                <div className="card"><h3 className="serif" style={{ fontSize: "1.375rem" }}>8 · Contact</h3>
                  <div className="g3">{fld("email", { type: "email" })}{fld("phone", { type: "tel", placeholder: "+91" })}{fld("person", { placeholder: "Full name" })}</div>
                </div>
              )}
            </form>

            <aside className="rail">
              <div className="card" style={{ textAlign: "center" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><b className="serif">Your ticket</b><button type="button" className="lnk" onClick={() => setPreview(look)}>Full page ↗</button></div>
                <small style={{ display: "block", textAlign: "left", color: "var(--soft)" }}>Updates as you edit the form.</small>
                {ticket}
                <a href="#look" className="lookrow" style={{ display: "flex", justifyContent: "space-between", border: "1px solid var(--line)", borderRadius: "0.875rem", padding: "0.625rem 0.75rem", marginTop: "0.625rem", textDecoration: "none", fontSize: "0.875rem" }}><span style={{ color: "var(--soft)" }}>Page look</span><b>{templateInfo(look).name} →</b></a>
              </div>
              <div className="card"><b className="serif">Completeness</b>
                <div className="ring" style={{ ["--p" as string]: pct }}><i>{pct}%</i></div>
                <small style={{ display: "block", textAlign: "center", color: "var(--soft)" }}>{todo.length ? <>Resolve <b>{count("check")} checks</b> and <b>{count("missing")} missing</b> fields before submitting.</> : "Everything is complete."}</small>
                <ul className="todo">{todo.map(([k, a]) => <li key={k}><span>{k}</span><b>{a}</b></li>)}</ul>
              </div>
              <div className="card" style={{ borderStyle: "dashed" }}><b>Source pages read</b><br /><small style={{ color: "var(--soft)" }}>/ · /call-for-papers · /important-dates · /registration · /venue</small><br /><button type="button" className="lnk" style={{ marginTop: "0.375rem" }} onClick={() => { go("scan"); startScan(); }}>Re-fetch from website</button></div>
              <div className="card"><button type="button" className="btn g" style={{ width: "100%" }}>Save draft</button>
                <p style={{ margin: "0.625rem 0 0" }}><button type="button" className="btn" style={{ width: "100%" }} onClick={() => go("submit")}>Continue to submit →</button></p>
                <small style={{ color: "var(--faint)", display: "block", marginTop: "0.5rem" }}>Design preview: Save draft and Submit have no handler yet.</small></div>
            </aside>
          </div>
        </div>
      )}

      {/* ============ 4. final check ============ */}
      {phase === "submit" && (
        <div className="wrap" style={{ padding: "1.875rem 1.75rem 5.625rem" }}>
          {sent ? (
            <div className="card" style={{ maxWidth: "40rem", margin: "2rem auto", textAlign: "center" }}>
              <div style={{ fontSize: "2.5rem" }}>✓</div>
              <h2 className="serif">Submitted for review</h2>
              <p style={{ color: "var(--soft)" }}>Design preview: nothing was sent. In the live app the call appears in My CFP with the status Pending.</p>
              <Link href="/smart-cfp" className="btn">Back to the board</Link>
            </div>
          ) : (
            <>
              <Stepper step={stepIdx} />
              <h2 className="serif">Final check</h2>
              <p className="lead">One last look before you submit for review.</p>
              <div className="g3" style={{ marginTop: "1.25rem" }}>
                <div className="card"><h3 className="serif">Required</h3>
                  <ul className="chk">{([["Conference title", "title"], ["Acronym", "acr"], ["Full paper deadline", "dl"], ["Contact email", "email"]] as const).map(([l, k]) => {
                    const ok = !!fields[k].v.trim();
                    return <li key={k}><span className={ok ? "okc" : "bdc"}>{ok ? "✓" : "✕"}</span> {l}</li>;
                  })}</ul></div>
                <div className="card"><h3 className="serif">Still to review</h3>
                  <ul className="chk">{all.filter((f) => f.m === "check" || f.m === "missing").map((f) => <li key={f.label}><span className="bdc">{f.m === "check" ? "▲" : "✕"}</span> {f.label} ({f.m === "check" ? "Check" : "Missing"})</li>)}
                    {!todo.length && <li><span className="okc">✓</span> Nothing left to review</li>}</ul></div>
                <div className="card"><h3 className="serif">Confirm</h3>
                  <label style={{ display: "flex", gap: "0.625rem", fontSize: "0.875rem" }}><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} style={{ width: "1.25rem", height: "1.25rem" }} /> I confirm I am authorised to list this event and that the details above are accurate.</label>
                  <p><button type="button" className="btn" disabled={!confirmed} style={{ width: "100%" }} onClick={submitCall}>Submit for review</button></p>
                  <small style={{ color: "var(--soft)" }}>{confirmed ? "Ready." : "Tick the confirmation to enable Submit."}</small></div>
              </div>
              <p style={{ marginTop: "1.25rem" }}><button type="button" className="btn g" onClick={() => go("review")}>← Back to review</button></p>
            </>
          )}
        </div>
      )}

      {/* ============ after submit: waiting for review, then approved ============ */}
      {phase === "status" && (() => {
        const live = status === "live";
        const promoted = listing === "promoted";
        const choose = status === "choose";
        return (
          <section className="stage-d"><div className="wrap">
            <div className="card sts" aria-live="polite" style={choose ? { maxWidth: "46rem" } : undefined}>
              <div className={`sts-i${live ? " ok" : ""}`} aria-hidden="true">{live ? "✓" : choose ? "✓" : "⏳"}</div>
              <h2 className="serif">{choose ? "Submitted. One more step" : live ? (promoted ? "You are live, and promoted" : "Approved. Your call is live") : "Free listing. We are reviewing your call"}</h2>
              <p className="lead">{choose
                ? "How would you like to list your call?"
                : live
                  ? (promoted ? "Your call goes first on the board with the Promoted badge for 30 days (or until your abstract deadline)." : "Your call is now listed with all current calls and authors can find it.")
                  : "It will be approved and live in a few minutes. You can pick your page colours while you wait."}</p>
              {choose ? (
                <>
                  <div className="lst" role="radiogroup" aria-label="How would you like to list your call?" style={{ textAlign: "left" }}>
                    <label className={`lst-o${listing === "free" ? " on" : ""}`}><input type="radio" name="listing" checked={listing === "free"} onChange={() => setListing("free")} />
                      <span><span className="lst-t"><b>Free listing</b><em>$0</em></span><small>Checked by our team, then listed with all current calls. Live in a few minutes.</small></span></label>
                    <label className={`lst-o pro${listing === "promoted" ? " on" : ""}`}><input type="radio" name="listing" checked={listing === "promoted"} onChange={() => setListing("promoted")} />
                      <span><span className="lst-t"><b>★ Promoted</b><em>{PROMOTED_FEE}</em></span><small>Goes live as soon as you pay (no review wait) and is shown first on the board with the Promoted badge for 30 days, or until your abstract deadline if that comes first.</small></span></label>
                    <small className="lst-n">{listing === "promoted" ? "You will pay once. Design preview: no payment is taken." : "No payment needed."}</small>
                  </div>
                  <div className="sts-a"><button type="button" className="btn" onClick={chooseListing}>{listing === "promoted" ? `Pay ${PROMOTED_FEE} and go live` : "List for free"}</button></div>
                </>
              ) : (
                <>
                  <ol className="sts-s">
                    <li className="done"><span>✓</span>Submitted{promoted ? " and paid" : ""}</li>
                    <li className={live ? "done" : "cur"}><span>{live ? "✓" : "2"}</span>{promoted ? "Review skipped (promoted)" : "In review"}</li>
                    <li className={live ? "done" : ""}><span>{live ? "✓" : "3"}</span>{live ? "Approved, live now" : "Approved and live"}</li>
                  </ol>
                  <div className="sts-a">
                    <button type="button" className="btn" onClick={() => go("published")}>Pick your page colours →</button>
                    <button type="button" className="btn g" onClick={() => go("mycfp")}>Go to My CFP</button>
                    {live && <Link href={`/smart-cfp/${SAMPLE_CALLS[0].slug}`} className="btn g">See the live call page</Link>}
                  </div>
                </>
              )}
              <small style={{ color: "var(--faint)" }}>Design preview: nothing was really sent{promoted && !choose ? ", and no payment was taken" : ""}.</small>
            </div>
          </div></section>
        );
      })()}

      {/* ============ look carousel ============ */}
      {phase === "looks" && (() => {
        const N = TEMPLATES.length;
        const step = (n: number) => setLc((lc + n + N) % N);
        const cur = TEMPLATES[lc];
        return (
          <section className="stage-d"><div className="wrap" style={{ textAlign: "center" }}>
            <ol className="stepper" style={{ justifyContent: "center" }}>{STEPS.map((x, i) => <li key={x} className={i < 2 ? "done" : i === 2 ? "cur" : ""} aria-current={i === 2 ? "step" : undefined}><span className="orb">{i < 2 ? "✓" : i + 1}</span>{x}</li>)}</ol>
            <span className="eye">Page look</span>
            <h2 className="serif">Make every CFP <span className="grad">stand out.</span></h2>
            <p className="lead" style={{ margin: "0 auto" }}>Every look shows the same information; only the style changes. Colours are added after you publish.</p>
            <div className="car" tabIndex={0} aria-label="Looks. Use the left and right arrow keys" onKeyDown={(e) => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); }}>
              {TEMPLATES.map((t, i) => {
                const d = ((i - lc + N + N / 2) % N) - N / 2, a = Math.abs(d);
                return (
                  <button type="button" className="lk" key={t.id} aria-label={t.name} onClick={() => setLc(i)}
                    style={{ transform: `translateX(${d * 56}%) translateZ(${-a * 150}px) rotateY(${-d * 20}deg) scale(${1 - a * 0.06})`, opacity: a > 2 ? 0 : 1 - a * 0.3, zIndex: 10 - a, filter: a ? "saturate(.7)" : "none", boxShadow: i === lc ? `0 0 0 3px ${LOOK_BAR[t.id]}, var(--sh2)` : undefined }}>
                    <div className="top" style={{ ["--g" as string]: LOOK_G[t.id] }} />
                    <div><span className="eye" style={{ fontSize: "0.625rem" }}>{t.id === look ? "Selected" : t.id === suggested ? "Suggested" : ""}</span><h3>{t.name}</h3><small style={{ color: "var(--soft)" }}>{title.slice(0, 60)}</small></div>
                    <div className="bar" style={{ ["--c" as string]: LOOK_BAR[t.id] }} />
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: "1rem", justifyContent: "center", alignItems: "center" }}>
              <button type="button" className="btn g" aria-label="Previous look" onClick={() => step(-1)}>←</button>
              <div style={{ minWidth: "15rem" }}><b className="serif" style={{ fontSize: "1.5rem" }}>{cur.name}</b><br /><small style={{ color: "var(--soft)" }}>Best for: {cur.bestFor}</small></div>
              <button type="button" className="btn g" aria-label="Next look" onClick={() => step(1)}>→</button>
            </div>
            <p style={{ marginTop: "1.5rem" }}>
              <button type="button" className="btn" onClick={() => { setLookPick(cur.id); go("review"); }}>{cur.id === look ? "Selected ✓" : "Select this look"}</button>{" "}
              <button type="button" className="btn g" onClick={() => setPreview(cur.id)}>Preview full page ↗</button>{" "}
              <button type="button" className="btn g" onClick={() => go("review")}>Back to review</button>
            </p>
          </div></section>
        );
      })()}

      {/* ============ published + colours ============ */}
      {phase === "published" && (() => {
        const best = Math.max(0, COMBOS.findIndex((c) => c.tags.includes(Math.max(0, SUBJECTS.indexOf(subject)))));
        const bestIdx = COMBOS.findIndex((c) => c.tags.includes(SUBJECTS.indexOf(subject))) < 0 ? 4 : best;
        const cur = combo ?? bestIdx;
        const c = COMBOS[cur];
        const on = contrast(c.pri, "#FFFFFF") >= contrast(c.pri, "#0F1B3D") ? "#FFFFFF" : "#0F1B3D";
        const accOn = contrast(c.acc, "#0F1B3D") >= 4.5 ? "#0F1B3D" : "#FFFFFF";
        const checks: [string, number, number][] = [["Text on page", contrast(c.ink, c.bg), 4.5], ["Button text", contrast(on, c.pri), 4.5], ["Chip text", contrast(accOn, c.acc), 4.5], ["Button on page", contrast(c.pri, c.bg), 3]];
        const vars = { "--p-bg": c.bg, "--p-pri": c.pri, "--p-on": on, "--p-acc": c.acc, "--p-accOn": accOn, "--p-surf": c.surf, "--p-ink": c.ink } as React.CSSProperties;
        return (
          <section className="stage-d"><div className="wrap">
            <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}><span className="badge" style={{ background: "#E8F8F1" }}><i style={{ background: status === "pending" || status === "choose" ? "var(--warn)" : "var(--ok)" }}>{status === "pending" || status === "choose" ? "⏳" : "✓"}</i>{status === "choose" ? "Submitted. Choose how to list it" : status === "pending" ? "Submitted. In review" : listing === "promoted" ? "Your CFP is live and promoted" : "Your CFP is approved and published"} <small style={{ fontWeight: 500, color: "var(--soft)" }}>(design preview: nothing was really published)</small></span></div>
            <h2 className="serif" style={{ marginTop: "0.875rem" }}>Now give your page <span className="grad">its colours.</span></h2>
            <p className="lead">You don&apos;t have to pick colours. Our AI looked at your subject, your venue photo and the look you chose, and suggests a combination. Every combination keeps text readable.</p>
            <div className="cb">
              <div>
                <div className="card" style={{ background: "linear-gradient(135deg,#F5F2FF,#fff)", marginBottom: "1rem" }}><b>✦ Why this suggestion</b>
                  <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.125rem", color: "var(--soft)", fontSize: "0.875rem" }}>
                    <li>Subject: <b>{subject}</b> → {COMBOS[bestIdx].n} family</li>
                    <li>Venue photo tones ({city || "New York"}): warm stone + dusk violet → accent kept light so photos stay the hero</li>
                    <li>Look: <b>{templateInfo(look).name}</b> · contrast checked: every text colour ≥ 4.5:1</li>
                  </ul></div>
                <div>{COMBOS.map((x, i) => (
                  <button type="button" className="combo" key={x.n} aria-pressed={i === cur} onClick={() => { setCombo(i); setApplied(""); }}>
                    <span className="sw5"><i style={{ background: x.bg }} /><i style={{ background: x.pri }} /><i style={{ background: x.acc }} /><i style={{ background: x.ink }} /></span>
                    <span><b>{x.n}</b>{i === bestIdx && <span className="ai-b">✦ AI suggested</span>}<br /><small style={{ color: "var(--soft)" }}>{x.d}</small></span>
                  </button>))}</div>
                <p style={{ marginTop: "1rem" }}><button type="button" className="btn" onClick={() => setApplied(`${c.n} applied to your page (preview: nothing is saved). You can change it later in My CFP.`)}>Apply this combination</button>{" "}
                  <Link href={`/smart-cfp/${SAMPLE_CALLS[0].slug}`} className="btn g">See the live call page</Link></p>
                <p style={{ marginTop: "0.5rem" }}><button type="button" className="lnk" onClick={() => go("mycfp")}>Go to My CFP →</button></p>
                {applied && <small style={{ color: "var(--ok)", fontWeight: 600 }}>{applied}</small>}
              </div>
              <div>
                <div className="pvp" style={vars}>
                  <div className="h"><span className="eye" style={{ color: "inherit", opacity: 0.85 }}>{acronym} · {city} · {mode}</span><h3 className="serif" style={{ fontSize: "2rem", margin: "0.5rem 0" }}>{title}</h3><span className="btn2" style={{ background: "var(--p-on)", color: "var(--p-pri)" }}>Submit your paper</span></div>
                  <div className="b"><div className="box"><b>Full paper deadline</b><div className="serif" style={{ fontSize: "1.5rem", fontWeight: 700 }}>{dateLabel(fields.dl.v)}</div></div>
                    {topics.slice(0, 2).map((t) => <span className="ch" key={t}>{t}</span>)}<span className="ch">{idx[0] ?? "Scopus"}</span>
                    <div className="box" style={{ marginTop: "0.5rem" }}><small>Contact</small><br /><b>{fields.email.v}</b></div><span className="btn2">Register</span></div>
                </div>
                <div className="cr">{checks.map(([n, v, m]) => <span key={n} className={v >= m ? "" : "x"}>{n} {v.toFixed(1)}:1 {v >= m ? "✓" : "✕"}</span>)}</div>
              </div>
            </div>
          </div></section>
        );
      })()}

      {/* ============ my cfp ============ */}
      {phase === "mycfp" && (
        <div className="wrap" style={{ padding: "2.5rem 1.75rem 5.625rem" }}>
          <span className="eye">My CFP</span><h2 className="serif">The calls you manage</h2><p className="lead">Sign-in is required here. The new call appears with its status.</p>
          <div className="card" style={{ maxWidth: "47.5rem", marginTop: "1.125rem", display: "flex", gap: "1rem", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ flex: "1 1 0", minWidth: 0 }}><b className="serif" style={{ fontSize: "1.25rem" }}>{acronym}</b><br /><small style={{ color: "var(--soft)" }}>{title} · {city}</small></div>
            <span className="mk" style={status === "pending" || status === "choose" ? { background: "#FFF3D6", color: "#8A5A00", fontSize: "0.8125rem", padding: "0.25rem 0.75rem", margin: 0 } : { background: "#D6F5E8", color: "#06603F", fontSize: "0.8125rem", padding: "0.25rem 0.75rem", margin: 0 }}>{status === "choose" ? "Choose how to list" : status === "pending" ? "Pending review" : listing === "promoted" ? "★ Promoted · live" : "Approved · live"}</span>
            <Link href={`/smart-cfp/${SAMPLE_CALLS[0].slug}`} className="btn sm">Open page</Link>
          </div>
          <p style={{ marginTop: "1.25rem" }}><button type="button" className="btn g" onClick={() => go("published")}>← Back to colours</button></p>
        </div>
      )}

      <SmartCfpFooter />
      {preview && <LookPreview call={previewCall} look={preview} chosen={look} onLook={setPreview} onUse={(t) => { setLookPick(t); setPreview(null); }} onClose={closePreview} onColour={setAccent} onBackground={setBackground} />}
    </div>
  );
}

