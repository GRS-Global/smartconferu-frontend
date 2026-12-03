/* The standard Plagiarism Check "revision required" email, as plain text for the Send Email dialog. The same words as the server's
   (Backend src/modules/submissions/screening/plagiarism-notice.ts): the same format for every conference; what changes is the data and
   which findings the paper has (similarity over its limit, AI-paraphrased content over its limit, or both in one email). */

export interface PlagiarismDraftContext {
  /** The percentages read from the reports (null: not read / printed as "*%"). */
  similarity: number | null;
  ai: number | null;
  /** The conference's limits (Screening settings). */
  similarityLimit: number;
  aiLimit: number;
  /** The conference's time zone as saved ("London | GMT +00:00"), its contact e-mail, and where it is. */
  timezone: string;
  contactEmail: string;
  city: string;
  country: string;
}

export type PlagiarismIssue = "similarity" | "ai";

export function plagiarismIssues(c: Pick<PlagiarismDraftContext, "similarity" | "ai" | "similarityLimit" | "aiLimit">): PlagiarismIssue[] {
  const out: PlagiarismIssue[] = [];
  if (c.similarity != null && c.similarity > c.similarityLimit) out.push("similarity");
  if (c.ai != null && c.ai > c.aiLimit) out.push("ai");
  return out;
}

const CHECK_WITH_TOOL = "we strongly recommend checking the revised paper using a recognized plagiarism-detection tool such as iThenticate or Turnitin before sending it to us.";

export interface PlagiarismWording { kind: string; findings: string[]; closingRequest: string; reportNote: string; thanks: string }

/** Which email of the request: the first, Reminder 1, Reminder 2 (the last day), or the chair's Last chance after the deadline. */
export type PlagiarismStep = "main" | "reminder" | "last" | "final";

/** The wording of one email of the request (the server's, word for word): the reminders and the last chance keep the first email's format. */
export function plagiarismWording(c: PlagiarismDraftContext, step: PlagiarismStep = "main"): PlagiarismWording {
  const first = mainWording(c);
  if (step === "main") return first;
  const issues = plagiarismIssues(c);
  const sim = issues.includes("similarity"); const ai = issues.includes("ai");
  const status: string[] = [];
  if (sim) status.push(`As communicated earlier, the overall similarity in your manuscript is approximately ${c.similarity}%, against the conference requirement of within ${c.similarityLimit}%.`);
  if (ai) status.push(`As communicated earlier, the AI-paraphrased content in your manuscript is ${c.ai}%, against the conference requirement of not more than ${c.aiLimit}%.`);
  if (!sim && !ai) status.push("As communicated earlier, your manuscript contains a level of similarity or AI-paraphrased content that is higher than the conference accepts.");
  const todo = sim && ai
    ? "Please revise the manuscript carefully, reduce the similarity and rewrite the affected sections so that it reflects your own original academic writing."
    : ai ? "Please revise the affected sections so that the manuscript reflects your own original academic writing."
      : sim ? "Please revise the manuscript carefully and reduce the similarity." : "Please revise the manuscript carefully.";
  const intro = {
    reminder: "This is a gentle reminder that we are still awaiting the revised version of your manuscript.",
    last: "This is a final reminder: today is the last day to submit the revised version of your manuscript.",
    final: "The deadline for the revised version of your manuscript has passed. We would still like to keep your paper with us, so we are giving you one last chance.",
  }[step];
  const closing = {
    reminder: "Kindly submit the revised version within the specified deadline to avoid any delay in further processing.",
    last: "If the revised version does not reach us today, the processing of your paper may be delayed. If you need a little more time, please reply to this email and let us know.",
    final: "Please submit the revised version by the new deadline above. If we do not receive it by then, we will not be able to take your paper further.",
  }[step];
  const report = sim && ai ? "the plagiarism/similarity and AI reports have" : ai ? "the relevant report has" : "the plagiarism/similarity report has";
  return {
    kind: first.kind,
    findings: [intro, ...status, `${todo} We recommend checking the revised paper using a recognized plagiarism-detection tool such as iThenticate or Turnitin before sending it to us.`],
    closingRequest: closing,
    reportNote: `For your convenience, ${report} been attached to this email again.`,
    thanks: step === "final" ? "Thank you for your understanding and cooperation." : "Thank you for your prompt attention and cooperation.",
  };
}

