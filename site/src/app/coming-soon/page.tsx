import type { Metadata } from "next";
import styles from "./page.module.css";

/**
 * The one page visitors see while the website is closed (see COMING_SOON in
 * scripts/wrangler-config.mjs): the SL logo and "Coming soon", nothing else.
 * Outside the (site) group, so no header, menu, footer or intro.
 */
export const metadata: Metadata = {
  title: { absolute: "SL Mini Golf Association · Coming soon" },
  description: "Coming soon.",
  robots: { index: false, follow: false },
};

export default function ComingSoonPage() {
  return (
    <main className={styles.page}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.inner}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.logo} src="/brand/slmga-logo-dark.svg" alt="SL Mini Golf Association" width={560} height={140} />
        <h1 className={styles.title}>
          Coming <span>soon</span>
        </h1>
      </div>
    </main>
  );
}
