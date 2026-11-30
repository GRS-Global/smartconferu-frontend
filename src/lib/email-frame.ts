/* The frame around every email the platform sends: the conference's name (when there is one), the email's title and the message.
   No logo, no platform name, no sign-off and no footer links (see docs/EMAIL_BRANDING_REMOVED.md). It mirrors the server's frame
   (Backend/src/core/email/email-render.ts frameEmail), used here to show a stored email as it was sent. Inline styles and literal hex
   on purpose: this is email HTML, which cannot use the app's CSS variables. */

const FONT = "Arial,Helvetica,sans-serif";
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ESCAPES[c]);

interface FrameOptions { conferenceName?: string; conferenceAcronym?: string; title?: string }

/** The frame around `bodyHtml` — the email's own HTML, as stored when it was sent. */
export function frameEmailHtml(bodyHtml: string, opts: FrameOptions = {}): string {
  const conf = opts.conferenceAcronym || opts.conferenceName || "";
  const head = conf ? `<div style="padding:22px 36px 0;font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#6B7280;">${esc(conf)}</div>` : "";
  return `<div style="border:1px solid #E5E7EB;border-radius:10px;overflow:hidden;background:#FFFFFF;">`
    + head
    + `<div style="padding:18px 36px 34px;font-family:${FONT};font-size:14px;line-height:1.6;color:#111827;">`
    + (opts.title ? `<h2 style="margin:0 0 16px;font-size:22px;line-height:1.25;color:#111827;">${esc(opts.title)}</h2>` : "")
    + String(bodyHtml || "")
    + `</div>`
    + `</div>`;
}
