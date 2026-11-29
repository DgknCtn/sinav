import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

type Db = Awaited<ReturnType<typeof createTestDb>>;

const examJson = (over: Record<string, unknown> = {}) => ({
  exam_type: "TYT",
  exam_name: "Deneme",
  exam_name_normalized: "deneme",
  exam_date: "2026-10-01",
  ...over,
});

async function setup() {
  const t = await createTestDb();
  await t.db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x');`);
  const profile = async (user: string, name: string) =>
    (await t.as<{ id: string }>(user, `insert into public.student_profiles (owner_user_id, display_name) values ($1,$2) returning id`, [user, name])).rows[0].id;
  const pa = await profile(A, "A");
  const pb = await profile(B, "B");
  return { ...t, pa, pb };
}

async function confirm(t: Db, user: string, profile: string, payload: Record<string, unknown>) {
  const job = (
    await t.as<{ id: string }>(user, `insert into public.import_jobs (student_profile_id, status) values ($1,'awaiting_confirmation') returning id`, [profile])
  ).rows[0].id;
  return (await t.as<{ id: string }>(user, `select public.confirm_import($1, $2::jsonb) as id`, [job, JSON.stringify(payload)])).rows[0].id;
}

describe("veri bütünlüğü migration'ı", () => {
  let t: Awaited<ReturnType<typeof setup>>;
  beforeAll(async () => {
    t = await setup();
  });

  it("update_exam ÖSYM eşdeğer sıralamalarını ve katsayı notunu kaydeder, score_details'ı korur", async () => {
    const examId = await confirm(t, A, t.pa, {
      source_kind: "manual",
      exam: examJson({ score_details: [{ score_type: "TYT", rank_general: 10 }], osym_equivalent_ranks: { "2025": 900 } }),
    });
    await t.as(A, `select public.update_exam($1, $2::jsonb)`, [
      examId,
      JSON.stringify({ exam: examJson({ osym_equivalent_ranks: { "2025": 800 }, score_coefficient_note: "OBP hariç" }) }),
    ]);
    const row = (
      await t.as<{ osym_equivalent_ranks: Record<string, number>; score_coefficient_note: string; score_details: unknown[] }>(
        A,
        `select osym_equivalent_ranks, score_coefficient_note, score_details from public.exams where id = $1`,
        [examId],
      )
    ).rows[0];
    expect(row.osym_equivalent_ranks).toEqual({ "2025": 800 });
    expect(row.score_coefficient_note).toBe("OBP hariç");
    expect(row.score_details).toHaveLength(1);
  });

  it("başka profile ait topic_id ile soru sonucu yazılamaz", async () => {
    const foreignTopic = (
      await t.as<{ id: string }>(B, `insert into public.topics (student_profile_id, subject_code, name) values ($1,'TYT_MAT_M','Oran') returning id`, [t.pb])
    ).rows[0].id;
    await expect(
      confirm(t, A, t.pa, {
        source_kind: "manual",
        exam: examJson({ exam_name: "Konu", exam_name_normalized: "konu" }),
        questions: [{ subject_code: "TYT_MAT_M", question_no: 1, topic_id: foreignTopic, outcome: "wrong" }],
      }),
    ).rejects.toThrow(/topic_not_owned/);
  });

  it("düzeltme geçmişi değiştirilemez ve silinemez", async () => {
    const examId = await confirm(t, A, t.pa, { source_kind: "manual", exam: examJson({ exam_name: "Rev", exam_name_normalized: "rev" }) });
    await t.as(A, `select public.update_exam($1, $2::jsonb)`, [examId, JSON.stringify({ exam: examJson({ exam_name: "Rev2", exam_name_normalized: "rev2" }) })]);
    await expect(t.as(A, `update public.exam_revisions set reason = 'x' where exam_id = $1`, [examId])).rejects.toThrow(/permission denied/);
    await expect(t.as(A, `delete from public.exam_revisions where exam_id = $1`, [examId])).rejects.toThrow(/permission denied/);
    // Sınav silinince geçmiş cascade ile gider
    await t.as(A, `delete from public.exams where id = $1`, [examId]);
    expect((await t.db.query(`select 1 from public.exam_revisions where exam_id = $1`, [examId])).rows).toHaveLength(0);
  });

  it("D + Y + B soru sayısını aşamaz; geçersiz puan türü reddedilir", async () => {
    await expect(
      t.as(A, `insert into public.exams (student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date, source_kind, question_count, correct_count, incorrect_count, blank_count) values ($1,'TYT','X','x','2026-01-01','manual',120,100,20,5)`, [t.pa]),
    ).rejects.toThrow(/exams_answers_le_questions/);
    await expect(
      t.as(A, `insert into public.exams (student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date, source_kind, score_type) values ($1,'TYT','X','x','2026-01-01','manual','SAYISAL')`, [t.pa]),
    ).rejects.toThrow(/exams_score_type_valid/);
  });

  it("öneri konu başına tektir; etkin öncelik kullanıcı önceliğini kullanır", async () => {
    const topic = (
      await t.as<{ id: string }>(A, `insert into public.topics (student_profile_id, subject_code, name) values ($1,'TYT_FIZ','Hareket') returning id`, [t.pa])
    ).rows[0].id;
    const insert = `insert into public.study_recommendations (student_profile_id, subject_code, topic_id, recommendation_type, reason, priority) values ($1,'TYT_FIZ',$2,'review','r',0.8)`;
    await t.as(A, insert, [t.pa, topic]);
    await expect(t.as(A, insert, [t.pa, topic])).rejects.toThrow(/study_recommendations_profile_topic_key/);

    await t.as(A, `update public.study_recommendations set user_priority = 2 where topic_id = $1`, [topic]);
    // Yeniden hesaplama yalnızca priority'yi değiştirir; etkin öncelik kullanıcınınkidir
    await t.as(A, `update public.study_recommendations set priority = 0.6 where topic_id = $1`, [topic]);
    const r = (await t.as<{ effective_priority: string }>(A, `select effective_priority from public.study_recommendations where topic_id = $1`, [topic])).rows[0];
    expect(Number(r.effective_priority)).toBe(2);
  });

  it("saklama işi onaylanmamış eski işlerin kişisel verisini siler, yenilere dokunmaz", async () => {
    await t.db.exec(`
      insert into public.import_jobs (student_profile_id, status, extracted_data, created_at)
      values ('${t.pa}', 'awaiting_confirmation', '{"draft":{}}', now() - interval '31 days'),
             ('${t.pa}', 'awaiting_confirmation', '{"draft":{}}', now() - interval '1 day');
    `);
    const purged = (await t.db.query<{ n: number }>(`select public.purge_stale_import_data() as n`)).rows[0].n;
    expect(purged).toBe(1);
    const left = (await t.db.query(`select 1 from public.import_jobs where extracted_data is not null`)).rows;
    expect(left).toHaveLength(1);
  });

  it("saklama işini kullanıcılar çalıştıramaz", async () => {
    await expect(t.as(A, `select public.purge_stale_import_data()`)).rejects.toThrow(/permission denied/);
  });
});
