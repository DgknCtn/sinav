-- İçe aktarma onayı ve sınav düzenleme: tek transaction, RLS altında (security invoker).

-- ---------------------------------------------------------------------------
-- Konu bul/oluştur
-- ---------------------------------------------------------------------------
create function public.ensure_topic(
  p_profile_id uuid,
  p_subject_code text,
  p_name text,
  p_alias text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_name is null or btrim(p_name) = '' then
    return null;
  end if;

  insert into public.topics (student_profile_id, subject_code, name)
  values (p_profile_id, p_subject_code, btrim(p_name))
  on conflict (student_profile_id, subject_code, name) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.topics
    where student_profile_id = p_profile_id and subject_code = p_subject_code and name = btrim(p_name);
  end if;

  if p_alias is not null and p_alias <> btrim(p_name) then
    update public.topics
    set aliases = array_append(aliases, p_alias)
    where id = v_id and not (p_alias = any (aliases));
  end if;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Sınav başlık alanlarını JSON'dan uygular (insert/update ortak)
-- ---------------------------------------------------------------------------
create function public.insert_subject_results(p_exam_id uuid, p_rows jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.exam_subject_results (
    exam_id, subject_code, parent_subject_code, is_group_total, source_subject_name,
    question_count, correct_count, incorrect_count, blank_count,
    net, computed_net, net_formula_version, reference_avg
  )
  select
    p_exam_id, r.subject_code, r.parent_subject_code, coalesce(r.is_group_total, false), r.source_subject_name,
    r.question_count, r.correct_count, r.incorrect_count, r.blank_count,
    r.net, r.computed_net, r.net_formula_version, r.reference_avg
  from jsonb_populate_recordset(null::public.exam_subject_results, coalesce(p_rows, '[]'::jsonb)) r;
$$;

-- ---------------------------------------------------------------------------
-- İçe aktarmayı onayla
-- payload: { source_kind, exam{}, subjects[], questions[], history[], upgrade_exam_id, corrections }
-- ---------------------------------------------------------------------------
create function public.confirm_import(p_import_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_job public.import_jobs%rowtype;
  e public.exams;
  v_exam_id uuid;
  v_upgrade uuid := nullif(p_payload ->> 'upgrade_exam_id', '')::uuid;
  v_source public.exam_source_kind := coalesce(p_payload ->> 'source_kind', 'pdf')::public.exam_source_kind;
  v_q jsonb;
  v_h jsonb;
  v_topic uuid;
  v_hist_id uuid;
begin
  select * into v_job from public.import_jobs where id = p_import_id for update;
  if not found then
    raise exception 'import_not_found' using errcode = 'P0002';
  end if;
  -- İdempotent: tekrar gönderilen onay yeni kayıt oluşturmaz
  if v_job.status = 'completed' then
    return v_job.exam_id;
  end if;
  if v_job.status <> 'awaiting_confirmation' then
    raise exception 'import_not_confirmable';
  end if;

  e := jsonb_populate_record(null::public.exams, p_payload -> 'exam');

  if v_upgrade is not null then
    update public.exams set
      exam_type = e.exam_type, exam_name = e.exam_name, exam_name_normalized = e.exam_name_normalized,
      exam_date = e.exam_date, booklet = e.booklet,
      question_count = e.question_count, correct_count = e.correct_count,
      incorrect_count = e.incorrect_count, blank_count = e.blank_count, total_net = e.total_net,
      score = e.score, score_type = e.score_type, score_coefficient_note = e.score_coefficient_note,
      score_details = e.score_details,
      rank_general = e.rank_general, rank_institution = e.rank_institution,
      rank_branch = e.rank_branch, rank_class = e.rank_class,
      participants_general = e.participants_general, participants_institution = e.participants_institution,
      participants_branch = e.participants_branch, participants_class = e.participants_class,
      osym_equivalent_ranks = e.osym_equivalent_ranks,
      source_kind = v_source, import_status = 'verified'
    where id = v_upgrade
      and student_profile_id = v_job.student_profile_id
      and source_kind = 'history_table'
    returning id into v_exam_id;

    if v_exam_id is null then
      raise exception 'upgrade_target_invalid';
    end if;
    delete from public.exam_subject_results where exam_id = v_exam_id;
    insert into public.exam_revisions (exam_id, changed_by, change_kind, changed_fields)
    values (v_exam_id, (select auth.uid()), 'upgrade_from_history', jsonb_build_object('import_id', p_import_id));
  else
    insert into public.exams (
      student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date, booklet,
      question_count, correct_count, incorrect_count, blank_count, total_net,
      score, score_type, score_coefficient_note, score_details,
      rank_general, rank_institution, rank_branch, rank_class,
      participants_general, participants_institution, participants_branch, participants_class,
      osym_equivalent_ranks, source_kind, import_status
    ) values (
      v_job.student_profile_id, e.exam_type, e.exam_name, e.exam_name_normalized, e.exam_date, e.booklet,
      e.question_count, e.correct_count, e.incorrect_count, e.blank_count, e.total_net,
      e.score, e.score_type, e.score_coefficient_note, e.score_details,
      e.rank_general, e.rank_institution, e.rank_branch, e.rank_class,
      e.participants_general, e.participants_institution, e.participants_branch, e.participants_class,
      e.osym_equivalent_ranks, v_source, 'verified'
    )
    returning id into v_exam_id;
  end if;

  perform public.insert_subject_results(v_exam_id, p_payload -> 'subjects');

  -- Soru bazlı sonuçlar ve konu kataloğu
  for v_q in select * from jsonb_array_elements(coalesce(p_payload -> 'questions', '[]'::jsonb)) loop
    v_topic := nullif(v_q ->> 'topic_id', '')::uuid;
    if v_topic is null then
      v_topic := public.ensure_topic(
        v_job.student_profile_id, v_q ->> 'subject_code', v_q ->> 'topic_name', v_q ->> 'source_topic_label'
      );
    end if;
    insert into public.exam_question_results (
      exam_id, subject_code, question_no, topic_id, source_topic_label,
      correct_answer, student_answer, outcome
    ) values (
      v_exam_id, v_q ->> 'subject_code', (v_q ->> 'question_no')::int, v_topic, v_q ->> 'source_topic_label',
      v_q ->> 'correct_answer', v_q ->> 'student_answer', (v_q ->> 'outcome')::public.question_outcome
    );
  end loop;

  -- "Son N sınav" tablosundan kısmi (özet) kayıtlar
  for v_h in select * from jsonb_array_elements(coalesce(p_payload -> 'history', '[]'::jsonb)) loop
    insert into public.exams (
      student_profile_id, exam_type, exam_name, exam_name_normalized, exam_date,
      total_net, rank_general, participants_general, source_kind, import_status
    ) values (
      v_job.student_profile_id, e.exam_type, v_h ->> 'exam_name', v_h ->> 'exam_name_normalized',
      (v_h ->> 'exam_date')::date, (v_h ->> 'total_net')::numeric,
      (v_h ->> 'rank_general')::int, (v_h ->> 'participants_general')::int,
      'history_table', 'verified'
    )
    returning id into v_hist_id;
    perform public.insert_subject_results(v_hist_id, v_h -> 'subjects');
  end loop;

  if v_job.document_id is not null then
    update public.uploaded_documents
    set exam_id = v_exam_id, processing_status = 'linked'
    where id = v_job.document_id;
  end if;

  if p_payload ? 'corrections' and jsonb_typeof(p_payload -> 'corrections') = 'object'
     and p_payload -> 'corrections' <> '{}'::jsonb then
    insert into public.exam_revisions (exam_id, changed_by, change_kind, changed_fields, reason)
    values (v_exam_id, (select auth.uid()), 'import_correction', p_payload -> 'corrections',
            'İçe aktarma sırasında kullanıcı düzeltmesi');
  end if;

  update public.import_jobs
  set status = 'completed', exam_id = v_exam_id, completed_at = now(),
      purge_after = now() + interval '30 days'
  where id = p_import_id;

  return v_exam_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Kayıtlı sınavı düzenle (başlık + ders sonuçları) ve revizyon kaydı oluştur
-- payload: { exam{}, subjects[], changed_fields{}, reason }
-- ---------------------------------------------------------------------------
create function public.update_exam(p_exam_id uuid, p_payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  e public.exams;
begin
  e := jsonb_populate_record(null::public.exams, p_payload -> 'exam');

  update public.exams set
    exam_type = e.exam_type, exam_name = e.exam_name, exam_name_normalized = e.exam_name_normalized,
    exam_date = e.exam_date, booklet = e.booklet,
    question_count = e.question_count, correct_count = e.correct_count,
    incorrect_count = e.incorrect_count, blank_count = e.blank_count, total_net = e.total_net,
    score = e.score, score_type = e.score_type,
    rank_general = e.rank_general, rank_institution = e.rank_institution,
    rank_branch = e.rank_branch, rank_class = e.rank_class,
    participants_general = e.participants_general, participants_institution = e.participants_institution,
    participants_branch = e.participants_branch, participants_class = e.participants_class
  where id = p_exam_id;

  if not found then
    raise exception 'exam_not_found' using errcode = 'P0002';
  end if;

  if p_payload ? 'subjects' then
    delete from public.exam_subject_results where exam_id = p_exam_id;
    perform public.insert_subject_results(p_exam_id, p_payload -> 'subjects');
  end if;

  insert into public.exam_revisions (exam_id, changed_by, change_kind, changed_fields, reason)
  values (p_exam_id, (select auth.uid()), 'edit', coalesce(p_payload -> 'changed_fields', '{}'::jsonb),
          nullif(p_payload ->> 'reason', ''));
end;
$$;

revoke execute on function public.ensure_topic(uuid, text, text, text) from public, anon;
revoke execute on function public.insert_subject_results(uuid, jsonb) from public, anon;
revoke execute on function public.confirm_import(uuid, jsonb) from public, anon;
revoke execute on function public.update_exam(uuid, jsonb) from public, anon;
grant execute on function public.ensure_topic(uuid, text, text, text) to authenticated;
grant execute on function public.insert_subject_results(uuid, jsonb) to authenticated;
grant execute on function public.confirm_import(uuid, jsonb) to authenticated;
grant execute on function public.update_exam(uuid, jsonb) to authenticated;
