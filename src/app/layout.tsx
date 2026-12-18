import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";

import { TooltipProvider } from "@/components/ui/tooltip";

import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-montserrat",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "TalentScope · ABN Cleanroom Technology",
    template: "%s · TalentScope",
  },
  description:
    "Recruitment intelligence for cleanroom technology and high-tech manufacturing in Belgium. Internal tool of ABN Cleanroom Technology.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#004974",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${montserrat.variable} ${inter.variable}`}>
      <body>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
