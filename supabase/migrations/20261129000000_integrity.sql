-- Veri bütünlüğü: düzenleme kaybı, öneri önceliği, eksik indeksler, kısıtlar, saklama süresi.

-- ---------------------------------------------------------------------------
-- Öneriler: kullanıcı önceliği yeniden hesaplamada korunur, konu başına tek öneri
-- ---------------------------------------------------------------------------
alter table public.study_recommendations
  add column user_priority numeric(5, 3) check (user_priority between 0 and 5),
  add column status_changed_at timestamptz,
  add column effective_priority numeric(5, 3) generated always as (coalesce(user_priority, priority)) stored;

-- Olası mükerrerlerden en yenisi kalır
delete from public.study_recommendations r
using public.study_recommendations newer
where r.student_profile_id = newer.student_profile_id
  and r.topic_id = newer.topic_id
  and (r.updated_at, r.id) < (newer.updated_at, newer.id);

alter table public.study_recommendations
  add constraint study_recommendations_profile_topic_key unique (student_profile_id, topic_id);

-- ---------------------------------------------------------------------------
-- RLS koşulları ve yabancı anahtarlar için indeksler
-- ---------------------------------------------------------------------------
create index target_goals_profile_idx on public.target_goals (student_profile_id);
create index study_recommendations_topic_idx on public.study_recommendations (topic_id);
create index uploaded_documents_owner_idx on public.uploaded_documents (owner_user_id);
create index import_jobs_document_idx on public.import_jobs (document_id);
create index import_jobs_exam_idx on public.import_jobs (exam_id);
create index exam_revisions_changed_by_idx on public.exam_revisions (changed_by);

-- ---------------------------------------------------------------------------
-- Düzeltme geçmişi değiştirilemez; yalnızca okunur ve eklenir
-- (sınav silindiğinde cascade ile silinir; referans eylemleri RLS'e takılmaz)
-- ---------------------------------------------------------------------------
drop policy exam_revisions_owner on public.exam_revisions;
create policy exam_revisions_select on public.exam_revisions
  for select to authenticated using (public.owns_exam(exam_id));
create policy exam_revisions_insert on public.exam_revisions
  for insert to authenticated with check (public.owns_exam(exam_id));
revoke update, delete on public.exam_revisions from authenticated;

-- ---------------------------------------------------------------------------
-- Kısıtlar
-- ---------------------------------------------------------------------------
alter table public.exams
  add constraint exams_answers_le_questions check (
    question_count is null or correct_count is null or incorrect_count is null or blank_count is null
    or correct_count + incorrect_count + blank_count <= question_count
  ),
  add constraint exams_score_type_valid check (score_type is null or score_type in ('TYT', 'SAY', 'EA', 'SÖZ', 'DİL')),
  add constraint exams_name_length check (char_length(exam_name) between 1 and 200),
  add constraint exams_booklet_length check (booklet is null or char_length(booklet) <= 20),
  add constraint exams_note_length check (score_coefficient_note is null or char_length(score_coefficient_note) <= 500);

alter table public.exam_subject_results
  add constraint exam_subject_results_answers_le_questions check (
    question_count is null or correct_count is null or incorrect_count is null or blank_count is null
    or correct_count + incorrect_count + blank_count <= question_count
  );

alter table public.target_goals
  add constraint target_goals_score_type_valid check (score_type is null or score_type in ('TYT', 'SAY', 'EA', 'SÖZ', 'DİL'));

alter table public.exam_revisions
  add constraint exam_revisions_change_kind_valid check (change_kind in ('import_correction', 'edit', 'upgrade_from_history')),
  add constraint exam_revisions_reason_length check (reason is null or char_length(reason) <= 500);

alter table public.student_profiles
  add column default_score_type text check (default_score_type in ('SAY', 'EA', 'SÖZ', 'DİL')),
  add constraint student_profiles_name_length check (char_length(display_name) between 1 and 80);

-- Uygulama sınırıyla aynı (4 MB)
update storage.buckets set file_size_limit = 4194304 where id = 'exam-pdfs';

-- ---------------------------------------------------------------------------
-- Konu kimliği yalnızca çağıranın profiline ait olabilir
-- ---------------------------------------------------------------------------
create function public.assert_topic_owner(p_profile_id uuid, p_topic_id uuid)
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_topic_id is null then
    return null;
  end if;
  if not exists (select 1 from public.topics where id = p_topic_id and student_profile_id = p_profile_id) then
    raise exception 'topic_not_owned' using errcode = '42501';
  end if;
  return p_topic_id;
end;
$$;
revoke execute on function public.assert_topic_owner(uuid, uuid) from public, anon;
grant execute on function public.assert_topic_owner(uuid, uuid) to authenticated;

-- confirm_import: soru satırındaki topic_id doğrulanır (gövde aynı, tek fark işaretli satır)
create or replace function public.confirm_import(p_import_id uuid, p_payload jsonb)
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
    v_topic := public.assert_topic_owner(v_job.student_profile_id, nullif(v_q ->> 'topic_id', '')::uuid);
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

-- update_exam: ÖSYM eşdeğer sıralamaları ve katsayı notu artık kaydedilir.
-- score_details PDF'ten gelir ve düzenleme formunda yoktur; payload'da yoksa korunur.
create or replace function public.update_exam(p_exam_id uuid, p_payload jsonb)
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
    score = e.score, score_type = e.score_type, score_coefficient_note = e.score_coefficient_note,
    score_details = case when (p_payload -> 'exam') ? 'score_details' then e.score_details else score_details end,
    rank_general = e.rank_general, rank_institution = e.rank_institution,
    rank_branch = e.rank_branch, rank_class = e.rank_class,
    participants_general = e.participants_general, participants_institution = e.participants_institution,
    participants_branch = e.participants_branch, participants_class = e.participants_class,
    osym_equivalent_ranks = e.osym_equivalent_ranks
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

-- ---------------------------------------------------------------------------
-- Saklama süresi (PRD §7.7): onaylanmamış/iptal edilmiş işlerdeki kişisel veriler 30 gün sonra silinir.
-- Depolamadaki PDF'ler SQL'den silinemez; uygulama bir sonraki yüklemede temizler.
-- ---------------------------------------------------------------------------
create function public.purge_stale_import_data()
returns integer
language sql
security definer
set search_path = ''
as $$
  with purged as (
    update public.import_jobs
    set extracted_data = null, field_confidence = null
    where extracted_data is not null
      and (purge_after < now() or (status <> 'completed' and created_at < now() - interval '30 days'))
    returning 1
  )
  select count(*)::int from purged;
$$;
revoke execute on function public.purge_stale_import_data() from public, anon, authenticated;

-- pg_cron yalnızca Supabase'de bulunur (testlerdeki PGlite'ta yok)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    execute 'create extension if not exists pg_cron';
    execute $cron$select cron.schedule('purge-stale-import-data', '17 3 * * *', 'select public.purge_stale_import_data()')$cron$;
  end if;
end;
$$;
