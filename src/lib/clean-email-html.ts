/**
 * The HTML of an email being edited (Email templates, Email Communication) made safe before it goes into the editor box or into the
 * page state: the same short list of formatting tags the server keeps (Backend core/email/email-sanitize.ts), no attributes except a link's
 * address (http, https or mailto). A tag that is not on the list goes and its text stays; scripts, frames, pictures, forms and styles go with
 * their content. Without a browser parser (server rendering) only the escaped text is returned.
 */
const ALLOWED = new Set(["p", "div", "br", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "a", "h1", "h2", "h3", "h4", "blockquote", "span"]);
const DROP_WITH_CONTENT = new Set(["script", "style", "iframe", "object", "embed", "svg", "math", "template", "noscript", "textarea", "title", "head", "select", "option", "applet", "frameset", "noframes", "link", "meta", "form", "base", "img", "video", "audio", "canvas"]);

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A link address a mail may carry, or null. Control characters inside a scheme ("java\tscript:") are ignored by browsers, so they are removed first. */
function safeLink(raw: string): string | null {
  const href = raw.replace(/[\u0000- \u007f-\u009f]+/g, "");
  return /^(https?:\/\/\S+|mailto:\S+)$/i.test(href) ? raw.trim() : null;
}

function copy(node: Node, doc: Document): Node[] {
  if (node.nodeType === Node.TEXT_NODE) return [doc.createTextNode(node.textContent ?? "")];
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (DROP_WITH_CONTENT.has(tag)) return [];
  const kids = [...el.childNodes].flatMap((c) => copy(c, doc));
  if (!ALLOWED.has(tag)) return kids; // the tag goes, its text stays
  const out = doc.createElement(tag);
  if (tag === "a") {
    const href = safeLink(el.getAttribute("href") ?? "");
    if (href === null) return kids; // a link that may not be one: only its text stays
    out.setAttribute("href", href);
    if (el.getAttribute("target") === "_blank") { out.setAttribute("target", "_blank"); out.setAttribute("rel", "noopener noreferrer"); }
  }
  kids.forEach((k) => out.appendChild(k));
  return [out];
}

export function cleanEmailHtml(html: string): string {
  if (typeof DOMParser === "undefined") return escapeText(html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const body = doc.createElement("body");
  [...doc.body.childNodes].flatMap((c) => copy(c, doc)).forEach((n) => body.appendChild(n));
  return body.innerHTML;
}
