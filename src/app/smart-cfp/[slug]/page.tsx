import type { Metadata } from "next";
import { CfpDetailPage } from "@/features/smart-cfp/components/cfp-detail-page";
import { smartCfpFonts } from "../fonts";

export const metadata: Metadata = { title: "Call for Papers — Smart CFP" };

// Any address is valid (the call is looked up on the client); one is listed so the route can be prerendered.
export function generateStaticParams() {
  return [{ slug: "icaids-2027" }];
}

export default async function SmartCfpDetail({ params }: PageProps<"/smart-cfp/[slug]">) {
  const { slug } = await params;
  return <CfpDetailPage key={slug} slug={slug} fontClass={smartCfpFonts} />;
}
