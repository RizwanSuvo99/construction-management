import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Archivo } from "next/font/google";
import { PreferencesScript } from "@/components/layout/preferences-script";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

// Archivo has no Taka sign; Anek Bangla supplies ৳ and any Bangla text.
const bangla = Anek_Bangla({
  variable: "--font-bangla",
  subsets: ["bengali"],
});

export const metadata: Metadata = {
  title: { default: "Nirman Ledger", template: "%s | Nirman Ledger" },
  description:
    "Projects, bills, materials and payments for a construction company working across Bangladesh.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e7e9e3" },
    { media: "(prefers-color-scheme: dark)", color: "#121513" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${archivo.variable} ${bangla.variable} antialiased`}>
      <head>
        <PreferencesScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
