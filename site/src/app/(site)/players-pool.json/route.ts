import { getPlayers, getTopSeven } from "@/content/repository";
import { medalTotals } from "@/lib/players";
import type { LegendPlayer } from "@/components/players/legend/LegendCard";

/** Every player, small, for the random "More players" row on profile pages. */
export const dynamic = "force-static";

export async function GET() {
  const [players, top] = await Promise.all([getPlayers(), getTopSeven()]);
  const topSlugs = new Set(top.map((t) => t.slug));
  const pool: LegendPlayer[] = players.map((p) => ({
    slug: p.slug,
    name: p.name,
    photo: p.photo?.src,
    district: p.district,
    level: p.card ?? "state",
    medals: medalTotals(p),
    topSeven: topSlugs.has(p.slug) || undefined,
  }));
  return Response.json(pool);
}
