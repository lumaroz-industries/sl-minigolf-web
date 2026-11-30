import type { NextConfig } from "next";

/**
 * Static export: `next build` writes the whole public site and the admin's
 * pages to out/, served by Cloudflare as static files. Content is pulled from
 * the database first (scripts/pull-content.mjs). Redirects live in
 * public/_redirects; images are pre-sized at build time (scripts/images.mjs)
 * and picked by src/lib/image-loader.ts.
 */
const nextConfig: NextConfig = {
  output: "export",
  typescript: { ignoreBuildErrors: process.env.SKIP_TYPES === "1" },
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [640, 828, 1080, 1600, 2048],
    imageSizes: [96, 256, 384],
  },
};

export default nextConfig;
