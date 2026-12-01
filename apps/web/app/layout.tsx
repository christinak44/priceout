import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

// Light, airy display sans for blog headings (exposed as a CSS var, used only by
// the blog styles). Body stays on the system sans.
const display = Poppins({
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600"],
  variable: "--font-display",
  display: "swap",
});

const DESCRIPTION =
  "Crowd-powered price transparency. PriceOut compares what real shoppers report to surface personalized and surveillance pricing on Amazon, Target, and Walmart.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.priceout.app"),
  title: "PriceOut — See the price behind your price",
  description: DESCRIPTION,
  keywords: [
    "surveillance pricing",
    "personalized pricing",
    "price transparency",
    "dynamic pricing",
    "crowdsourced prices",
    "Amazon pricing",
    "is Amazon charging me more",
    "price comparison extension",
  ],
  icons: { icon: "/priceout-logo.png" },
  openGraph: {
    type: "website",
    url: "https://www.priceout.app",
    siteName: "PriceOut",
    title: "PriceOut — See the price behind your price",
    description: DESCRIPTION,
    images: [
      { url: "/og.png", width: 1200, height: 630, alt: "PriceOut — See the price behind your price" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PriceOut — See the price behind your price",
    description: DESCRIPTION,
    images: ["/og.png"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "PriceOut",
  url: "https://www.priceout.app",
  logo: "https://www.priceout.app/priceout-logo.png",
  description: DESCRIPTION,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={display.variable}>
      <body>
        {children}
        <Analytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
