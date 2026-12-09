import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";

/* Which build of the website this server runs (Next writes .next/BUILD_ID at every build). An open page asks every few minutes; a different answer
   than when it loaded means a new version was put on the server, and the page offers to refresh (features/system-status/store.ts). Read at request
   time, never prerendered: a prerendered answer would be the build's own and could never change. */

let build: string | null = null;

export async function GET() {
  await connection();
  build ??= await readFile(join(process.cwd(), ".next", "BUILD_ID"), "utf8").then((s) => s.trim()).catch(() => "development");
  return Response.json({ build }, { headers: { "cache-control": "no-store" } });
}
