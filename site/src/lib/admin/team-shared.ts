/** Team details shared by the admin's server and browser code. */

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  instagram?: { url: string; handle: string };
  /** Cut-out photo (from the Social Media page) or the portrait. */
  photo?: { src: string; width: number; height: number; cutout: boolean };
}

/** Instagram direct-message link for a profile URL. */
export const dmLink = (url: string) => {
  const user = new URL(url).pathname.split("/").filter(Boolean)[0];
  return user ? `https://ig.me/m/${user}` : url;
};

export const ADMIN_VERSION = "1.0";
