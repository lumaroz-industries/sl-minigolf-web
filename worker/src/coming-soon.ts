/**
 * The website can be closed with one switch (COMING_SOON in
 * scripts/wrangler-config.mjs). While it is, every public page answers with
 * the one "Coming soon" page, and the files Next uses to move between pages
 * (and the sitemap) are not served, so nothing of the website shows. The
 * admin, API, app download, Android Digital Asset Links and plain files
 * (images, fonts, scripts) work as usual. Nothing is removed.
 */
export type ClosedRoute = "open" | "page" | "hidden";

const OPEN = /^\/(?:admin(?:\/|$)|api\/|download(?:\/|$)|_next\/|brand\/|coming-soon(?:\/|$)|favicon\.ico$|icon\.svg$|apple-icon\.png$|manifest\.webmanifest$|robots\.txt$|\.well-known\/assetlinks\.json$)/;

export function closedRoute(path: string): ClosedRoute {
  if (OPEN.test(path)) return "open";
  if (/\.(?:txt|xml|json)$/i.test(path)) return "hidden"; // page payloads, sitemap, data
  if (!/\.[a-z0-9]{1,8}$/i.test(path) || /\.html?$/i.test(path)) return "page";
  return "open"; // images, fonts and other plain files
}
