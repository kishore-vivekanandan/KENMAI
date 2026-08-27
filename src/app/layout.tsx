import type { Metadata } from "next";
import { DM_Sans, Inter } from "next/font/google";
import "./globals.css";
import { ServiceWorkerRegistrar } from "@/components/service-worker-registrar";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://kaenmai.vercel.app"),
  title: "Kaenmai — Meaningful connections to knowledge, mentorship, and opportunities",
  description:
    "Kaenmai connects you with people across your companies, universities, teams, " +
    "and communities — for knowledge, mentorship, and opportunities.",
  openGraph: {
    title: "Kaenmai — Meaningful connections to knowledge, mentorship, and opportunities",
    description:
      "Kaenmai connects you with people across your companies, universities, teams, and communities — for knowledge, mentorship, and opportunities.",
    url: "https://kaenmai.vercel.app",
    siteName: "Kaenmai",
    images: [
      {
        url: "/android-chrome-512x512.png",
        width: 512,
        height: 512,
        alt: "Kaenmai",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Kaenmai — Meaningful connections to knowledge, mentorship, and opportunities",
    description:
      "Kaenmai connects you with people across your companies, universities, teams, and communities — for knowledge, mentorship, and opportunities.",
    images: ["/android-chrome-512x512.png"],
  },
  verification: {
    google: "s1ENvNImsLNeMWAARNhQ41i-f_i-F4hdaNoHZcRaO20",
  },
  // Enables standalone "Add to Home Screen" behaviour on iOS (chrome-less,
  // uses the apple-touch-icon). Required for iOS to treat the site as an app.
  appleWebApp: {
    capable: true,
    title: "Kaenmai",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon/favicon.ico", sizes: "any" },
    ],
    apple: { url: "/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    other: [
      { rel: "manifest", url: "/favicon/site.webmanifest" },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${inter.variable} h-full`}
    >
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
