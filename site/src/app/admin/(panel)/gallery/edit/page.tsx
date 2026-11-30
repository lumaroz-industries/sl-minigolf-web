"use client";

import { AlbumEditor } from "@/components/admin/AlbumEditor";
import galleryCategories from "@/content/sources/local/gallery-categories.json";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { PageHead, SetupNotice } from "@/components/admin/Page";
import { Loading, read, useLoad, useQuery } from "@/components/admin/data";
import type { AlbumData } from "@/lib/admin/types";

export default function EditAlbum() {
  const q = useQuery();
  const slug = q?.get("slug") ?? "";
  const r = useLoad(async () => (slug ? read<AlbumData | null>("album", { slug }) : null), [slug]);
  if (!q || (r.loading && !r.data)) return <Loading />;
  if (r.error) return <SetupNotice>{r.error}</SetupNotice>;
  if (!r.data) return <SetupNotice>This album doesn&apos;t exist (it may have been deleted).</SetupNotice>;
  const { album, manifest } = r.data;
  const photos = album.photos
    .filter((p) => manifest[p.file])
    .map((p) => {
      const m = manifest[p.file];
      return { file: p.file, alt: p.alt, caption: p.caption, id: m.id, blur: m.blur, thumb: `/gallery/${slug}/${m.id}-${m.widths[0]}.webp` };
    });
  return (
    <>
      <title>{`${album.title} — Admin`}</title>
      <PageHead kicker="Edit album" title={album.title} />
      <AlbumEditor key={slug} isNew={false} initial={{ ...album, slug, photos }} categories={galleryCategories} />
      <div style={{ marginTop: 40 }}>
        <DeleteButton collection="gallery" slug={slug} title={album.title} after="/admin/gallery" />
      </div>
    </>
  );
}
