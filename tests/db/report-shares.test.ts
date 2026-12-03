import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const HASH = "a".repeat(64);
const OLD = "b".repeat(64);

describe("paylaşılan rapor bağlantıları", () => {
  let t: Awaited<ReturnType<typeof createTestDb>> & { pa: string };

  async function asAnon<T>(sql: string, params: unknown[] = []) {
    await t.db.exec("reset role; set role anon;");
    try {
      return await t.db.query<T>(sql, params);
    } finally {
      await t.db.exec("reset role");
    }
  }

  beforeAll(async () => {
    const db = await createTestDb();
    await db.db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x');`);
    const pa = (
      await db.as<{ id: string }>(A, `insert into public.student_profiles (owner_user_id, display_name, institution_name) values ($1,'Ece Yılmaz','Gizli Kurs') returning id`, [A])
    ).rows[0].id;
    t = { ...db, pa };
    await t.as(A, `insert into public.exams (student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date, source_kind, total_net, import_status) values ($1,'TYT','D1','d1','2026-10-01','manual',70,'verified')`, [pa]);
    await t.as(A, `insert into public.report_shares (student_profile_id, token_hash, expires_at) values ($1, $2, now() + interval '30 days')`, [pa, HASH]);
    await t.as(A, `insert into public.report_shares (student_profile_id, token_hash, expires_at) values ($1, $2, now() + interval '1 day')`, [pa, OLD]);
  });

  it("oturumsuz ziyaretçi geçerli bağlantıyla yalnızca gerekli alanları görür", async () => {
    const r = await asAnon<{ get_shared_report: Record<string, unknown> }>("select public.get_shared_report($1)", [HASH]);
    const report = r.rows[0].get_shared_report;
    expect(report.first_name).toBe("Ece");
    expect((report.exams as unknown[]).length).toBe(1);
    expect(JSON.stringify(report)).not.toMatch(/Yılmaz|Gizli Kurs/);
  });

  it("görüntülenme sayılır", async () => {
    const r = await t.as<{ view_count: number }>(A, "select view_count from public.report_shares where token_hash = $1", [HASH]);
    expect(r.rows[0].view_count).toBe(1);
  });

  it("yanlış, iptal edilmiş ya da süresi dolmuş bağlantı boş döner", async () => {
    expect((await asAnon<{ r: unknown }>("select public.get_shared_report($1) as r", ["c".repeat(64)])).rows[0].r).toBeNull();
    expect((await asAnon<{ r: unknown }>("select public.get_shared_report($1) as r", ["değil-hex"])).rows[0].r).toBeNull();
    await t.as(A, "update public.report_shares set revoked_at = now() where token_hash = $1", [OLD]);
    expect((await asAnon<{ r: unknown }>("select public.get_shared_report($1) as r", [OLD])).rows[0].r).toBeNull();
    await t.db.exec(`update public.report_shares set created_at = now() - interval '40 days', expires_at = now() - interval '10 days' where token_hash = '${HASH}'`);
    expect((await asAnon<{ r: unknown }>("select public.get_shared_report($1) as r", [HASH])).rows[0].r).toBeNull();
  });

  it("ziyaretçi tabloyu doğrudan okuyamaz; başkası görmez; sahip süreyi uzatamaz", async () => {
    await expect(asAnon("select * from public.report_shares")).rejects.toThrow(/permission denied/);
    expect((await t.as(B, "select 1 from public.report_shares")).rows).toHaveLength(0);
    await expect(t.as(A, "update public.report_shares set expires_at = now() + interval '1 year'")).rejects.toThrow(/permission denied/);
  });

  it("30 günden uzun bağlantı oluşturulamaz", async () => {
    await expect(
      t.as(A, `insert into public.report_shares (student_profile_id, token_hash, expires_at) values ($1, $2, now() + interval '60 days')`, [t.pa, "d".repeat(64)]),
    ).rejects.toThrow(/check constraint/);
  });
});
