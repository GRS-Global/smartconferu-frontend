import { Fraunces, JetBrains_Mono } from "next/font/google";

// Smart CFP's display serif: the design uses Fraunces in weights 600 to 800 and a real italic for the gradient accent words, so the
// whole variable range and the italic cut are loaded (no weight list = every weight of the variable font).
const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-fraunces", display: "swap" });
const flap = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-flap", display: "swap" });

export const smartCfpFonts = `${fraunces.variable} ${flap.variable}`;
