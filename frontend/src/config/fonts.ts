import { Inter, Noto_Sans_Arabic, Noto_Sans_Devanagari, Noto_Sans_Khmer, Noto_Sans_Thai } from "next/font/google";

// Self-hosted at build time. A browser only fetches the files whose letters appear on the
// page, so the extra scripts cost an English visitor nothing. Chinese and Japanese use the
// device's own fonts: web versions weigh several megabytes.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const khmer = Noto_Sans_Khmer({ subsets: ["khmer"], variable: "--font-khmer", display: "swap", preload: false });
const thai = Noto_Sans_Thai({ subsets: ["thai"], variable: "--font-thai", display: "swap", preload: false });
const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic", display: "swap", preload: false });
const hindi = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-hindi", display: "swap", preload: false });

export const fontVariables = [inter, khmer, thai, arabic, hindi].map((font) => font.variable).join(" ");
