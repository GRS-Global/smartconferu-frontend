import { AccountPage } from "@/features/super-admin/components/account-page";

export const metadata = { title: "My admin account" };

export default function Page() {
  return <AccountPage />;
}

// Rendered only after the admin session is checked in the browser (features/super-admin/session.tsx).
export const instant = false;
