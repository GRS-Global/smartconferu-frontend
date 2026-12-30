import type { ReactNode } from "react";
import { G } from "./glossary";

/** Small recreations of the real screens, with the app's own words. All names and numbers are sample data. */
const st = (i: number) => ({ "--i": i }) as React.CSSProperties;

function Frame({ route, title, children }: { route: string; title: string; children: ReactNode }) {
  return (
    <div className="smk" role="group" aria-label={`Sample of the ${title} screen`}>
      <div className="sm-bar"><i /><i /><i /><span className="sm-url">{route}</span><span className="sm-tag">Sample data</span></div>
      <div className="sm-body">{children}</div>
    </div>
  );
}
const Chip = ({ c = "grey", children, i = 0 }: { c?: string; children: ReactNode; i?: number }) => <span className={`chip ${c}`} style={st(i)}><G>{children}</G></span>;
const Btn = ({ children, pri = false }: { children: ReactNode; pri?: boolean }) => <span className={`sm-btn ${pri ? "pri" : ""}`}>{children}</span>;

function SubmitMock() {
  const steps = ["Reading your PDF", "Understanding the paper", "Filling the form"];
  return (
    <Frame route="/submit/<conference>" title="New Submission">
      <div className="sm-drop sm-in" style={st(0)}><b>paper-final.pdf</b><span><G>Smart Fill</G></span></div>
      <div className="sm-steps">{steps.map((s, i) => <span key={s} className="sm-step sm-in" style={st(i + 1)}><i style={{ animationDelay: `${0.9 + i * 0.7}s` }} />{s}</span>)}</div>
      <div className="sm-field sm-in" style={st(4)}><label>Title</label><div className="sm-type" style={{ "--w": "78%", animationDelay: "1.8s" } as React.CSSProperties}>Federated learning for rural clinics</div></div>
      <div className="sm-field sm-in" style={st(5)}><label>Abstract</label><div className="sm-lines"><i style={{ width: "96%" }} /><i style={{ width: "88%" }} /><i style={{ width: "54%" }} /></div></div>
      <div className="sm-row sm-in" style={st(6)}><span className="sm-check on">✓</span>Corresponding author</div>
      <div className="sm-actions sm-in" style={st(7)}><Btn pri>Submit</Btn></div>
    </Frame>
  );
}

const Sw = ({ on }: { on: boolean }) => <span className={`sm-sw ${on ? "on" : ""}`}><i /></span>;

function InitialMock() {
  const rows: [string, string, boolean, boolean, string, string, string, string][] = [
    ["#41", "Federated learning for rural clinics", true, true, "Double column", "12 pages", "Check Cleared", "ok"],
    ["#38", "Graph methods for fraud signals", false, true, "Single column", "9 pages", "Revision", "amber"],
    ["#36", "Low-resource speech models", true, false, "Single column", "11 pages", "Hold", "grey"],
  ];
  return (
    <Frame route="/chair/<conference>/initial-check" title="Initial Check">
      <div className="sm-table">
        <div className="sm-th"><span>ID</span><span>Title</span><span>PDF Editable</span><span>English</span><span>Paper Layout</span><span>Page Count</span><span>Decision</span></div>
        {rows.map(([id, t, e, en, l, p, d, c], i) => (
          <div key={id} className="sm-tr sm-in" style={st(i + 1)}><b>{id}</b><span className="sm-t">{t}</span><Sw on={e} /><Sw on={en} /><span>{l}</span><span>{p}</span><Chip c={c} i={i}>{d}</Chip></div>
        ))}
      </div>
      <div className="sm-actions sm-in" style={st(5)}><Btn pri>Send Email</Btn></div>
    </Frame>
  );
}

function PlagMock() {
  const rows: [string, string, string, string, string, string][] = [
    ["#41", "Federated learning for rural clinics", "8%", "3%", "Plag Cleared", "ok"],
    ["#35", "Energy-aware scheduling", "27%", "5%", "Revision", "amber"],
    ["#33", "Citation networks at scale", "—", "—", "In iThenticate", "teal"],
  ];
  return (
    <Frame route="/chair/<conference>/plagiarism" title="Plagiarism Check">
      <div className="sm-tabs sm-in" style={st(0)}><Chip c="teal">Ready to send</Chip><Chip c="amber">In iThenticate</Chip><Chip c="ok">Report added</Chip></div>
      <div className="sm-table">
        <div className="sm-th sm-th4"><span>ID</span><span>Title</span><span>Similarity %</span><span>AI %</span><span>Decision</span></div>
        {rows.map(([id, t, a, b, d, c], i) => (
          <div key={id} className="sm-tr sm-tr4 sm-in" style={st(i + 1)}><b>{id}</b><span className="sm-t">{t}</span><span className={parseInt(a) > 20 ? "sm-no" : ""}>{a}</span><span>{b}</span><Chip c={c}>{d}</Chip></div>
        ))}
      </div>
    </Frame>
  );
}

function AssignMock() {
  return (
    <Frame route="/chair/<conference>/peer-review" title="Peer Review">
      <div className="sm-tabs sm-in" style={st(0)}><Chip c="amber">Needs reviewers</Chip><Chip c="teal">Waiting on reviewers</Chip><Chip c="ok">Needs my decision</Chip><Chip>Reviewed</Chip></div>
      <div className="sm-card sm-in" style={st(1)}>
        <div className="sm-card-h"><b>#29 Explainable triage for ERs</b><Chip c="amber">Needs reviewers</Chip></div>
        <div className="sm-rv sm-in" style={st(2)}><i className="sm-av a" />A. Rao<span className="sm-sp" /><Btn>Assign</Btn></div>
        <div className="sm-rv sm-in" style={st(3)}><i className="sm-av b" />M. Chen<span className="sm-sp" /><Btn>Assign</Btn></div>
        <div className="sm-rv dim sm-in" style={st(4)}><i className="sm-av c" />S. Iyer<span className="sm-sp" /><Chip c="coral">⚠ Conflict of interest</Chip></div>
      </div>
      <div className="sm-actions sm-in" style={st(5)}><span className="sm-note">Picked by the lightest workload. <G>Conflicts of interest</G> are never picked.</span><Btn>Add reviewers</Btn><Btn pri><G>Auto-assign</G></Btn></div>
    </Frame>
  );
}

