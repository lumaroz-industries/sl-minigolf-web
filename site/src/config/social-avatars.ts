import type { ImageAsset, SocialPlatform } from "@/content/schema";
import { deriveHandle, urlMatchesPlatform } from "./social-platforms";

/** Verified, locally hosted snapshots of the linked accounts' profile pictures.
 * CMS-supplied avatars take precedence. Never use another account's picture. */
const avatars: Record<string, ImageAsset> = {
  "instagram:@pune_minigolf_association": {
    src: "/social/pune-minigolf-profile.webp",
    alt: "Pune Mini Golf Association Instagram profile picture",
    width: 512,
    height: 512,
  },
  "instagram:@nagpur_minigolf_association": {
    src: "/social/nagpur-minigolf-profile.webp",
    alt: "Nagpur Mini Golf Association Instagram profile picture",
    width: 512,
    height: 512,
  },
  "instagram:@chandrapur_district_minigolf": {
    src: "/social/chandrapur-minigolf-profile.webp",
    alt: "Chandrapur District Mini Golf Association Instagram profile picture",
    width: 512,
    height: 512,
  },
  "instagram:@jalgaon_minigolf_association": {
    src: "/social/jalgaon-minigolf-profile.webp",
    alt: "Jalgaon District Mini Golf Association Instagram profile picture",
    width: 512,
    height: 512,
  },
  "instagram:@minigolf_federation_of_india": {
    src: "/social/federation-of-india-profile.webp",
    alt: "Mini Golf Federation of India Instagram profile picture",
    width: 512,
    height: 512,
  },
  "youtube:@theminigolfjourney": {
    src: "/social/the-mini-golf-journey.webp",
    alt: "The Mini Golf Journey YouTube profile picture",
    width: 160,
    height: 160,
  },
};

export function verifiedSocialAvatar(platform: SocialPlatform, url: string): ImageAsset | undefined {
  if (!urlMatchesPlatform(platform, url)) return undefined;
  const handle = deriveHandle(platform, url)?.toLowerCase();
  return handle ? avatars[`${platform}:${handle}`] : undefined;
}
