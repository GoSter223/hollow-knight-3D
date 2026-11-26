import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HOLLOW KNIGHT 3D — Hallownest Open World",
  description:
    "Explore Hallownest in a full 3D Open World action Metroidvania inspired by Hollow Knight. Wield the Nail, cast Soul & Void spells, equip Charms, and face Hallownest's deadliest bosses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#05060a] text-slate-100 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
