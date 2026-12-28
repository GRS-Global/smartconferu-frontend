/** The last page this tab had open inside a conference (/author|reviewer|chair/<conference>/…), kept for the tab so the conference's own Updates page can lead back to it.
 *  The conference's own Updates page is not remembered: going "back" must lead to where the work is, not to the notifications again. */
const KEY = "grs_last_conference_page";

export function rememberConferencePage(pathname: string, search = ""): void {
  const m = /^\/(author|reviewer|chair)\/([^/]+)(\/[^/]+)?/.exec(pathname);
  if (!m) return;
  if (m[1] !== "chair" && !m[3]) return; // /author/<name> alone is a public profile, not a conference page
  if (m[3] === "/updates") return;
  try { window.sessionStorage.setItem(KEY, pathname + search); } catch { /* storage off: the page then offers My Conferences */ }
}

/** The remembered page, only when it belongs to this conference and role (a page of another conference is no way "back" from this one). */
export function lastConferencePage(slug: string, role: string): string | null {
  try {
    const page = window.sessionStorage.getItem(KEY);
    return page && page.startsWith(`/${role}/${slug}/`) ? page : null;
  } catch { return null; }
}
