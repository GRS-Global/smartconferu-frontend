import { PlatformSettingsPage } from "@/features/super-admin/components/platform-settings-page";

export const metadata = { title: "Platform settings" };

export default function Page() {
  return <PlatformSettingsPage />;
}

// Rendered only after the admin session is checked in the browser (features/super-admin/session.tsx).
export const instant = false;
