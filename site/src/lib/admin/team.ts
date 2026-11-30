import "server-only";
import type { TeamMember } from "./team-shared";
import { getPeopleByIds, getPeopleInstagram, getSiteSettings, getSocialPageContent } from "@/content/repository";

/** The founder and the website's designer, for credits around the admin. */
export async function getTeam(): Promise<{ owner: TeamMember; dev: TeamMember }> {
  const site = await getSiteSettings();
  const [owner, dev] = await getPeopleByIds([site.credits.ownerId, site.credits.developerId]);
  const [insta, social] = await Promise.all([getPeopleInstagram(), getSocialPageContent()]);
  const member = (p: typeof owner): TeamMember => {
    const cut = social.accounts.find((a) => a.personId === p.id && a.cutout)?.cutout;
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      instagram: insta[p.id],
      photo: cut ? { ...cut, cutout: true } : p.portrait ? { ...p.portrait, cutout: false } : undefined,
    };
  };
  return { owner: member(owner), dev: member(dev) };
}


export { dmLink, ADMIN_VERSION, type TeamMember } from "./team-shared";
