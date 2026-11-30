import { z } from "zod";

/**
 * "Get added to the website": a player sends their details and a photo; the
 * association receives them by email (with the photo attached) and adds the
 * player in the admin. Checked in the browser and again on the server.
 */
export const JOIN_LEVELS = ["state", "national", "international"] as const;
/** The photo is resized in the browser (max 1200 px); this caps the encoded data URL (~1.2 MB of image). */
export const JOIN_PHOTO_MAX = 1_600_000;

const count = z.coerce.number().int().min(0, "Can't be negative.").max(999, "That's too many.");

export const JoinFields = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(80, "That name is too long."),
    district: z.string().trim().min(2, "Enter your district.").max(60, "Too long."),
    level: z.enum(JOIN_LEVELS, { message: "Choose the level you play at." }),
    gender: z.enum(["female", "male"]).optional(),
    gold: count,
    silver: count,
    bronze: count,
    achievements: z.string().trim().max(1500, "Please keep it under 1,500 characters.").optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9 -]{6,16}$/, "Enter a valid phone number.")
      .optional()
      .or(z.literal("")),
    instagram: z
      .string()
      .trim()
      .regex(/^@?[A-Za-z0-9._]{1,30}$/, "Enter your Instagram username (e.g. @your.name).")
      .optional()
      .or(z.literal("")),
    email: z.string().trim().email("Enter a valid email.").max(120).optional().or(z.literal("")),
    consent: z.literal(true, { message: "Please confirm we may show your photo and details." }),
    photo: z
      .string()
      .max(JOIN_PHOTO_MAX, "The photo is too large.")
      .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Add a photo (JPG, PNG or WebP)."),
  })
  .refine((v) => !!(v.phone || v.instagram || v.email), { message: "Give at least one way to reach you: phone, Instagram or email.", path: ["phone"] });

export type JoinFields = z.infer<typeof JoinFields>;
export type JoinField = keyof JoinFields;

export const JoinSubmission = JoinFields.and(z.object({ startedAt: z.number(), website: z.string().max(0).optional() }));

export function joinErrors(error: z.ZodError): Partial<Record<JoinField, string>> {
  const out: Partial<Record<JoinField, string>> = {};
  for (const i of error.issues) {
    const k = i.path[0] as JoinField;
    if (k && !out[k]) out[k] = i.message;
  }
  return out;
}