function RespondMock() {
  return (
    <Frame route="/reviewer/<conference>/reviews" title="Review invitation">
      <div className="sm-dialog sm-in" style={st(0)}>
        <div className="sm-dh"><b>Accept this paper?</b></div>
        <div className="sm-p sm-in" style={st(1)}><b>Explainable triage for ERs</b><small className="sm-note">Double-blind — author names are hidden</small></div>
        <div className="sm-row sm-in" style={st(2)}><span className="sm-check on">✓</span>I have no <G>conflict of interest</G> with this paper</div>
        <div className="sm-actions sm-in" style={st(3)}><Btn>Cancel</Btn><Btn pri>Accept &amp; start reviewing</Btn></div>
      </div>
    </Frame>
  );
}

function ReviewMock() {
  return (
    <Frame route="/reviewer/<conference>/review/<paper>" title="Review form">
      <div className="sm-split">
        <div className="sm-pdf sm-in" style={st(0)}><span className="sm-tag2">Paper</span><div className="sm-lines"><i style={{ width: "100%" }} /><i style={{ width: "94%" }} /><i style={{ width: "98%" }} /><i style={{ width: "70%" }} /><i style={{ width: "96%" }} /><i style={{ width: "88%" }} /></div></div>
        <div className="sm-form">
          <div className="sm-field sm-in" style={st(1)}><label>Review of the submission <em>*</em></label><div className="sm-ta"><div className="sm-type" style={{ "--w": "100%", animationDelay: "1s" } as React.CSSProperties}>Clear method, but the dataset is small.</div></div><span className="sm-assist"><G>Polish with Smart Assist</G></span></div>
          {["Originality", "Technical quality", "Clarity & presentation"].map((l, i) => <div key={l} className="sm-score sm-in" style={st(i + 2)}><span>{l}</span><span className="sm-dots">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= 4 - (i % 2) ? "on" : ""} />)}</span></div>)}
          <div className="sm-actions sm-in" style={st(5)}><span className="sm-note">Draft saved</span><Btn pri>Submit review</Btn></div>
        </div>
      </div>
    </Frame>
  );
}

function DecideMock() {
  return (
    <Frame route="/chair/<conference>/peer-review" title="Peer Review decisions">
      <div className="sm-card sm-in" style={st(0)}>
        <div className="sm-card-h"><b>#25 Bias audits in hiring models</b><Chip c="ok">Ready to decide</Chip></div>
      </div>
      <div className="sm-decs sm-in" style={st(1)}>{[["Accept", "ok"], ["Revision", "amber"], ["Waitlist", "teal"], ["Reject", "coral"]].map(([d, c], i) => <span key={d} className={`sm-dec ${c} ${i === 0 ? "pick" : ""}`}>{d}</span>)}</div>
      <div className="sm-flow sm-in" style={st(2)}><Btn>Record decision</Btn><span className="sm-arr">→</span><Chip c="ok">Decision saved</Chip><span className="sm-arr">→</span><Btn pri>Notify authors</Btn></div>
    </Frame>
  );
}

function ReviseMock() {
  const steps: [string, string][] = [["Round 1", "grey"], ["Revision", "amber"], ["V2", "teal"], ["Initial Check", "ok"], ["Start round", "ok"], ["Round 2", "ok"]];
  return (
    <Frame route="/chair/<conference>/peer-review" title="Review rounds">
      <div className="sm-time">{steps.map(([a, c], i) => <div key={a} className="sm-tl sm-in" style={st(i)}><i className={c} /><div><b><G>{a}</G></b></div></div>)}</div>
    </Frame>
  );
}

function RegisterMock() {
  const rows: [string, string, string, string, string, string, string][] = [
    ["A. Rao", "12 Nov", "Physical", "Paid", "€300", "Receipt", "Edit registration"],
    ["M. Chen", "—", "Virtual", "Not paid", "—", "—", "Record registration"],
    ["S. Iyer", "14 Nov", "Virtual", "Waived", "—", "—", "Edit registration"],
  ];
  return (
    <Frame route="/chair/<conference>/registration" title="Registration">
      <div className="sm-table">
        <div className="sm-th sm-th7"><span>Author</span><span>Registered on</span><span>Attends</span><span>Payment</span><span>Amount</span><span>Receipt</span><span>Actions</span></div>
        {rows.map(([a, d, at, p, am, r, act], i) => (
          <div key={a} className="sm-tr sm-tr7 sm-in" style={st(i)}><b>{a}</b><span>{d}</span><span>{at}</span><Chip c={p === "Paid" ? "ok" : p === "Waived" ? "teal" : "amber"}>{p}</Chip><span>{am}</span><span className="sm-link">{r}</span><span className="sm-link">{act}</span></div>
        ))}
      </div>
    </Frame>
  );
}

export function StepMock({ id }: { id: string }) {
  switch (id) {
    case "submit": return <SubmitMock />;
    case "initial": return <InitialMock />;
    case "plag": return <PlagMock />;
    case "assign": return <AssignMock />;
    case "respond": return <RespondMock />;
    case "review": return <ReviewMock />;
    case "decide": return <DecideMock />;
    case "revise": return <ReviseMock />;
    case "register": return <RegisterMock />;
    default: return null;
  }
}
