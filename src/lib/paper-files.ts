/* The names of the paper files a chair downloads, and downloading several at once as one ZIP.

   Name: <conference>_Paper_<number>.<type>, e.g. "ISBM_2027_Paper_12.pdf" for paper ISBM-12 of "ISBM 2027". A later version adds "_v2" (v3, …),
   so the files of two versions never share a name. Anything that isn't a letter or a digit becomes one "_". */

const tidy = (text: string) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

/** "ISBM-12" → "12"; an id without a number is used as it is. */
const paperNumber = (paperId: string) => /(\d+)\s*$/.exec(paperId)?.[1] ?? (tidy(paperId) || "paper");

/** The file's own type ("pdf", "docx", "doc"), "pdf" when it has none. */
const typeOf = (original: string) => /\.([A-Za-z0-9]{2,5})$/.exec(original.trim())?.[1].toLowerCase() ?? "pdf";

/** The download name of one version of a paper (`version` counts from 1). */
export function paperFileName(conference: string, paperId: string, version: number, original: string): string {
  const base = tidy(conference) || "Conference";
  return `${base}_Paper_${paperNumber(paperId)}${version > 1 ? `_v${version}` : ""}.${typeOf(original)}`;
}

/** The name of a ZIP of papers: "ISBM_2027_Papers.zip". */
export const papersZipName = (conference: string) => `${tidy(conference) || "Conference"}_Papers.zip`;

/** The name a plagiarism report is saved under: the report's own name, always ending in .pdf ("iThenticate" -> "iThenticate.pdf"). */
export const reportFileName = (name: string) => { const base = name.trim().replace(/[\/:*?"<>|]+/g, "_") || "Plagiarism_report"; return /.pdf$/i.test(base) ? base : `${base.replace(/.[A-Za-z0-9]{1,5}$/, "")}.pdf`; };

/** Saves a blob (or a blob address) under a name, through a link the browser clicks itself. */
export function saveAs(data: Blob | string, fileName: string): void {
  const url = typeof data === "string" ? data : URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (typeof data !== "string") setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface PaperToZip { paperId: string; version: number; originalName: string; storagePath: string }

/** One ZIP of the given paper files (read through `read`, which returns a file's bytes). Two entries never share a name. Resolves to the ZIP and what could not be read. */
export async function zipPapers(conference: string, papers: PaperToZip[], read: (storagePath: string) => Promise<Blob>): Promise<{ zip: Blob; failed: string[] }> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const used = new Set<string>();
  const failed: string[] = [];
  // A few at a time, so a big selection doesn't open dozens of requests at once.
  const queue = [...papers];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      try {
        const bytes = await read(item.storagePath);
        let name = paperFileName(conference, item.paperId, item.version, item.originalName);
        for (let n = 2; used.has(name.toLowerCase()); n++) name = name.replace(/(\.[A-Za-z0-9]+)$/, `_${n}$1`);
        used.add(name.toLowerCase());
        zip.file(name, bytes);
      } catch {
        failed.push(item.paperId);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, papers.length) }, worker));
  return { zip: await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), failed };
}
