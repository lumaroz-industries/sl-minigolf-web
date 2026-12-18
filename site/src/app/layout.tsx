import type { Metadata, Viewport } from "next";
import { Hubot_Sans, Mona_Sans } from "next/font/google";
import { getSiteSettings } from "@/content/repository";
import { getBaseUrl } from "@/lib/site-url";
import "@/styles/globals.css";

/** Display: Hubot Sans — expanded black for headlines, condensed for data. */
const hubot = Hubot_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  style: ["normal", "italic"],
  variable: "--font-hubot",
  display: "swap",
});

/** Text: Mona Sans, Hubot's sister face. */
const mona = Mona_Sans({
  subsets: ["latin"],
  variable: "--font-mona",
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
  themeColor: "#030303",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${hubot.variable} ${mona.variable}`} suppressHydrationWarning>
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
