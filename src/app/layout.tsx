import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { OpenDatePicker } from "@/components/open-date-picker";
import { ScrollToError } from "@/components/scroll-to-error";
import { FullText } from "@/components/full-text";
import { SelectKeys } from "@/components/select-keys";
import { SmartCursor } from "@/components/smart-cursor";
import { SupportViewBanner } from "@/components/support-view";
import { SystemStatus } from "@/components/system-status";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// The display serif of printed certificates (never used in the app's own screens).
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Smartconferu", template: "%s · Smartconferu" },
  description: "Conference management for authors, reviewers and chairs.",
  icons: { icon: [{ url: "/favicon.ico" }, { url: "/favicon-32.png", sizes: "32x32" }], apple: "/apple-touch-icon.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${cormorant.variable}`}>
      <body className="min-h-screen font-sans text-ink">
        <SupportViewBanner />
        <SystemStatus />
        <OpenDatePicker />
        <SelectKeys />
        <FullText />
        <ScrollToError />
        {children}
        <SmartCursor />
      </body>
    </html>
  );
}
