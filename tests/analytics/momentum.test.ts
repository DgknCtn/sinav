import { describe, expect, it } from "vitest";
import { momentum } from "@/lib/analytics/momentum";
import type { ExamRow } from "@/lib/data/types";

const e = (i: number, net: number, rank: number | null = null, type: "TYT" | "AYT" = "TYT") =>
  ({
    id: `e${i}`,
    exam_type: type,
    exam_name: `D${i}`,
    exam_date: `2026-10-${String(i + 1).padStart(2, "0")}`,
    created_at: `2026-10-${String(i + 1).padStart(2, "0")}T10:00:00Z`,
    total_net: net,
    rank_general: rank,
  }) as unknown as ExamRow;

describe("gidişat", () => {
  it("son 5 adımı ve yükselen yönü verir", () => {
    const m = momentum([e(0, 50), e(1, 55), e(2, 54), e(3, 60), e(4, 63), e(5, 66), e(6, 70)], "TYT")!;
    expect(m.steps).toEqual(["down", "up", "up", "up", "up"]);
    expect(m.direction).toBe("up");
    expect(m.netChange).toBe(4);
  });

  it("küçük dalgalanma sabit sayılır", () => {
    expect(momentum([e(0, 60), e(1, 60.25), e(2, 59.75), e(3, 60)], "TYT")!.direction).toBe("flat");
  });

  it("düşüşü ve sıralama değişimini bildirir (küçük sıra = iyileşme)", () => {
    const m = momentum([e(0, 70, 9000), e(1, 66, 10000), e(2, 61, 12500)], "TYT")!;
    expect(m.direction).toBe("down");
    expect(m.rankChange).toBe(-2500);
  });

  it("tek denemede adım ve değişim yoktur; tür ayrımı korunur", () => {
    const m = momentum([e(0, 40, null, "AYT"), e(1, 70)], "AYT")!;
    expect(m.steps).toEqual([]);
    expect(m.netChange).toBeNull();
    expect(m.direction).toBe("flat");
    expect(momentum([], "TYT")).toBeNull();
  });
});
