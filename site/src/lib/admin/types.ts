/** Shapes of the admin API's read data (GET /api/admin/read/<name>). */
import type { PlayerSection } from "@/content/schema";

export interface ListItem {
  slug: string;
  title: string;
  date: string;
  draft: boolean;
  label?: string;
  pinned?: boolean;
  invalid?: boolean;
}

export interface AlbumListItem {
  slug: string;
  title: string;
  date: string;
  draft: boolean;
  count: number;
  cover?: string;
}

export interface PlayerListItem {
  slug: string;
  name: string;
  district?: string;
  gender?: "female" | "male";
  draft: boolean;
  results: number;
  photo?: string;
  topSeven: boolean;
  international: boolean;
  sections: PlayerSection[];
  card?: "state" | "national" | "international";
}

export interface OfficialListItem {
  id: string;
  name: string;
  role: string;
  level: string;
  photo?: string;
  draft: boolean;
}

export interface OfficialsList {
  levels: Array<{ id: string; title: string; subtitle: string }>;
  officials: OfficialListItem[];
}

export const TOP_SEVEN_SLOTS = ["left-3", "left-2", "left-1", "center", "right-1", "right-2", "right-3"] as const;
export type TopSevenSlot = (typeof TOP_SEVEN_SLOTS)[number];
export type TopSevenLineup = Record<TopSevenSlot, string | null>;

export type Pins = Record<PlayerSection, Record<string, number>> & { "top-seven": Record<string, string> };

export interface District {
  slug: string;
  name: string;
  official?: string;
  order?: string[];
}
export interface DistrictsData {
  districts: District[];
  [k: string]: unknown;
}

export interface Entry {
  data: Record<string, unknown>;
  body: string;
}

export interface AlbumData {
  album: { title: string; date: string; category?: string; city?: string; description?: string; cover?: string; draft: boolean; photos: Array<{ file: string; alt: string; caption?: string }> };
  manifest: Record<string, { id: string; width: number; height: number; widths: number[]; blur: string; hash: string }>;
}
