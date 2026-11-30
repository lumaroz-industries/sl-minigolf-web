import Image from "next/image";
import type { Official } from "@/content/schema";
import { deriveHandle } from "@/config/social-platforms";
import { InstagramHandle } from "@/components/ui/InstagramHandle";
import s from "./OfficialTile.module.css";

const initialsOf = (name: string) => {
  const w = name.split(/\s+/).filter((x) => x && !/^(dr|mr|mrs|ms|shri|smt)\.?$/i.test(x));
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
};

/** "Dr. Suraj Singh Yeotikar" → ["Dr. Suraj Singh", "Yeotikar"] */
function nameLines(name: string): [string, string] {
  const w = name.trim().split(/\s+/);
  return w.length < 2 ? [name, ""] : [w.slice(0, -1).join(" "), w[w.length - 1]];
}

/**
 * An official as a portrait credential (for the committee grid): the photo
 * on a lit stage in the level's colours, the name with the surname in gold,
 * the position, where they serve, and their Instagram. Hover only moves and
 * fades things (no layout changes).
 */
export function OfficialTile({ official, levelName, orgShort, accent }: { official: Official; levelName: string; orgShort?: string; accent: "tricolour" | "saffron" }) {
  const [first, last] = nameLines(official.name);
  const where = [official.district, official.organisation].filter(Boolean).join(" · ");
  return (
    <article className={s.tile} id={`official-${official.id}`} data-accent={accent} aria-label={`${official.name}, ${official.role}`}>
      <div className={s.stage}>
        <span className={s.light} aria-hidden="true" />
        {official.photo ? (
          <Image className={s.photo} src={official.photo.src} alt={official.photo.alt} width={official.photo.width} height={official.photo.height} sizes="(max-width: 760px) 90vw, 380px" />
        ) : (
          <span className={s.monogram} aria-hidden="true">
            {initialsOf(official.name)}
          </span>
        )}
        <span className={s.badge}>
          <b>Official</b>
          {orgShort && <span>{orgShort}</span>}
        </span>
        <span className={s.level}>
          <i aria-hidden="true" />
          {levelName}
        </span>
      </div>
      <div className={s.body}>
        <h3 className={s.name}>
          <span>{first}</span>
          {last && <span className={s.last}>{last}</span>}
        </h3>
        <p className={s.role}>{official.role}</p>
        {where && <p className={s.where}>{where}</p>}
        {official.bio && <p className={s.bio}>{official.bio}</p>}
        {(official.instagram || official.email) && (
          <div className={s.links}>
            {official.instagram && <InstagramHandle url={official.instagram} handle={deriveHandle("instagram", official.instagram) ?? "Instagram"} name={official.name} />}
            {official.email && (
              <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(official.email)}`} target="_blank" rel="noopener noreferrer">
                Email ↗
              </a>
            )}
          </div>
        )}
      </div>
      <span className={s.micro} aria-hidden="true">
        {`${(official.organisation ?? levelName).toUpperCase()} · OFFICIAL · `.repeat(6)}
      </span>
    </article>
  );
}
