/**
 * Images are resized at build time (scripts/images.mjs) into
 * /_img/<width>/<path>.webp; this picks the right one. Anything else
 * (SVG, data URLs, other sites) is used as it is.
 */
export const IMAGE_WIDTHS = [96, 256, 384, 640, 828, 1080, 1600, 2048];

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  if (!src.startsWith("/") || src.startsWith("//") || !/\.(webp|png|jpe?g|avif)$/i.test(src) || src.startsWith("/_img/")) return src;
  const w = IMAGE_WIDTHS.find((x) => x >= width) ?? IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1];
  return `/_img/${w}${src.replace(/\.[a-z]+$/i, ".webp")}`;
}
