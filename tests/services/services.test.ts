import { describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const profileId = "p1";

describe("haftalık plan servisi", () => {
  const recs = [
    { id: "r1", status: "pending", subject_code: "TYT_MAT_M", topic_id: "t1", recommendation_type: "review", topics: { name: "Oran" } },
    { id: "r2", status: "completed", subject_code: "TYT_FIZ", topic_id: "t2", recommendation_type: "practice", topics: { name: "Optik" } },
    { id: "r3", status: "pending", subject_code: "TYT_KIM", topic_id: "t3", recommendation_type: "practice", topics: { name: "Mol" } },
  ];

  it("önerilerden yalnızca bekleyen ve haftaya eklenmemiş olanları görev yapar", async () => {
    const { fillWeekFromRecommendations } = await import("@/lib/plan/service");
    const fake = fakeSupabase((c) => {
      if (c.table === "study_recommendations") return { data: recs };
      if (c.table === "study_tasks" && c.op === "select") return { data: [{ id: "x", recommendation_id: "r1", sort_order: 1 }] };
      return { data: null };
    });
    const added = await fillWeekFromRecommendations({ supabase: fake.supabase, profileId }, "2026-11-23");
    expect(added).toBe(1);
    const insert = fake.calls.find((c) => c.table === "study_tasks" && c.op === "insert");
    expect(insert?.payload).toEqual([
      expect.objectContaining({ recommendation_id: "r3", title: "Mol — soru pratiği", week_start: "2026-11-23", sort_order: 2 }),
    ]);
  });

  it("görev tamamlanınca bağlı öneri de tamamlanır, geri alınınca listeye döner", async () => {
    const { setTaskDone } = await import("@/lib/plan/service");
    const fake = fakeSupabase((c) => (c.table === "study_tasks" ? { data: { recommendation_id: "r1" } } : { data: [{ id: "r1" }] }));
    await setTaskDone({ supabase: fake.supabase, profileId }, "task", true);
    await setTaskDone({ supabase: fake.supabase, profileId }, "task", false);
    const recUpdates = fake.calls.filter((c) => c.table === "study_recommendations" && c.op === "update").map((c) => (c.payload as { status: string }).status);
    expect(recUpdates).toEqual(["completed", "pending"]);
  });

  it("tek öneri plana eklenir; aynı hafta tekrar eklenmez, bekleyen olmayan reddedilir", async () => {
    const { addRecommendationToWeek } = await import("@/lib/plan/service");
    const fake = fakeSupabase((c) => {
      if (c.table === "study_recommendations") return { data: recs };
      if (c.table === "study_tasks" && c.op === "select") return { data: [{ id: "x", recommendation_id: "r1", sort_order: 4 }] };
      return { data: null };
    });
    const ctx = { supabase: fake.supabase, profileId };
    expect(await addRecommendationToWeek(ctx, "2026-11-23", "r3")).toEqual({ ok: true, already: false });
    expect(fake.calls.find((c) => c.table === "study_tasks" && c.op === "insert")?.payload).toEqual(
      expect.objectContaining({ recommendation_id: "r3", title: "Mol — soru pratiği", week_start: "2026-11-23", sort_order: 5 }),
    );
    expect(await addRecommendationToWeek(ctx, "2026-11-23", "r1")).toEqual({ ok: true, already: true });
    expect(await addRecommendationToWeek(ctx, "2026-11-23", "r2")).toMatchObject({ ok: false });
    expect(fake.calls.filter((c) => c.op === "insert")).toHaveLength(1);
  });

  it("elle görev boş başlıkla eklenmez", async () => {
    const { addManualTask } = await import("@/lib/plan/service");
    const fake = fakeSupabase();
    const r = await addManualTask({ supabase: fake.supabase, profileId }, "2026-11-23", { title: "  ", subject_code: "" });
    expect(r).toMatchObject({ ok: false, message: "Görev adı gerekli." });
    expect(fake.calls).toHaveLength(0);
  });
});

describe("ders hedefleri", () => {
  it("hedef netin dersin soru sayısını aşmasına izin vermez", async () => {
    const { saveSubjectTarget } = await import("@/lib/targets/service");
    const fake = fakeSupabase();
    const r = await saveSubjectTarget({ supabase: fake.supabase, profileId }, { subject_code: "TYT_GEO", target_net: "12", due_date: "" });
    expect(r).toEqual({ ok: false, message: "Geometri için hedef en fazla 10 net olabilir." });
  });

  it("aynı ders için hedefi günceller (upsert) ve virgüllü sayıyı kabul eder", async () => {
    const { saveSubjectTarget } = await import("@/lib/targets/service");
    const fake = fakeSupabase();
    expect(await saveSubjectTarget({ supabase: fake.supabase, profileId }, { subject_code: "TYT_MAT", target_net: "30,5", due_date: "2027-03-01" })).toEqual({ ok: true });
    expect(fake.calls[0]).toMatchObject({
      op: "upsert",
      payload: { subject_code: "TYT_MAT", target_net: 30.5, due_date: "2027-03-01", student_profile_id: profileId },
      options: { onConflict: "student_profile_id,subject_code" },
    });
  });
});

describe("hesap verisi", () => {
  const ctx = (s: ReturnType<typeof fakeSupabase>) => ({ supabase: s.supabase, profileId, userId: "u1" });

  it("tüm veriyi silerken dosyaları sayfa sayfa siler, sonra profili siler", async () => {
    const { deleteAllData } = await import("@/lib/account/service");
    const fake = fakeSupabase();
    let left = 230;
    fake.onStorage((op, arg) => {
      if (op === "list") return { data: Array.from({ length: Math.min(100, left) }, (_, i) => ({ name: `${left}-${i}.pdf` })) };
      left -= (arg as string[]).length;
      return {};
    });
    await deleteAllData(ctx(fake));
    expect(fake.storageCalls.filter((c) => c.op === "remove")).toHaveLength(3);
    // Kullanıcıya bağlı bildirim cihazları da silinir (tercih ve kuyruk profille birlikte gider)
    expect(fake.calls.some((c) => c.table === "push_subscriptions" && c.op === "delete")).toBe(true);
    expect(fake.calls.at(-1)).toMatchObject({ table: "student_profiles", op: "delete" });
  });

  it("dosya silinemezse profili silmez", async () => {
    const { deleteAllData } = await import("@/lib/account/service");
    const fake = fakeSupabase();
    fake.onStorage((op) => (op === "list" ? { data: [{ name: "a.pdf" }] } : { error: new Error("depolama") }));
    await expect(deleteAllData(ctx(fake))).rejects.toThrow("PDF'ler silinemedi.");
    expect(fake.calls.some((c) => c.table === "student_profiles" && c.op === "delete")).toBe(false);
  });

  it("dışa aktarmada bir sorgu başarısız olursa eksik döküm üretmez", async () => {
    const { exportAllData } = await import("@/lib/account/service");
    const fake = fakeSupabase((c) => (c.table === "topics" ? { error: new Error("ağ") } : { data: [] }));
    await expect(exportAllData(ctx(fake))).rejects.toThrow("ağ");
  });
});

describe("API yardımcıları", () => {
  it("beklenmeyen hata JSON 500 olarak döner", async () => {
    const { withErrorHandling, isUuid } = await import("@/lib/auth/api");
    const handler = withErrorHandling("test", async () => {
      throw new Error("patladı");
    });
    const res = await handler();
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: "server_error" });
    expect(isUuid("00000000-0000-0000-0000-000000000000")).toBe(true);
    expect(isUuid("../etc")).toBe(false);
  });
});

describe("filtreler", () => {
  it("geçersiz değerleri yok sayar, sınırları uygular", async () => {
    const { parseFilters } = await import("@/lib/analytics/filters");
    expect(parseFilters({ type: "TYT", last: "5", from: "2026-01-01", to: "bozuk", q: "  Deneme ", ranked: "1", source: "pdf" })).toEqual({
      type: "TYT",
      last: 5,
      from: "2026-01-01",
      to: null,
      q: "Deneme",
      ranked: true,
      source: "pdf",
    });
    expect(parseFilters({ type: "LGS", last: "500", source: "x" })).toMatchObject({ type: null, last: null, source: undefined });
    expect(parseFilters({ type: ["AYT", "TYT"] }).type).toBe("AYT");
  });
});
