import { Fraunces, JetBrains_Mono } from "next/font/google";

// Smart CFP's display serif (headings, the same one the home page uses) and the departures board's mono letters.
const fraunces = Fraunces({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-fraunces", display: "swap" });
const flap = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-flap", display: "swap" });

export const smartCfpFonts = `${fraunces.variable} ${flap.variable}`;
