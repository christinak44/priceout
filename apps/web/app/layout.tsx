import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PriceOut — See the price behind your price",
  description:
    "Crowd-powered price transparency. PriceOut compares what real shoppers report to surface likely personalized / surveillance pricing.",
  icons: { icon: "/priceout-logo.png" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
