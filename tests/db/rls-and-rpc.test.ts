import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildConfirmPayload } from "@/lib/import/payload";
import { parseEdesisPdf } from "@/lib/parser/edesis";
import { createTestDb } from "./harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

type Db = Awaited<ReturnType<typeof createTestDb>>;

async function setup() {
  const t = await createTestDb();
  await t.db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x');`);
  const pa = (await t.as<{ id: string }>(A, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'A') returning id`, [A])).rows[0].id;
  const pb = (await t.as<{ id: string }>(B, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'B') returning id`, [B])).rows[0].id;
  return { ...t, pa, pb };
}

async function newJob(t: Db, user: string, profile: string) {
  return (
    await t.as<{ id: string }>(
      user,
      `insert into public.import_jobs (student_profile_id, status) values ($1, 'awaiting_confirmation') returning id`,
      [profile],
    )
  ).rows[0].id;
}

describe("RLS", () => {
  let t: Awaited<ReturnType<typeof setup>>;
  beforeAll(async () => {
    t = await setup();
    await t.as(A, `insert into public.exams (student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date, source_kind) values ($1,'TYT','D','d','2026-10-01','manual')`, [t.pa]);
  });

  it("kullanıcı yalnızca kendi verisini görür", async () => {
    expect((await t.as(A, "select id from public.exams")).rows).toHaveLength(1);
    expect((await t.as(B, "select id from public.exams")).rows).toHaveLength(0);
  });

  it("başka profile yazma engellenir", async () => {
    await expect(
      t.as(B, `insert into public.exams (student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date, source_kind) values ($1,'TYT','x','x','2026-01-01','manual')`, [t.pa]),
    ).rejects.toThrow(/row-level security/);
  });

  it("başka kullanıcının klasörüne PDF yüklenemez", async () => {
    await expect(
      t.as(B, `insert into storage.objects (bucket_id, name) values ('exam-pdfs', $1)`, [`${A}/x.pdf`]),
    ).rejects.toThrow(/row-level security/);
  });

  it("başkasının import işini onaylayamaz", async () => {
    const job = await newJob(t, A, t.pa);
    await expect(
      t.as(B, `select public.confirm_import($1, $2::jsonb)`, [job, JSON.stringify({ exam: {} })]),
    ).rejects.toThrow(/import_not_found/);
  });

  it("anonim rol tablolara erişemez", async () => {
    await t.db.exec("reset role; set role anon");
    await expect(t.db.query("select * from public.exams")).rejects.toThrow(/permission denied/);
    await t.db.exec("reset role");
  });
});

const FIXTURE = "tests/fixtures/private/tyt-mikroorijinal-2026-10-09.pdf";

