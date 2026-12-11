import { AdminsPage } from "@/features/super-admin/components/admins-page";

export const metadata = { title: "Admins" };

export default function Page() {
  return <AdminsPage />;
}

// Rendered only after the admin session is checked in the browser (features/super-admin/session.tsx).
export const instant = false;
