import { describe, expect, it } from "vitest";
import { hashShareToken, isShareToken, newShareToken } from "@/lib/share/token";

describe("paylaşım anahtarı", () => {
  it("256 bit, URL güvenli; özet 64 hane hex ve deterministik", () => {
    const t = newShareToken();
    expect(isShareToken(t)).toBe(true);
    expect(newShareToken()).not.toBe(t);
    expect(hashShareToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashShareToken(t)).toBe(hashShareToken(t));
  });

  it("biçimi tutmayan anahtar reddedilir", () => {
    for (const bad of ["", "kisa", "a".repeat(42), "a".repeat(44), `${"a".repeat(42)}/`, `${"a".repeat(42)}=`]) {
      expect(isShareToken(bad)).toBe(false);
    }
  });
});
