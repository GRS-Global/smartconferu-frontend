import type { Metadata } from "next";
import { PostCfpPage } from "@/features/smart-cfp/components/post-cfp-page";
import { smartCfpFonts } from "../fonts";

export const metadata: Metadata = { title: "Post a Call for Papers — Smart CFP" };

/** Post a CFP with AI. (Design preview: the AI step is simulated until the backend is wired in.) */
export default function SmartCfpPost() {
  return <PostCfpPage fontClass={smartCfpFonts} />;
}
