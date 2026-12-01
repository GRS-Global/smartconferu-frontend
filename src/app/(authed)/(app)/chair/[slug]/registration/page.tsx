import type { Metadata } from "next";
import { RegistrationPage } from "@/features/registration/registration-page";

export const metadata: Metadata = { title: "Registration" };

// Any slug is valid (it is matched against the signed-in user's own conferences on the client); one is listed so the route can be prerendered.
export function generateStaticParams() {
  return [{ slug: "your-conference" }];
}

export default async function ChairRegistration({ params }: PageProps<"/chair/[slug]/registration">) {
  const { slug } = await params;
  return <RegistrationPage slug={slug} />;
}
