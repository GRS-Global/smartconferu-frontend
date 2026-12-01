import type { Metadata } from "next";
import { PublicReceiptPage } from "@/features/registration/public-receipt-page";

export const metadata: Metadata = { title: "Payment receipt" };

// The link in a receipt email opens this page (no sign-in). Any key is valid (it is looked up on the client); one is listed so the route can be prerendered.
export function generateStaticParams() {
  return [{ token: "RECEIPT-KEY" }];
}

export default async function Receipt({ params }: PageProps<"/receipt/[token]">) {
  const { token } = await params;
  return <PublicReceiptPage token={decodeURIComponent(token)} />;
}
