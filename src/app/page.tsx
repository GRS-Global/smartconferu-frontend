import type { Metadata } from "next";
import { Fraunces } from "next/font/google";
import { HomePage } from "@/features/home/components/home-page";

// The home page's display serif (headings only; the rest of the page uses the app's font).
const fraunces = Fraunces({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  title: { absolute: "Smartconferu — Conference Management System" },
  description: "Smartconferu is the complete academic conference platform — submissions, peer review, program committee, registration, and publishing in one connected workspace.",
};

export default function Home() {
  return <HomePage fontClass={fraunces.variable} />;
}
