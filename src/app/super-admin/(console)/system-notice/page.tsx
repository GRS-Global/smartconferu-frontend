import { SystemNoticePage } from "@/features/super-admin/components/system-notice-page";

export const metadata = { title: "System update notice" };

export default function Page() {
  return <SystemNoticePage />;
}

// Rendered only after the admin session is checked in the browser (features/super-admin/session.tsx).
export const instant = false;
