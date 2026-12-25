"use client";

import { Check, ClipboardCheck, FileText, Globe, Link2, Mail, MessageSquareText, PenLine, Sparkles, Tags, type LucideIcon } from "lucide-react";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

/* The home page's AI section: every AI helper the app really has, by who uses it, with a small animated preview of each.
   Previews are drawings of the screens (bars for text), not real data. */

type Role = "Chairs" | "Authors" | "Reviewers";

interface Feature {
  id: string;
  role: Role;
  icon: LucideIcon;
  title: string;
  text: string;
  preview: () => ReactNode;
}

const ROLE_TONE: Record<Role, string> = {
  Chairs: "bg-violet-400/15 text-violet-200",
  Authors: "bg-cyan-400/15 text-cyan-200",
  Reviewers: "bg-amber-300/15 text-amber-100",
};

/** A line of text, drawn as a bar that fills in. */
function Bar({ w, delay = 0, tone = "bg-slate-300" }: { w: string; delay?: number; tone?: string }) {
  return <span className={`hb-ai-bar block h-2 rounded-full ${tone}`} style={{ width: w, animationDelay: `${delay}ms` }} />;
}

/** A form field that the AI fills: label, bar, then a tick. */
function FilledField({ label, w, delay }: { label: string; w: string; delay: number }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-white px-3 py-2.5">
      <span className="w-20 shrink-0 text-[0.75rem] font-medium text-ink-muted">{label}</span>
      <span className="min-w-0 flex-1"><Bar w={w} delay={delay} /></span>
      <span className="hb-ai-pop flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-ink" style={{ animationDelay: `${delay + 500}ms` }}><Check size="0.75rem" strokeWidth={3} aria-hidden="true" /></span>
    </div>
  );
}

