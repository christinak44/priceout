import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Priceprism — See the price behind your price",
  description:
    "Crowd-powered price transparency. Priceprism compares what real shoppers report to surface likely personalized / surveillance pricing.",
  icons: { icon: "/priceprism-logo.png" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
