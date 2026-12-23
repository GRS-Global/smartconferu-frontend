import { Bricolage_Grotesque, Figtree, Hanken_Grotesk, Newsreader } from "next/font/google";

// One voice for each design; fetched only by the design that uses it.
export const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-explorer", display: "swap", preload: false });
export const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-atlas", display: "swap", preload: false });
export const figtree = Figtree({ subsets: ["latin"], variable: "--font-one", display: "swap", preload: false });
export const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-match", display: "swap", preload: false });
