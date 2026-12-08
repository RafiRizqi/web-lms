import type { Metadata, Viewport } from "next";
import { Fredericka_the_Great, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

const fredericka = Fredericka_the_Great({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-chalk-brand",
});

export const metadata: Metadata = {
  title: "Ruangkelas — Learning Management System",
  description: "Ruangkelas LMS dengan Next.js App Router, TypeScript, Tailwind CSS, dan Prisma SQLite",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1c3529",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${fredericka.variable}`}>
      <body className="font-sans bg-[#f5f2e8] text-[#1e2c25] min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
