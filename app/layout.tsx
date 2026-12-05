import type { Metadata, Viewport } from "next";
import { Jost, Oswald } from "next/font/google";
import DropNotice from "@/components/site/DropNotice";
import Intro from "@/components/site/Intro";
import Reveals from "@/components/site/Reveals";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { site } from "@/content/site";
import "./globals.css";

// Oswald, condensed, sets the headings and the giant words; Jost carries everything read as text
const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  display: "swap",
});

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.urbanvirtue.co"),
  title: {
    default: "Urban Virtue | A house of fragrance, Washington, DC",
    template: "%s | Urban Virtue",
  },
  description:
    "Fine perfume oils, hand blended in small batches in Washington, DC. Rooted in Sudanese and Islamic heritage, designed for your identity.",
  openGraph: {
    siteName: site.name,
    type: "website",
    images: ["/brand/uv-logo.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#d2a845",
  colorScheme: "light",
};

// Header, footer, the drop notice and the opening live here, so they stay mounted between pages.
// None of them reads a cookie on the server, which keeps every page except the bag static.
// suppressHydrationWarning: the opening's inline script marks <html> before React starts.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${oswald.variable} ${jost.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body>
        <Intro />
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <DropNotice />
        <SiteHeader />
        {children}
        <SiteFooter />
        <Reveals />
      </body>
    </html>
  );
}
