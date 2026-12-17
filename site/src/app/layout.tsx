import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Instrument_Serif, JetBrains_Mono, Manrope } from "next/font/google";
import { getSiteSettings } from "@/content/repository";
import { getBaseUrl } from "@/lib/site-url";
import "@/styles/globals.css";

const clash = localFont({
  src: [
    { path: "../fonts/ClashDisplay-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/ClashDisplay-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/ClashDisplay-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-clash",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

/** Accent words in headings: a serif italic, like a signature on the scorecard. */
const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["italic", "normal"],
  variable: "--font-instrument",
  display: "swap",
});

/** Scorecard labels, numbers and data. */
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-jetbrains",
  display: "swap",
});

/** Google Search Console "HTML tag" code: only the content="…" value. Public by design. */
const GOOGLE_SITE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION ?? "2W1tvPnzRfr44O-92NbESSRf-470MXOn0ZpVjmgKj8E";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteSettings();
  const base = await getBaseUrl();
  return {
    metadataBase: base,
    title: { default: site.seo.title, template: `%s — ${site.name}` },
    description: site.description,
    keywords: site.seo.keywords,
    applicationName: site.name,
    openGraph: {
      type: "website",
      siteName: site.name,
      title: site.seo.title,
      description: site.description,
      locale: "en_IN",
    },
    twitter: { card: "summary_large_image", title: site.seo.title, description: site.description },
    // Google Search Console ownership check (the code from its "HTML tag" method).
    ...(GOOGLE_SITE_VERIFICATION ? { verification: { google: GOOGLE_SITE_VERIFICATION } } : {}),
  };
}

export const viewport: Viewport = {
  themeColor: "#050706",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${clash.variable} ${manrope.variable} ${instrument.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body id="top">
        {/* A refreshed or reopened page always starts at the top (browsers would
            otherwise jump back to where you were). Links to a #section still work. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if("scrollRestoration"in history)history.scrollRestoration="manual";if(!location.hash){window.scrollTo(0,0);addEventListener("pageshow",function(e){if(e.persisted)window.scrollTo(0,0)})}}catch(e){}`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
