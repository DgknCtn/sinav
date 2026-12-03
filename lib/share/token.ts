import { createHash, randomBytes } from "node:crypto";

/** 256 bit rastgele anahtar (URL'de); veritabanına yalnızca SHA-256 özeti yazılır. */
export function newShareToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashShareToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Biçimi tutmayan anahtar veritabanına hiç sorulmaz. */
export function isShareToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export const SHARE_DAYS = [1, 7, 30] as const;
export type ShareDays = (typeof SHARE_DAYS)[number];
export const DEFAULT_SHARE_DAYS: ShareDays = 30;
