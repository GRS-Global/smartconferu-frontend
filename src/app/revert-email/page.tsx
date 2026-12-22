import type { Metadata } from "next";
import { AuthBackdrop } from "@/components/layout/auth-backdrop";
import { RevertEmailChange } from "@/features/auth/components/revert-email-change";

export const metadata: Metadata = { title: "Undo the email change" };

export default function RevertEmailPage() {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center px-4 py-10">
      <AuthBackdrop />
      <RevertEmailChange />
    </main>
  );
}
