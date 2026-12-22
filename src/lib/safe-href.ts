/**
 * A web address that is safe to put in a link's href: only http(s). A `javascript:` / `data:` address (an old value
 * saved before the server checked them) gives null, and the caller shows plain text instead of a link.
 * A bare "example.org/me" gets https://.
 */
export function safeHref(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (/^https?:\/\/\S+$/i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) && !/^[^/\s]+\.[^/\s]+:\d+/.test(v)) return null;
  return /\s/.test(v) ? null : `https://${v}`;
}
