import { describe, expect, it } from "vitest";
import { formatMinutes, shortMinutes, studyStreak, weekStudy, type StudyLog } from "@/lib/analytics/study-log";

let n = 0;
const log = (date: string, minutes: number, subject: string | null = "TYT_MAT_M", questions: number | null = null, correct: number | null = null): StudyLog => ({
  id: String(++n), log_date: date, subject_code: subject, minutes, questions, correct, note: null,
});

describe("çalışma günlüğü", () => {
  it("süre biçimi", () => {
    expect(formatMinutes(45)).toBe("45 dk");
    expect(formatMinutes(120)).toBe("2 sa");
    expect(formatMinutes(380)).toBe("6 sa 20 dk");
    expect(shortMinutes(45)).toBe("45 dk");
    expect(shortMinutes(90)).toBe("1,5 sa");
    expect(shortMinutes(120)).toBe("2 sa");
  });

  it("seri: bugün ya da dünden geriye kesintisiz günler", () => {
    const logs = [log("2026-12-04", 30), log("2026-12-03", 30), log("2026-12-02", 30), log("2026-11-30", 30)];
    expect(studyStreak(logs, "2026-12-04")).toBe(3);
    // Bugün henüz çalışılmadıysa seri dünden sayılır, bozulmuş sayılmaz
    expect(studyStreak(logs, "2026-12-05")).toBe(3);
    expect(studyStreak(logs, "2026-12-06")).toBe(0);
  });

  it("hafta özeti: toplamlar, yalnızca doğru girilenlerden oran, günler ve ders dağılımı", () => {
    const w = weekStudy(
      [
        log("2026-11-30", 60, "TYT_MAT_M", 40, 30),
        log("2026-11-30", 30, "TYT_TR", 20),
        log("2026-12-02", 90, "TYT_MAT_M", 60, 42),
        log("2026-12-06", 20, null),
        log("2026-12-07", 99, "TYT_TR"), // sonraki hafta
      ],
      "2026-11-30",
    );
    expect(w).toMatchObject({ minutes: 200, questions: 120, activeDays: 3 });
    expect(w.accuracy).toBeCloseTo(72 / 100);
    expect(w.days.map((d) => d.minutes)).toEqual([90, 0, 90, 0, 0, 0, 20]);
    expect(w.subjects).toEqual([
      { code: "TYT_MAT_M", minutes: 150, questions: 100 },
      { code: "TYT_TR", minutes: 30, questions: 20 },
      { code: null, minutes: 20, questions: 0 },
    ]);
  });
});
