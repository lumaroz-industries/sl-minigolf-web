import type { Metadata } from "next";
import { Accent } from "@/components/ui/Accent";
import Link from "next/link";
import { findNavItem } from "@/config/navigation";
import { GALLERY_CATEGORIES, getAlbums, getGalleryPageContent } from "@/content/repository";
import { GalleryBrowser } from "@/components/gallery/GalleryBrowser";
import { toWall } from "@/components/gallery/toWall";
import g from "@/components/gallery/Gallery.module.css";
import styles from "./page.module.css";

const item = findNavItem("/gallery");

export const metadata: Metadata = {
  title: item.label,
  description: item.summary,
  alternates: { canonical: "/gallery" },
};

const PLACEHOLDER_RATIOS = [1.5, 0.75, 1.33, 1, 1.78, 0.8, 1.5, 1.25, 0.67, 1.5];

export default async function GalleryPage() {
  const [content, albums] = await Promise.all([getGalleryPageContent(), getAlbums()]);
  const { photos, metas } = toWall(albums);

  return (
    <div className={styles.page}>
      <div className={styles.glow} aria-hidden="true" />
      <div className="container">
        <div className={styles.top}>
        <header className={styles.header}>
          <span className="kicker">{content.kicker}</span>
          <h1 className={styles.title}>
            <Accent text={content.heading} />
          </h1>
          <p className={styles.intro}>{content.intro}</p>
          {photos.length > 0 && (
            <p className={styles.stats}>
              <span>
                <b>{photos.length}</b> {photos.length === 1 ? "photo" : "photos"}
              </span>
              <span>
                <b>{albums.length}</b> {albums.length === 1 ? "album" : "albums"}
              </span>
            </p>
          )}
        </header>
        {/* The newest album at a glance: its first photos as a mosaic. */}
        {albums[0] && albums[0].photos.length >= 3 && (
          <Link href={`/gallery/${albums[0].slug}`} className={styles.mosaic} aria-label={`Open the album ${albums[0].title}`}>
            {albums[0].photos.slice(0, 5).map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={p.src} srcSet={p.srcSet} sizes={i === 0 ? "(max-width: 900px) 92vw, 420px" : "(max-width: 900px) 46vw, 210px"} alt="" loading={i < 3 ? "eager" : "lazy"} decoding="async" style={{ backgroundImage: `url(${p.blur})` }} />
            ))}
            <span className={styles.mosaicLabel}>
              <b>{albums[0].title}</b>
              <span>
                {albums[0].photos.length} photos <span aria-hidden="true">→</span>
              </span>
            </span>
          </Link>
        )}
        </div>

        {photos.length > 0 ? (
          <GalleryBrowser photos={photos} albums={metas} categories={GALLERY_CATEGORIES} allLabel={content.allLabel} />
        ) : (
          <div className={g.empty}>
            <div className={g.emptyWall} aria-hidden="true">
              {PLACEHOLDER_RATIOS.map((a, i) => (
                <span key={i} style={{ "--a": a, "--i": i } as React.CSSProperties} />
              ))}
            </div>
            <div className={g.emptyText}>
              <h2 className={g.emptyTitle}>{content.emptyHeading}</h2>
              <p className={g.emptyBody}>
                {content.emptyBody} Meanwhile, <Link href="/social-media">follow the community on social media</Link>.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