describe.skipIf(!existsSync(FIXTURE))("confirm_import (gerçek PDF ile)", () => {
  let t: Awaited<ReturnType<typeof setup>>;
  let examId: string;
  let jobId: string;

  beforeAll(async () => {
    t = await setup();
    const parsed = await parseEdesisPdf(new Uint8Array(readFileSync(FIXTURE)));
    jobId = await newJob(t, A, t.pa);
    const payload = buildConfirmPayload({
      draft: parsed.draft,
      original: parsed.draft,
      sourceKind: "pdf",
      options: { historyRows: [1, 2, 3, 4, 5], upgradeExamId: null },
      topics: [],
    });
    examId = (await t.as<{ id: string }>(A, `select public.confirm_import($1, $2::jsonb) as id`, [jobId, JSON.stringify(payload)])).rows[0].id;
  });

  it("sınav, ders ve soru sonuçlarını tek seferde kaydeder", async () => {
    const exam = (await t.as<Record<string, unknown>>(A, "select * from public.exams where id = $1", [examId])).rows[0];
    expect(exam).toMatchObject({ exam_type: "TYT", source_kind: "pdf", import_status: "verified", rank_general: 3965 });
    expect(Number(exam.total_net)).toBe(71.25);
    expect((await t.as(A, "select 1 from public.exam_subject_results where exam_id = $1", [examId])).rows).toHaveLength(13);
    expect((await t.as(A, "select 1 from public.exam_question_results where exam_id = $1", [examId])).rows).toHaveLength(120);
  });

  it("konu kataloğu oluşur ve görünüm toplamları doğrudur", async () => {
    const r = await t.as<{ name: string; question_count: number; correct_count: number; incorrect_count: number }>(
      A,
      `select t.name, v.question_count, v.correct_count, v.incorrect_count
       from public.exam_topic_results v join public.topics t on t.id = v.topic_id
       where v.exam_id = $1 and t.name = 'Paragrafın Ana Düşüncesi'`,
      [examId],
    );
    expect(r.rows[0]).toMatchObject({ question_count: 7, correct_count: 6, incorrect_count: 1 });
  });

  it("geçmiş tablosundan 5 kısmi kayıt oluşturur", async () => {
    const rows = (await t.as<{ exam_name: string; source_kind: string; correct_count: number | null }>(
      A,
      "select exam_name, source_kind, correct_count from public.exams where source_kind = 'history_table' order by exam_date",
    )).rows;
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.correct_count === null)).toBe(true);
  });

  it("aynı onay tekrar gönderilirse yeni kayıt oluşturmaz (idempotent)", async () => {
    const again = (await t.as<{ id: string }>(A, `select public.confirm_import($1, '{}'::jsonb) as id`, [jobId])).rows[0].id;
    expect(again).toBe(examId);
    expect((await t.as(A, "select 1 from public.exams")).rows).toHaveLength(6);
  });

  it("kısmi kayıt sonradan PDF ile yükseltilir", async () => {
    const hist = (await t.as<{ id: string }>(A, "select id from public.exams where exam_name = 'TOPRAK TYT-1'")).rows[0].id;
    const job = await newJob(t, A, t.pa);
    const payload = {
      source_kind: "pdf",
      exam: { exam_type: "TYT", exam_name: "TOPRAK TYT-1", exam_name_normalized: "toprak tyt 1", exam_date: "2026-09-25", correct_count: 50, incorrect_count: 10, blank_count: 60, total_net: 64.75 },
      subjects: [{ subject_code: "TYT_TR", is_group_total: true, question_count: 40, correct_count: 33, incorrect_count: 6, blank_count: 1, net: 31.5 }],
      questions: [],
      history: [],
      upgrade_exam_id: hist,
      corrections: null,
    };
    const id = (await t.as<{ id: string }>(A, `select public.confirm_import($1, $2::jsonb) as id`, [job, JSON.stringify(payload)])).rows[0].id;
    expect(id).toBe(hist);
    const ex = (await t.as<{ source_kind: string; correct_count: number }>(A, "select source_kind, correct_count from public.exams where id = $1", [hist])).rows[0];
    expect(ex).toMatchObject({ source_kind: "pdf", correct_count: 50 });
    expect((await t.as(A, "select 1 from public.exam_revisions where exam_id = $1 and change_kind = 'upgrade_from_history'", [hist])).rows).toHaveLength(1);
  });

  it("update_exam düzeltmeyi kaydeder ve revizyon oluşturur", async () => {
    await t.as(A, `select public.update_exam($1, $2::jsonb)`, [
      examId,
      JSON.stringify({
        exam: { exam_type: "TYT", exam_name: "MİKROORİJİNAL TYT-1", exam_name_normalized: "mikroorijinal tyt 1", exam_date: "2026-10-09", total_net: 71.25, rank_general: 3900, participants_general: 9024 },
        changed_fields: { "exam.rank_general": { from: 3965, to: 3900 } },
        reason: "test",
      }),
    ]);
    const ex = (await t.as<{ rank_general: number }>(A, "select rank_general from public.exams where id = $1", [examId])).rows[0];
    expect(ex.rank_general).toBe(3900);
    // Ders sonuçları gönderilmediyse korunur
    expect((await t.as(A, "select 1 from public.exam_subject_results where exam_id = $1", [examId])).rows).toHaveLength(13);
    expect((await t.as(A, "select 1 from public.exam_revisions where exam_id = $1 and change_kind = 'edit'", [examId])).rows).toHaveLength(1);
  });

  it("sınav silinince ders/soru sonuçları da silinir", async () => {
    await t.as(A, "delete from public.exams where id = $1", [examId]);
    expect((await t.as(A, "select 1 from public.exam_question_results where exam_id = $1", [examId])).rows).toHaveLength(0);
  });
});
