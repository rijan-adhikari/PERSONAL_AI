import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DEV-RIJAN AI",
  description: "Private personal AI workspace powered by your own knowledge.",
  applicationName: "DEV-RIJAN AI",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}