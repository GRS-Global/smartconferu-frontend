import type { Metadata } from "next";
import { DirectoryPage } from "@/features/smart-cfp/components/directory-page";
import { smartCfpFonts } from "./fonts";

export const metadata: Metadata = { title: "Smart CFP — Calls for Papers" };

/** Smart CFP: the public directory of open Calls for Papers. Open to everyone. (Design preview: sample data for now.) */
export default function SmartCfpPage() {
  return <DirectoryPage fontClass={smartCfpFonts} />;
}
