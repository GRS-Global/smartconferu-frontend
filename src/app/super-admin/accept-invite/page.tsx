import { Suspense } from "react";
import { AdminAcceptInvitePage } from "@/features/super-admin/components/password-pages";

export const metadata = { title: "Join the admin console" };

export default function Page() {
  return (
    <Suspense>
      <AdminAcceptInvitePage />
    </Suspense>
  );
}
