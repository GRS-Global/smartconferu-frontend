import type { Metadata } from "next";
import { CallPageRoute } from "@/features/smart-cfp/components/call-page";
import { smartCfpFonts } from "../fonts";

export const metadata: Metadata = { title: "Call for Papers — Smart CFP" };

// Any address is valid (the call is looked up on the client); one is listed so the route can be prerendered.
export function generateStaticParams() {
  return [{ slug: "icaids-2027" }];
}

export default async function SmartCfpDetail({ params }: PageProps<"/smart-cfp/[slug]">) {
  const { slug } = await params;
  return <CallPageRoute key={slug} slug={slug} fontClass={smartCfpFonts} />;
}
