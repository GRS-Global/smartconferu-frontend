import type { Metadata } from "next";
import { MyCallsPage } from "@/features/smart-cfp/components/my-calls-page";
import { smartCfpFonts } from "../fonts";

export const metadata: Metadata = { title: "My calls — Smart CFP" };

/** The organizer's own published calls with their visitor numbers. (Design preview: the numbers are made up until the backend counts real visits.) */
export default function SmartCfpMyCalls() {
  return <MyCallsPage fontClass={smartCfpFonts} />;
}