function Chip({ children, delay = 0, on }: { children: ReactNode; delay?: number; on?: boolean }) {
  return (
    <span className={`hb-ai-pop inline-flex items-center rounded-full px-2.5 py-1 text-[0.75rem] font-medium ${on ? "bg-primary text-white" : "bg-primary-soft text-primary-hover"}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </span>
  );
}

function Window({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-canvas text-ink shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)]">
      <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-3">
        <span aria-hidden="true" className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-200" /><span className="h-2.5 w-2.5 rounded-full bg-slate-200" /><span className="h-2.5 w-2.5 rounded-full bg-slate-200" /></span>
        <span className="ml-2 text-[0.8125rem] font-semibold text-navy">{title}</span>
      </div>
      <div className="flex flex-col gap-2.5 p-5">{children}</div>
    </div>
  );
}

function Working({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[0.75rem] font-semibold text-primary">
      <Sparkles size="0.875rem" className="hb-ai-breathe" aria-hidden="true" /> {children}
    </div>
  );
}

const FEATURES: Feature[] = [
  {
    id: "smart-fill", role: "Authors", icon: FileText, title: "Smart Fill",
    text: "Upload your paper and the submission form fills itself: title, abstract, keywords and every author with their affiliation.",
    preview: () => (
      <Window title="New submission">
        <div className="flex items-center gap-3 rounded-lg border border-dashed border-primary-soft-border bg-primary-soft px-3 py-2.5">
          <FileText size="1.125rem" className="text-primary" aria-hidden="true" />
          <span className="text-[0.8125rem] font-semibold text-navy">paper.pdf</span>
          <span className="ml-auto"><Working>Reading your paper…</Working></span>
        </div>
        <FilledField label="Title" w="80%" delay={200} />
        <FilledField label="Abstract" w="95%" delay={500} />
        <FilledField label="Keywords" w="55%" delay={800} />
        <FilledField label="Authors" w="70%" delay={1100} />
      </Window>
    ),
  },
  {
    id: "website", role: "Chairs", icon: Globe, title: "Set up from your website",
    text: "Paste your conference's web address and the Create Conference form is filled from it: name, dates, venue and more.",
    preview: () => (
      <Window title="Create a conference">
        <div className="flex items-center gap-2 rounded-lg border-[1.5px] border-primary bg-white px-3 py-2.5">
          <Link2 size="0.9375rem" className="text-ink-muted" aria-hidden="true" />
          <span className="text-[0.8125rem] text-ink-soft">https://your-conference.org</span>
          <span className="ml-auto rounded-md bg-primary px-2.5 py-1 text-[0.6875rem] font-semibold text-white">Look it up with AI</span>
        </div>
        <FilledField label="Name" w="85%" delay={300} />
        <FilledField label="Dates" w="45%" delay={600} />
        <FilledField label="Venue" w="60%" delay={900} />
        <FilledField label="Area" w="50%" delay={1200} />
      </Window>
    ),
  },
  {
    id: "topics", role: "Chairs", icon: Tags, title: "Topics and summary",
    text: "Get suggested call-for-papers topics and a one-line summary of your conference, then keep the ones you like.",
    preview: () => (
      <Window title="Conference details">
        <span className="text-[0.75rem] font-medium text-ink-muted">One-line summary</span>
        <div className="rounded-lg border border-line bg-white px-3 py-3"><Bar w="92%" delay={200} /></div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-[0.75rem] font-medium text-ink-muted">Call-for-papers topics</span>
          <Working>Suggest with AI</Working>
        </div>
        <div className="flex flex-wrap gap-2">
          {[72, 96, 64, 110, 84, 58, 100].map((w, i) => (
            <span key={i} className="hb-ai-pop inline-flex h-7 items-center rounded-full bg-primary-soft px-3" style={{ animationDelay: `${400 + i * 160}ms` }}>
              <span className="block h-1.5 rounded-full bg-violet-300" style={{ width: w }} />
            </span>
          ))}
        </div>
      </Window>
    ),
  },
  {
    id: "emails", role: "Chairs", icon: Mail, title: "Write emails with AI",
    text: "Say what the email is for and pick a tone. Smart Assist writes the subject and message, merge fields included, or improves your own draft.",
    preview: () => (
      <Window title="Email templates">
        <div className="flex flex-wrap gap-1.5">
          {["Formal", "Friendly", "Short", "Polite", "Urgent", "Encouraging", "Appreciative", "Apologetic"].map((t, i) => <Chip key={t} on={t === "Encouraging"} delay={i * 60}>{t}</Chip>)}
        </div>
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-white px-3 py-3">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-muted">Subject</span>
          <Bar w="65%" delay={500} tone="bg-navy/70" />
          <span className="mt-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-muted">Message</span>
          <Bar w="96%" delay={800} />
          <Bar w="88%" delay={950} />
          <span className="flex items-center gap-1.5"><Bar w="30%" delay={1100} /><Chip delay={1250}>{"{{first_name}}"}</Chip></span>
          <Bar w="74%" delay={1350} />
        </div>
        <Working>Smart Assist is writing your email</Working>
      </Window>
    ),
  },
  {
    id: "check", role: "Chairs", icon: ClipboardCheck, title: "Automatic initial check",
    text: "Each new paper is read for you: column layout, language and missing parts are flagged before review begins.",
    preview: () => (
      <Window title="Initial check">
        {["Column layout matches the template", "Written in English", "Title, authors, abstract and references present"].map((t, i) => (
          <div key={t} className="flex items-center gap-3 rounded-lg border border-line bg-white px-3 py-3">
            <span className="hb-ai-pop flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-ink" style={{ animationDelay: `${300 + i * 350}ms` }}><Check size="0.875rem" strokeWidth={3} aria-hidden="true" /></span>
            <span className="text-[0.8125rem] font-medium text-ink">{t}</span>
          </div>
        ))}
        <Working>Checked automatically when the paper arrives</Working>
      </Window>
    ),
  },
  {
    id: "ask", role: "Reviewers", icon: MessageSquareText, title: "Ask about this paper",
    text: "Reviewers and chairs can ask questions about a paper's method, data or results and get answers taken from the paper itself.",
    preview: () => (
      <Window title="Ask about this paper">
        <div className="hb-ai-pop ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[0.8125rem] text-white">Which data set did the authors use?</div>
        <div className="hb-ai-pop flex max-w-[88%] flex-col gap-2 rounded-2xl rounded-bl-md border border-line bg-white px-3.5 py-3" style={{ animationDelay: "500ms" }}>
          <Bar w="95%" delay={700} />
          <Bar w="80%" delay={850} />
          <Bar w="55%" delay={1000} />
          <span className="hb-ai-pop self-start rounded-md bg-canvas px-2 py-0.5 text-[0.6875rem] font-medium text-ink-muted" style={{ animationDelay: "1200ms" }}>From the paper</span>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-[0.8125rem] text-ink-faint">Ask about the method, data, results…</div>
      </Window>
    ),
  },
  {
    id: "polish", role: "Reviewers", icon: PenLine, title: "Polish your review",
    text: "Smart Assist offers three better-worded versions of your own review. It never changes your judgment, and you choose what to keep.",
    preview: () => (
      <Window title="Polish with Smart Assist">
        <div className="flex gap-1.5">{["Polished", "Concise", "Structured"].map((s, i) => <Chip key={s} on={i === 0} delay={i * 120}>{s}</Chip>)}</div>
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-white px-3 py-3">
          <Bar w="97%" delay={400} />
          <Bar w="90%" delay={550} />
          <Bar w="94%" delay={700} />
          <Bar w="60%" delay={850} />
        </div>
        <div className="flex items-center gap-2 text-[0.75rem] font-medium text-ink-muted"><Check size="0.875rem" className="text-success-ink" aria-hidden="true" /> Your wording, polished. Your scores stay as you set them.</div>
      </Window>
    ),
  },
];

export function AiShowcase() {
  const [active, setActive] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const feature = FEATURES[active];

  // Arrow keys move along the list (the usual tab-list keys).
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? FEATURES.length - 1 : step ? (active + step + FEATURES.length) % FEATURES.length : -1;
    if (to < 0) return;
    e.preventDefault();
    setActive(to);
    tabs.current[to]?.focus();
  };

  return (
    <section id="ai" aria-labelledby="ai-title" className="hb-ai-band relative scroll-mt-[calc(var(--hb-nav-h,4.5rem)+12px)] overflow-hidden px-6 py-24 text-slate-100 sm:px-8">
      <div className="relative mx-auto flex max-w-[77.5rem] flex-col gap-12">
        <div data-reveal="" className="flex max-w-[45rem] flex-col gap-4">
          <span className="inline-flex items-center gap-2 self-start rounded-full border border-violet-300/40 px-3 py-1.5 text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-violet-200">
            <Sparkles size="0.875rem" aria-hidden="true" /> Smart Assist · AI built in
          </span>
          <h2 id="ai-title" className="hb-display m-0 text-[2.25rem] font-semibold leading-[1.1] text-white sm:text-[3rem]">Let AI handle the busywork. You make the decisions.</h2>
          <p className="m-0 text-[1.0625rem] leading-relaxed text-slate-300">AI helpers sit right inside the screens chairs, authors and reviewers already use. Nothing to set up: it is one click away, right where it saves the most time.</p>
        </div>

        <div data-reveal="" style={{ "--hb-delay": "120ms" } as CSSProperties} className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div role="tablist" aria-label="AI features" aria-orientation="vertical" className="flex flex-col gap-2">
            {FEATURES.map((f, i) => {
              const on = i === active;
              const Icon = f.icon;
              return (
                <button
                  key={f.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`ai-tab-${f.id}`} aria-selected={on} aria-controls="ai-panel"
                  tabIndex={on ? 0 : -1} onClick={() => setActive(i)} onKeyDown={onKey}
                  className={`group flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${on ? "border-violet-300/50 bg-white/[0.08] shadow-[0_0_0_1px_rgba(196,181,253,0.15)]" : "border-transparent hover:bg-white/[0.04]"}`}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${on ? "bg-primary text-white" : "bg-white/[0.07] text-violet-200 group-hover:bg-white/[0.12]"}`}>
                    <Icon size="1.25rem" aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[1rem] font-semibold text-white">{f.title}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold ${ROLE_TONE[f.role]}`}>{f.role}</span>
                    </span>
                    {/* The description opens for the chosen feature; on a phone (no preview beside it) it is the whole story. */}
                    <span className={`text-[0.875rem] leading-relaxed text-slate-300 ${on ? "" : "hidden sm:line-clamp-1"}`}>{f.text}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div id="ai-panel" role="tabpanel" aria-labelledby={`ai-tab-${feature.id}`} className="lg:sticky lg:top-[calc(var(--hb-nav-h,4.5rem)+24px)]">
            {/* Remounted per feature, so its animation plays each time. */}
            <div key={feature.id} className="hb-ai-enter" aria-hidden="true">{feature.preview()}</div>
            <p className="mt-4 flex items-start gap-2 text-[0.875rem] leading-relaxed text-slate-300">
              <Check size="1rem" className="mt-0.5 shrink-0 text-violet-300" aria-hidden="true" />
              <span><b className="font-semibold text-white">AI suggests, you decide.</b> Every suggestion can be edited or ignored. Reviews, scores and decisions always stay with people.</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
