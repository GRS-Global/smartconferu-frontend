import type { Metadata } from "next";
import { PublicProfilePage } from "@/features/profile/components/public-profile-page";

export const metadata: Metadata = { title: "Author profile" };

// Any slug is valid (the profile is looked up on the client); one is listed so the route can be prerendered. This page is outside the
// signed-in app shell on purpose: a signed-out visitor, a QR code or a shared link opens it directly. (The conference pages under
// /author/<conference>/… stay in the signed-in app.)
export function generateStaticParams() {
  return [{ slug: "your-name" }];
}

export default async function AuthorProfile({ params }: PageProps<"/author/[slug]">) {
  const { slug } = await params;
  return <PublicProfilePage slug={slug} />;
}
