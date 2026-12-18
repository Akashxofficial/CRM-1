import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Titillium_Web, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const titilliumWeb = Titillium_Web({
  subsets: ["latin"],
  weight: ["400", "600", "700", "900"],
  variable: "--font-titillium",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#3B8CFF",
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "UrbanGaon — Real Estate CRM (Lead to Possession)",
  description: "Next-generation real estate developer CRM for managing leads, visual unit inventory, bookings, payment milestones, post-sales paperwork and possession.",
  icons: {
    icon: [
      { url: "/urbangaon-icon.png", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    shortcut: ["/urbangaon-icon.png"],
    apple: [
      { url: "/urbangaon-icon.png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "UrbanGaon",
  },
};

import { Suspense } from "react";
import { TopProgressBar } from "@/components/common/TopProgressBar";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${titilliumWeb.variable} ${jetBrainsMono.variable}`}
    >
      <head>
        <link rel="icon" href="/urbangaon-icon.png" sizes="any" />
        <link rel="shortcut icon" href="/urbangaon-icon.png" />
        <link rel="apple-touch-icon" href="/urbangaon-icon.png" />
      </head>
      <body className={`${plusJakartaSans.className} antialiased bg-[#F6F8FB] text-slate-900 min-h-screen selection:bg-[#3B8CFF]/20 selection:text-[#1A57BD]`}>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
