// Where the spotlight popover goes (the prototype's setup-tour/placement.js). `prefer: "side"` (sidebar items): beside the target, right then left, else
// under / over it. `prefer: "vertical"` (form fields, often as wide as the page): under it, then over it, so the popover never sits on the label or the
// input, else beside, else centred. `inset` is the height of any sticky bar stuck to the top of the screen; the popover never goes under it.
export const PAD = 6; // spotlight breathing room around the target
const GAP = 16; // popover distance from the target
const POP_W = 360;
const EDGE = 12; // keep this far from the viewport edge
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

export interface Box { left: number; top: number; right: number; bottom: number; width: number; height: number }
export interface Placement { left: number; top: number; width: number; side: "right" | "left" | "below" | "above" | "center" }

/** How much of the popover (at left/top, w wide, popH high) lies over the page's own buttons and fields (`avoid`). */
function coveredArea(left: number, top: number, w: number, popH: number, avoid: Box[]): number {
  let sum = 0;
  for (const b of avoid) {
    const ox = Math.min(left + w, b.right) - Math.max(left, b.left), oy = Math.min(top + popH, b.bottom) - Math.max(top, b.top);
    if (ox > 0 && oy > 0) sum += ox * oy;
  }
  return sum;
}

export function placePopover(rect: Box | null, vw: number, vh: number, popH: number, { prefer = "side", inset = 0, avoid = [], field = null }: { prefer?: "side" | "vertical"; inset?: number; /** The page's buttons and fields: the popover goes where it covers the fewest of them, so every option stays clickable. */ avoid?: Box[]; /** The field the step waits for: the card goes over it only when there is no other way. */ field?: Box | null } = {}): Placement {
  const w = Math.min(POP_W, vw - EDGE * 2);
  const top0 = inset + EDGE; // highest the popover may start
  const centred: Placement = { left: Math.round((vw - w) / 2), top: Math.round(clamp((vh - popH) / 2, top0, Math.max(top0, vh - popH - EDGE))), width: w, side: "center" };
  if (!rect) return centred;
  const midY = clamp(rect.top + rect.height / 2 - popH / 2, top0, Math.max(top0, vh - popH - EDGE));
  const midX = clamp(rect.left + rect.width / 2 - w / 2, EDGE, vw - w - EDGE);
  const spots: Record<string, () => { left: number; top: number; side: Placement["side"] } | false> = {
    right: () => rect.right + PAD + GAP + w <= vw - EDGE && { left: rect.right + PAD + GAP, top: midY, side: "right" },
    left: () => rect.left - PAD - GAP - w >= EDGE && { left: rect.left - PAD - GAP - w, top: midY, side: "left" },
    below: () => rect.bottom + PAD + GAP + popH <= vh - EDGE && { left: midX, top: rect.bottom + PAD + GAP, side: "below" },
    above: () => rect.top - PAD - GAP - popH >= top0 && { left: midX, top: rect.top - PAD - GAP - popH, side: "above" },
  };
  const order = prefer === "vertical" ? ["below", "above", "right", "left"] : ["right", "left", "below", "above"];
  const options: Array<{ left: number; top: number; side: Placement["side"] }> = [];
  for (const k of order) {
    const p = spots[k]();
    if (p) options.push(p);
  }
  // Last resorts when a side would sit on a field: a corner of the screen (no arrow; the spotlight still shows what the step is about).
  const farRight = vw - w - EDGE, bottom = Math.max(top0, vh - popH - EDGE);
  for (const [left, top] of [[farRight, bottom], [EDGE, bottom], [farRight, top0], [EDGE, top0], [centred.left, centred.top]]) options.push({ left, top, side: "center" });
  // The first spot that covers nothing wins (so with no fields in the way the order above decides, as before); else the one covering the least. A card on top of
  // the highlighted section hides what the step is about, so that counts three times as much as covering other fields. The centre of the screen is the last choice.
  const onTarget = (o: { left: number; top: number }) => coveredArea(o.left, o.top, w, popH, [rect]) * 3 + (field ? coveredArea(o.left, o.top, w, popH, [field]) * 20 : 0);
  let best = options[0], bestCover = Infinity;
  for (const o of options) {
    const c = (avoid.length ? coveredArea(o.left, o.top, w, popH, avoid) : 0) + onTarget(o);
    if (c === 0) { best = o; break; }
    if (c < bestCover) { best = o; bestCover = c; }
  }
  return { left: Math.round(best.left), top: Math.round(best.top), width: w, side: best.side };
}
