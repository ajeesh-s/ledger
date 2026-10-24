import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/lib/theme-context";
import { ToastContainer } from "@/components/ToastContainer";
import { Analytics } from "@/components/Analytics";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    template: "%s · Calm Coins",
    default: "Calm Coins — Free payday-to-payday budgeting app",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "budgeting app",
    "free budget app",
    "paycheck to paycheck budget",
    "payday budget",
    "envelope budgeting",
    "zero-based budget",
    "YNAB alternative",
    "Mint alternative",
    "debt snowball",
    "safe to spend",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: "/",
    title: "Calm Coins — Free payday-to-payday budgeting",
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Calm Coins — Free payday-to-payday budgeting",
    description: SITE_DESCRIPTION,
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon-32.png",
    apple: "/apple-touch-icon-180.png",
  },
  formatDetection: { telephone: false },
  // Home-screen app on iOS: opens full screen (no Safari bars) with its own name.
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
  ...(process.env["NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION"]
    ? { verification: { google: process.env["NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION"] } }
    : {}),
};

export const viewport: Viewport = {
  // Lets the layout use env(safe-area-inset-*) (the mobile tab bar pads for the iPhone home indicator).
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f7" },
    { media: "(prefers-color-scheme: dark)", color: "#120c0d" },
  ],
};

// Applies the saved theme before first paint so there is no light/dark flash.
const themeScript = `(function(){try{var t=localStorage.getItem("ledger_theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.classList.add(t)}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased min-h-full flex flex-col`}
      >
        <ThemeProvider>
          {/* Toasts work on every page, including sign-in/sign-up. */}
          <ToastContainer />
          {children}
        </ThemeProvider>
        <Analytics />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
