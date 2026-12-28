import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Archivo } from "next/font/google";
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

export const viewport: Viewport = { themeColor: "#e7e9e3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${bangla.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
