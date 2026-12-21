import { z } from "zod";

export const uuidSchema = z.uuid();

/** Values that may be missing must be explicit "unknown", never guessed. */
export const UNKNOWN = "unknown" as const;
export const knownOrUnknown = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.literal(UNKNOWN)]);

export const regionSchema = z.enum(["flanders", "brussels", "wallonia"]);
export type Region = z.infer<typeof regionSchema>;

export const REGION_LABELS: Record<Region, string> = {
  flanders: "Flanders",
  brussels: "Brussels-Capital Region",
  wallonia: "Wallonia",
};

export const languageSchema = z.enum(["nl", "fr", "en", "de"]);
export type Language = z.infer<typeof languageSchema>;

export const LANGUAGE_LABELS: Record<Language, string> = {
  nl: "Dutch",
  fr: "French",
  en: "English",
  de: "German",
};
