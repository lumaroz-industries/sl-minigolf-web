import "server-only";
import { getSiteSettings } from "@/content/repository";

/**
 * Absolute base URL. SITE_URL (set by the deploy workflow) wins, then the
 * URL in site settings, otherwise localhost.
 */
export async function getBaseUrl(): Promise<URL> {
  if (process.env.SITE_URL) return new URL(process.env.SITE_URL);
  const { siteUrl } = await getSiteSettings();
  if (siteUrl) return new URL(siteUrl);
  return new URL(`http://localhost:${process.env.PORT ?? 3000}`);
}
