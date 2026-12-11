import type { ReactNode } from "react";
import { PaperIdGate } from "@/components/paper-id-gate";
import { AppHeader } from "@/components/layout/app-header";
import { NotificationsProvider } from "@/features/notifications/notifications-context";
import { ProfileGate } from "@/features/profile/components/profile-gate";

/** Chrome shared by every signed-in screen: the top bar and the canvas under it. The profile-completeness
 *  gate keeps accounts that still owe required details on /complete-profile. The notifications provider holds the
 *  header bell's unread number (one count query per load of the app shell). A page's content is at most 1920px wide, centred (the conference shell does it for its own page area). */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <NotificationsProvider>
      <div className="min-h-screen bg-canvas">
        <AppHeader />
        {/* On a very wide screen (over 1920px) a page stops at 1920px and sits in the middle. A conference page (menu + page) is left to its shell: the menu stays at the screen's left edge and only the page is centred. */}
        <main className="mx-auto w-full max-w-[1920px] has-[[data-conference-shell]]:max-w-none">
          <ProfileGate><PaperIdGate>{children}</PaperIdGate></ProfileGate>
        </main>
      </div>
    </NotificationsProvider>
  );
}
