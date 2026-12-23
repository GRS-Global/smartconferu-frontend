import { saveBlob } from "@/features/certificates/bulk/export-files";
import { paperNo } from "@/lib/paper-id";
import { getChairService } from "@/services/chair";
import type { ReviewRow, ReviewRowsQuery } from "@/types/chair";
import type { ReviewSection } from "../reviewer/form-schema";
import { reviewSheet, reviewWorkbook } from "./review-export";

/* The reviews as an Excel file: "All reviews & export" on Peer Review (every review) and "Export Excel" on Manage › Reviews (what is filtered or ticked). */

/** Every review row that matches, read from the server a page at a time. */
export async function loadAllReviewRows(slug: string, query: ReviewRowsQuery): Promise<ReviewRow[]> {
  const svc = await getChairService();
  if (!svc.loadReviewRows) throw new Error("Reviews can't be exported here.");
  const rows: ReviewRow[] = [];
  for (let offset = 0; ; offset += 100) {
    const page = await svc.loadReviewRows(slug, query, { offset, limit: 100 });
    rows.push(...page.rows);
    if (page.rows.length < 100 || rows.length >= page.total) return rows;
  }
}

/** Downloads the file, and says what is in it (or that there is nothing to export). */
export async function downloadReviews(rows: ReviewRow[], form: ReviewSection[], acronym: string): Promise<{ saved: boolean; message: string }> {
  const sheet = reviewSheet(rows, form.flatMap((s) => s.fields), paperNo);
  if (!sheet.rows.length) return { saved: false, message: "Nothing to export yet: none of these reviews has been submitted." };
  saveBlob(await reviewWorkbook(sheet), `${acronym || "peer-review"}-reviews.xlsx`);
  const waiting = rows.filter((r) => r.state !== "done").length;
  return { saved: true, message: `Exported ${sheet.rows.length} ${sheet.rows.length === 1 ? "paper" : "papers"}.${waiting ? ` ${waiting} ${waiting === 1 ? "review is" : "reviews are"} not submitted yet and not in the file.` : ""}` };
}
