import "./globals.css";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    template: "%s | Calm Coins",
    default: "Calm Coins — Personal Finance & Payday Budgeting",
  },
  description:
    "Calm Coins helps you track spending, plan budgets around your payday, and manage your wealth calm and stress-free — without connecting to your bank.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon-32.png",
    apple: "/apple-touch-icon-180.png",
  },
  metadataBase: new URL(
    process.env["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000"
  ),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body suppressHydrationWarning className={`${plusJakartaSans.variable} font-sans antialiased min-h-full flex flex-col`}>
        {children}
      </body>
    </html>
  );
}
