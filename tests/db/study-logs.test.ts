import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

describe("çalışma günlüğü tablosu", () => {
  let t: Awaited<ReturnType<typeof createTestDb>> & { pa: string };
  beforeAll(async () => {
    const db = await createTestDb();
    await db.db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x');`);
    const pa = (await db.as<{ id: string }>(A, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'A') returning id`, [A])).rows[0].id;
    await db.as(B, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'B')`, [B]);
    t = { ...db, pa };
  });

  it("sahibi ekler ve görür; başkası göremez/ekleyemez", async () => {
    await t.as(A, `insert into public.study_logs (student_profile_id, log_date, subject_code, minutes, questions, correct) values ($1, current_date, 'TYT_MAT_M', 60, 40, 30)`, [t.pa]);
    expect((await t.as(A, "select 1 from public.study_logs")).rows).toHaveLength(1);
    expect((await t.as(B, "select 1 from public.study_logs")).rows).toHaveLength(0);
    await expect(t.as(B, `insert into public.study_logs (student_profile_id, log_date, minutes) values ($1, current_date, 10)`, [t.pa])).rejects.toThrow(/row-level security/);
  });

  it("tutarsız değerler reddedilir", async () => {
    const ins = (sql: string) => t.as(A, `insert into public.study_logs (student_profile_id, log_date, minutes, questions, correct) values ($1, current_date, ${sql})`, [t.pa]);
    await expect(ins("0, null, null")).rejects.toThrow(/check constraint/);
    await expect(ins("30, 10, 11")).rejects.toThrow(/check constraint/);
    await expect(ins("30, null, 5")).rejects.toThrow(/check constraint/);
    await expect(t.as(A, `insert into public.study_logs (student_profile_id, log_date, subject_code, minutes) values ($1, current_date, 'YOK', 10)`, [t.pa])).rejects.toThrow(/foreign key/);
  });
});
