import type { Metadata } from "next";
import { EmailServerPage } from "@/features/chair/components/email-server-page";

export const metadata: Metadata = { title: "Email Server" };

// Any slug is valid (it is matched against the signed-in user's own conferences on the client); one is listed so the route can be prerendered.
export function generateStaticParams() {
  return [{ slug: "your-conference" }];
}

export default async function ChairEmailServer({ params }: PageProps<"/chair/[slug]/settings/email-server">) {
  const { slug } = await params;
  return <EmailServerPage slug={slug} />;
}
