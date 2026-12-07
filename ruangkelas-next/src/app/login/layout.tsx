import type { Metadata } from "next";
import { Caveat, Fredericka_the_Great, Patrick_Hand } from "next/font/google";
import "./chalk.css";

const fredericka = Fredericka_the_Great({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-chalk-display",
});

const patrickHand = Patrick_Hand({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-chalk-body",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-chalk-accent",
});

export const metadata: Metadata = {
  title: "Masuk — Ruangkelas",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${fredericka.variable} ${patrickHand.variable} ${caveat.variable}`}>
      {children}
    </div>
  );
}
