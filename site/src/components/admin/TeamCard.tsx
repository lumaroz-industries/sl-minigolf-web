import Image from "next/image";
import { dmLink, type TeamMember } from "@/lib/admin/team-shared";
import c from "./credits.module.css";

/** Shared, responsive credit card for the admin dashboard and Help page. */
export function TeamCard({ person, finish, kicker, text }: { person: TeamMember; finish: "diamond" | "gold"; kicker: string; text: string }) {
  const insta = person.instagram;
  return (
    <div className={c.teamCardWrap}>
      <article className={c.teamCard} data-finish={finish}>
        <div className={c.teamPortrait} aria-hidden="true">
          {person.photo ? (
            <Image src={person.photo.src} alt="" width={person.photo.width} height={person.photo.height} sizes="(max-width: 650px) 90vw, 360px" />
          ) : (
            <span className={c.teamInitials}>{person.name.split(/\s+/).map((word) => word[0]).slice(0, 2).join("")}</span>
          )}
        </div>
        <div className={c.teamCopy}>
          <span className={c.teamRole}>{kicker}</span>
          <h3 className={c.teamName}>{person.name}</h3>
          <p className={c.teamSubtitle}>{person.role}</p>
          <p className={c.teamDetail}>{text}</p>
          {insta && (
            <div className={c.teamActions}>
              {finish === "diamond" && (
                <>
                  <a className={c.actionBtn} data-primary="diamond" href={dmLink(insta.url)} target="_blank" rel="noopener noreferrer">
                    Report a problem ↗
                  </a>
                  <a className={c.actionBtn} href={dmLink(insta.url)} target="_blank" rel="noopener noreferrer">
                    Request a feature ↗
                  </a>
                </>
              )}
              <a className={c.actionBtn} data-primary={finish === "gold" ? "gold" : undefined} href={insta.url} target="_blank" rel="noopener noreferrer">
                {insta.handle} on Instagram ↗
              </a>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
