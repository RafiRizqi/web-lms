import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Ruangkelas — Learning Management System",
  description: "Ruangkelas LMS dengan Next.js App Router, TypeScript, Tailwind CSS, dan Prisma SQLite",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="font-sans bg-[#f6f8f9] text-[#142c2b] min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
