import type { Metadata } from "next";
import { ReceiptDesignerPage } from "@/features/registration/receipt-designer-page";

export const metadata: Metadata = { title: "Receipt design" };

// Any slug and design id are valid (they are looked up on the client); one of each is listed so the route can be prerendered.
export function generateStaticParams() {
  return [{ slug: "your-conference", design: "your-design" }];
}

export default async function ChairReceiptDesigner({ params }: PageProps<"/chair/[slug]/registration/designs/[design]">) {
  const { slug, design } = await params;
  return <ReceiptDesignerPage slug={slug} designId={design} />;
}
