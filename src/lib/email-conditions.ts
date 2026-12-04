/* Optional parts of an email template: `{{#if similarity_over}} … {{else}} … {{/if}}` (nestable). The same rules as the backend's
   applyConditions / conditionProblem (core/email/email-render.ts), so a preview shows exactly the parts the real email keeps. */

/** Is a condition on? A value that is there and not "0", "false" or "no". */
export const conditionHolds = (value: unknown): boolean => {
  const v = String(value ?? "").trim().toLowerCase();
  return v !== "" && v !== "0" && v !== "false" && v !== "no";
};

const MARKER = String.raw`{{\s*(?:#if\s+\w+|else|\/if)\s*}}`;
const MARKER_PARAGRAPH = new RegExp(String.raw`<(p|div)(?:\s[^>]*)?>\s*(${MARKER})\s*(?:<br\s*\/?>)?\s*<\/\1>`, "gi");
const INNERMOST_IF = /{{\s*#if\s+(\w+)\s*}}((?:(?!{{\s*#if\b)[\s\S])*?){{\s*\/if\s*}}/i;
const ELSE = /{{\s*else\s*}}/i;

/** Keeps the parts whose condition is on; markers left unpaired are dropped; in HTML, paragraphs left empty go too. */
export function applyConditions(text: string, values: Record<string, unknown>, html: boolean): string {
  let out = String(text || "");
  if (!/{{\s*(?:#if\b|else\s*}}|\/if\s*}})/i.test(out)) return out;
  if (html) out = out.replace(MARKER_PARAGRAPH, "$2");
  for (let guard = 0; guard < 500; guard++) {
    const m = INNERMOST_IF.exec(out);
    if (!m) break;
    const [whole, name, inner] = m;
    const split = ELSE.exec(inner);
    const yes = split ? inner.slice(0, split.index) : inner;
    const no = split ? inner.slice(split.index + split[0].length) : "";
    out = out.slice(0, m.index) + (conditionHolds(values[name]) ? yes : no) + out.slice(m.index + whole.length);
  }
  out = out.replace(new RegExp(MARKER, "gi"), "");
  if (html) out = out.replace(/<(p|div|li)(?:\s[^>]*)?>\s*<\/\1>/gi, "");
  return out;
}

/** What is wrong with a template's {{#if …}} parts, or null when they are well formed. */
export function conditionProblem(text: string): string | null {
  const stack: Array<{ name: string; elses: number }> = [];
  for (const raw of String(text || "").match(/{{\s*(?:#if(?:\s+\w*)?|else|\/if)\s*}}/gi) ?? []) {
    const t = raw.replace(/[{}\s]/g, "").toLowerCase();
    if (t.startsWith("#if")) {
      const name = raw.replace(/^{{\s*#if\s*|\s*}}$/gi, "");
      if (!/^\w+$/.test(name)) return "Each {{#if …}} needs the name of a condition, e.g. {{#if ai_over}}.";
      stack.push({ name, elses: 0 });
    } else if (t === "else") {
      const top = stack.at(-1);
      if (!top) return "{{else}} is only allowed between {{#if …}} and {{/if}}.";
      if (++top.elses > 1) return `{{#if ${top.name}}} has more than one {{else}}.`;
    } else if (!stack.pop()) {
      return "There is a {{/if}} without its {{#if …}}.";
    }
  }
  const open = stack.at(-1);
  return open ? `{{#if ${open.name}}} needs a matching {{/if}}.` : null;
}

/** The condition names a template tests. */
export const conditionsUsed = (text: string): string[] => [...new Set([...String(text || "").matchAll(/{{\s*#if\s+(\w+)\s*}}/gi)].map((m) => m[1]))];
