import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const HASH = "c".repeat(64);

describe("deneme takvimi", () => {
  let t: Awaited<ReturnType<typeof createTestDb>> & { pa: string };
  const anon = async <T,>(sql: string, params: unknown[] = []) => {
    await t.db.exec("reset role; set role anon;");
    try {
      return await t.db.query<T>(sql, params);
    } finally {
      await t.db.exec("reset role");
    }
  };

  beforeAll(async () => {
    const db = await createTestDb();
    await db.db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x');`);
    const pa = (await db.as<{ id: string }>(A, `insert into public.student_profiles (owner_user_id, display_name, yks_date) values ($1,'Ece Yılmaz','2027-06-19') returning id`, [A])).rows[0].id;
    await db.as(B, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'B')`, [B]);
    t = { ...db, pa };
    await t.as(A, `insert into public.planned_exams (student_profile_id, exam_date, exam_type, name, start_time) values ($1, current_date + 7, 'TYT', 'Yakında', '10:15'), ($1, current_date - 90, 'TYT', 'Çok eski', null)`, [pa]);
    await t.as(A, `insert into public.calendar_feeds (student_profile_id, token_hash) values ($1, $2)`, [pa, HASH]);
  });

  it("takvim uygulaması oturumsuz okur: son 60 gün ve sonrası, sonuç ve ad yok", async () => {
    const r = (await anon<{ f: { events: { name: string }[]; yks_date: string } }>("select public.get_calendar_feed($1) as f", [HASH])).rows[0].f;
    expect(r.events.map((e) => e.name)).toEqual(["Yakında"]);
    expect(r.yks_date).toBe("2027-06-19");
    expect(JSON.stringify(r)).not.toMatch(/Ece|Yılmaz|net/);
  });

  it("iptal edilen ya da yanlış bağlantı boş döner; ziyaretçi tabloları okuyamaz", async () => {
    expect((await anon<{ f: unknown }>("select public.get_calendar_feed($1) as f", ["d".repeat(64)])).rows[0].f).toBeNull();
    await expect(anon("select * from public.calendar_feeds")).rejects.toThrow(/permission denied/);
    await expect(anon("select * from public.planned_exams")).rejects.toThrow(/permission denied/);
    await t.as(A, "update public.calendar_feeds set revoked_at = now()");
    expect((await anon<{ f: unknown }>("select public.get_calendar_feed($1) as f", [HASH])).rows[0].f).toBeNull();
  });

  it("başkası göremez ve ekleyemez; sahip bağlantı anahtarını değiştiremez", async () => {
    expect((await t.as(B, "select 1 from public.planned_exams")).rows).toHaveLength(0);
    await expect(
      t.as(B, `insert into public.planned_exams (student_profile_id, exam_date, exam_type, name) values ($1, current_date, 'TYT', 'x')`, [t.pa]),
    ).rejects.toThrow(/row-level security/);
    await expect(t.as(A, `update public.calendar_feeds set token_hash = $1`, ["e".repeat(64)])).rejects.toThrow(/permission denied/);
  });

  it("boş ad ve geçersiz tür reddedilir", async () => {
    await expect(t.as(A, `insert into public.planned_exams (student_profile_id, exam_date, exam_type, name) values ($1, current_date, 'TYT', '  ')`, [t.pa])).rejects.toThrow(/check constraint/);
    await expect(t.as(A, `insert into public.planned_exams (student_profile_id, exam_date, exam_type, name) values ($1, current_date, 'LGS', 'x')`, [t.pa])).rejects.toThrow(/check constraint/);
  });
});
