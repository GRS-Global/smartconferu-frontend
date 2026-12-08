"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useProfile } from "@/features/profile/profile-context";

/** The user app's account pages: for a Super Admin they open the admin account page inside the console instead. */
const ACCOUNT_PAGES = ["/profile", "/complete-profile", "/settings"];
const isAccountPage = (path: string) => ACCOUNT_PAGES.some((p) => path === p || path.startsWith(`${p}/`));

/** An admin-only account (added as a new admin) belongs in the admin console: none of the user app's pages open for it (so it is never asked to
 *  "complete" an author profile). Its own profile and settings go to the console's account page, every other page to the console's dashboard
 *  (which asks for the admin sign-in when it needs one). Nothing of the page is shown while that happens. A user who was made admin keeps the
 *  user app as before (their chair, reviewer and author work), so this does nothing for them. A read-only support view is a different person's
 *  session, so it is not affected. */
export function SuperAdminGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { state } = useProfile();
  const admin = state.status === "ready" && state.profile.isSuperAdmin === true && state.profile.adminOnly === true;
  useEffect(() => {
    if (admin) router.replace(isAccountPage(pathname) ? "/super-admin/account" : "/super-admin");
  }, [admin, pathname, router]);
  return admin ? null : <>{children}</>;
}
