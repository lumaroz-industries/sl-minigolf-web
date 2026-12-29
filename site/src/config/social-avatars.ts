import type { ImageAsset, SocialPlatform } from "@/content/schema";
import { deriveHandle, urlMatchesPlatform } from "./social-platforms";

/** Verified, locally hosted snapshots of the linked accounts' profile pictures.
 * CMS-supplied avatars take precedence. Never use another account's picture. */
const avatars: Record<string, ImageAsset> = {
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
