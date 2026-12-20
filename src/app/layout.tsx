import type { Metadata, Viewport } from "next";
import { DM_Sans, Special_Elite } from "next/font/google";
import "./globals.css";

const sans = DM_Sans({ variable: "--font-body", subsets: ["latin"] });
const type = Special_Elite({ variable: "--font-type", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Alibi: Catch the Liar",
  description: "A short detective game where AI suspects lie to you. Question them, find the contradiction, name the culprit.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#14161c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${type.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
