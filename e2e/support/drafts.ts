/** API ile hızlı veri oluşturmak için tutarlı (doğrulamadan geçen) TYT taslağı. */
export function tytDraft(name: string, date: string, opts: { wrongOran?: number } = {}) {
  const wrongOran = opts.wrongOran ?? 3;
  const leaf = (code: string, parent: string | null, n: number, c: number, w: number) => ({
    subject_code: code,
    parent_subject_code: parent,
    is_group_total: parent === null,
    source_subject_name: null,
    question_count: n,
    correct_count: c,
    incorrect_count: w,
    blank_count: n - c - w,
    net: Math.round((c - w / 4) * 100) / 100,
    computed_net: Math.round((c - w / 4) * 100) / 100,
    // Karnedeki "ORT" (deneme ortalaması): sorunun yarısı
    reference_avg: Math.round(n * 0.5 * 100) / 100,
  });
  const mat = leaf("TYT_MAT_M", "TYT_MAT", 30, 30 - wrongOran - 2, wrongOran);
  const geo = leaf("TYT_GEO", "TYT_MAT", 10, 8, 1);
  const matGroup = {
    ...leaf("TYT_MAT", null, 40, mat.correct_count + geo.correct_count, mat.incorrect_count + geo.incorrect_count),
    blank_count: mat.blank_count + geo.blank_count,
  };
  const tr = leaf("TYT_TR", null, 40, 30, 6);
  // Oran Orantı konusunda tekrarlayan yanlışlar → öneri oluşur
  const questions = Array.from({ length: 30 }, (_, i) => ({
    subject_code: "TYT_MAT_M",
    question_no: i + 1,
    source_topic_label: i < 5 ? "Oran Orantı" : "Temel Kavramlar",
    topic_name: i < 5 ? "Oran Orantı" : "Temel Kavramlar",
    correct_answer: "A",
    student_answer: i < wrongOran ? "B" : i < wrongOran + 2 ? null : "A",
    outcome: i < wrongOran ? "wrong" : i < wrongOran + 2 ? "blank" : "correct",
  }));
  const tops = [tr, matGroup];
  const sum = (k: "question_count" | "correct_count" | "incorrect_count" | "blank_count") => tops.reduce((a, r) => a + (r[k] ?? 0), 0);
  return {
    exam: {
      exam_type: "TYT",
      exam_name: name,
      exam_date: date,
      booklet: "A",
      question_count: sum("question_count"),
      correct_count: sum("correct_count"),
      incorrect_count: sum("incorrect_count"),
      blank_count: sum("blank_count"),
      total_net: Math.round((tr.net + mat.net + geo.net) * 100) / 100,
      score: null,
      score_type: "TYT",
      score_coefficient_note: null,
      rank_general: 12000,
      rank_institution: null,
      rank_branch: null,
      rank_class: null,
      participants_general: 40000,
      participants_institution: null,
      participants_branch: null,
      participants_class: null,
      osym_equivalent_ranks: null,
    },
    student: { name: null, number: null, institution: null, class_name: null },
    subjects: [tr, matGroup, mat, geo],
    questions,
    scores: [],
    history: [],
  };
}
