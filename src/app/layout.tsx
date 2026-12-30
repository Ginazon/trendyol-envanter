import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Woodretro Envanter",
  robots: { index: false, follow: false },
};

export default function KokDuzen({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
