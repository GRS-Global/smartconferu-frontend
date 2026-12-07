import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Orientation } from "../data";
import type { PaperSpec } from "../paper";
import type { StudioDoc } from "./model";

/**
 * What the design studio needs to edit something other than a certificate (a payment receipt): its fields and sample values, its
 * templates, the picture slots it can place, and how it saves. Without a profile the studio edits a certificate, as it always has.
 */
export interface StudioProfile {
  /** "Receipt": used in the studio's wording. */
  noun: string;
  name: string;
  onRename(name: string): void;
  /** Called a moment after each change (the studio's autosave), and at once when the studio closes with a change not sent yet. Resolves
   *  false when the save failed (the studio then keeps saying it is saving). */
  onSave(doc: StudioDoc): Promise<boolean> | void;
  /** "All designs" and where it goes. */
  backLabel: string;
  onBack(): void;
  /** The sample values the page is drawn with while editing (picture slots included, under their `slot:<name>` keys). */
  values: Record<string, string>;
  fields: Array<{ group: string; fields: Array<{ token: string; label: string }> }>;
  /** Asked for, but with no data behind them (shown so nobody looks for them). */
  unavailable?: Array<{ label: string; why: string }>;
  /** Conditions an element can be drawn under (receipts: "Only when the payment has tax"): `key` is a value that is empty when the
   *  condition is not met. */
  conditions?: Array<{ key: string; label: string; note: string }>;
  /** Pictures decided when the page is drawn (the payment's signature, the logos). */
  slots: Array<{ src: string; label: string; note: string }>;
  templates: Array<{ key: string; name: string; blurb: string; build(paper: PaperSpec, orientation: Orientation): StudioDoc }>;
  templateKey: string;
  onTemplate(key: string): void;
  /** The conference's database id (its picture library). */
  conferenceDbId: string;
  /** Downloads the page as a PDF with the sample values. */
  download?(doc: StudioDoc): Promise<void>;
  /** The last save failed. */
  error?: string;
  /** Shown in the studio's top bar after the save status (receipts: whether this design is the one in use). */
  toolbarExtra?: ReactNode;
  /** Extra tabs in the studio's tool rail (receipts: Signature, Organiser), after Design. */
  tabs?: Array<{ key: string; label: string; icon: LucideIcon; render(api: StudioTabApi): ReactNode }>;
}

/** What a profile's tab can do on the page. */
export interface StudioTabApi {
  /** Places a picture (a slot such as `slot:signature`) on the page. */
  addPicture(src: string, name: string): Promise<void>;
  /** Whether the page already shows this picture (a slot) somewhere. */
  hasPicture(src: string): boolean;
}
