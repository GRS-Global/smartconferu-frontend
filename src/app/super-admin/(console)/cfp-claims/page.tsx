import { CfpClaimsPage } from "@/features/super-admin/components/cfp-claims-page";

export const metadata = { title: "CFP claims" };

export default function Page() {
  return <CfpClaimsPage />;
}

// Rendered only after the admin session is checked in the browser (features/super-admin/session.tsx).
export const instant = false;
