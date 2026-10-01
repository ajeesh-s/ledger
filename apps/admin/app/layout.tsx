import "./globals.css";
import "@mantine/core/styles.css";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { MantineProvider } from "@mantine/core";
import { ledgerTheme } from "@ledger/ui";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    template: "%s | Calm Coins Admin",
    default: "Calm Coins Admin — Backoffice",
  },
  description: "Calm Coins Backoffice Management Console",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon-32.png",
    apple: "/apple-touch-icon-180.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${plusJakartaSans.variable} font-sans antialiased min-h-screen bg-[var(--color-bg)] text-[var(--color-text-primary)]`}>
        <MantineProvider theme={ledgerTheme}>
          {children}
        </MantineProvider>
      </body>
    </html>
  );
}