function mainWording(c: PlagiarismDraftContext): PlagiarismWording {
  const issues = plagiarismIssues(c);
  const sim = issues.includes("similarity"); const ai = issues.includes("ai");
  const simSentence = `As per the conference requirements, the overall similarity should generally be within ${c.similarityLimit}%. However, the current similarity level in your manuscript is approximately ${c.similarity}%, which exceeds the permitted range.`;
  const aiSentence = `According to our conference requirements, the AI-paraphrased content should not exceed ${c.aiLimit}%. The current report indicates ${c.ai}% AI-paraphrased content, which suggests that a substantial portion of the manuscript may have been modified using an AI-based paraphrasing or word-spinning tool.`;
  if (sim && ai) {
    return {
      kind: "Similarity & AI",
      findings: [
        "During the final review and quality assessment of your manuscript, we identified a higher-than-acceptable level of similarity, as well as a significantly high level of AI-paraphrased content, in the submitted paper.",
        simSentence, aiSentence,
        `We therefore request you to revise the manuscript carefully, reduce the similarity and rewrite the affected sections so that the manuscript reflects your own original academic writing, before resubmission. For an accurate assessment, ${CHECK_WITH_TOOL}`,
      ],
      closingRequest: "Kindly ensure that the revised version meets the required similarity and AI-content criteria and is submitted within the specified deadline to avoid any delay in further processing.",
      reportNote: "For your reference, the plagiarism/similarity and AI reports have been attached to this email.",
      thanks: "Thank you for your prompt attention and cooperation.",
    };
  }
  if (ai) {
    return {
      kind: "AI",
      findings: [
        "As part of the final quality assessment of your manuscript, we identified a significantly high level of AI-paraphrased content in the submitted paper.",
        aiSentence,
        "Kindly revise the affected sections and ensure that the manuscript reflects your own original academic writing before resubmission. We also recommend checking the revised manuscript using a standard plagiarism-checking tool such as iThenticate or Turnitin before submitting it to us.",
      ],
      closingRequest: "We request you to strictly follow the deadline and ensure that the revised manuscript meets the required standards before submission.",
      reportNote: "For your reference, the relevant report has been attached to this email.",
      thanks: "Thank you for your prompt cooperation.",
    };
  }
  if (sim) {
    return {
      kind: "Similarity",
      findings: [
        "During the final review and quality assessment of your manuscript, we identified a higher-than-acceptable level of similarity in the submitted paper.",
        simSentence,
        `We therefore request you to revise the manuscript carefully and reduce the similarity before resubmission. For an accurate assessment, ${CHECK_WITH_TOOL}`,
      ],
      closingRequest: "Kindly ensure that the revised version meets the required similarity criteria and is submitted within the specified deadline to avoid any delay in further processing.",
      reportNote: "For your reference, the plagiarism/similarity report has been attached to this email.",
      thanks: "Thank you for your prompt attention and cooperation.",
    };
  }
  return {
    kind: "Plagiarism",
    findings: [
      "During the final review and quality assessment of your manuscript, we identified a level of similarity or AI-paraphrased content that is higher than the conference accepts.",
      `We therefore request you to revise the manuscript carefully before resubmission. For an accurate assessment, ${CHECK_WITH_TOOL}`,
    ],
    closingRequest: "Kindly ensure that the revised version meets the required criteria and is submitted within the specified deadline to avoid any delay in further processing.",
    reportNote: "For your reference, the plagiarism/similarity report has been attached to this email.",
    thanks: "Thank you for your prompt attention and cooperation.",
  };
}

/** "10 February 2027, 11:59:59 PM London time": the day to the end of that day, in the conference's time zone ("" without a day). */
export function longDeadline(dayIso: string, timezone: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(dayIso)) return "";
  const date = new Date(`${dayIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  const label = timezone.split("|")[0].trim();
  const when = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `${when}, 11:59:59 PM${label ? ` ${label} time` : ""}`;
}

/** The whole email as the dialog's draft: its subject and its plain-text message. */
export function composePlagiarismDraft(i: { acronym: string; paperId: string; dueIso: string; confName: string; ctx: PlagiarismDraftContext; step?: PlagiarismStep }): { subject: string; body: string } {
  const step = i.step ?? "main";
  const w = plagiarismWording(i.ctx, step);
  const deadline = longDeadline(i.dueIso, i.ctx.timezone) || "the date on your submission page";
  const contact = i.ctx.contactEmail.trim();
  const submitLine = contact ? `The revised manuscript must be submitted only to ${contact}.` : "The revised manuscript must be uploaded only from your submission page.";
  const place = [i.ctx.city, i.ctx.country].filter(Boolean).join(", ") || i.confName;
  const body = [
    "Dear Author,", "",
    `Greetings from Team ${i.acronym}!`, "",
    ...w.findings.flatMap((p) => [p, ""]),
    "Please follow the resubmission requirements below:",
    `• Revised Paper Deadline: ${deadline}`,
    "• Please include the Paper ID in the revised file name.",
    `• ${submitLine}`, "",
    w.closingRequest, "",
    w.reportNote, "",
    w.thanks, "",
    "--", "Best Regards,", `Team ${i.acronym},`, place,
  ].join("\n");
  const lead = { main: "", reminder: "Reminder: ", last: "Last Day: ", final: "Last Chance: " }[step];
  return { subject: `${lead}${w.kind} - ${i.acronym} | Notification for Paper Id – ${i.paperId}`, body };
}

/** The dialog's context from what the page has: the version's report figures, the screening criteria and the conference's details. */
export function plagiarismContextOf(
  report: { similarity?: number | null; ai?: number | null } | undefined,
  criteria: { similarityLimit: number; aiLimit: number },
  info: { timezone: string; contactEmail: string; city: string; country: string } | null,
): PlagiarismDraftContext {
  return {
    similarity: report?.similarity ?? null, ai: report?.ai ?? null,
    similarityLimit: criteria.similarityLimit, aiLimit: criteria.aiLimit,
    timezone: info?.timezone ?? "", contactEmail: info?.contactEmail ?? "", city: info?.city ?? "", country: info?.country ?? "",
  };
}
