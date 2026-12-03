-- Paylaşılabilir, süreli, salt okunur rapor bağlantıları.
-- Bağlantıdaki rastgele anahtar saklanmaz; yalnızca SHA-256 özeti (hex) tutulur.
-- Geri alma:
--   drop function public.get_shared_report(text);
--   drop table public.report_shares;

create table public.report_shares (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  view_count integer not null default 0,
  last_viewed_at timestamptz,
  created_at timestamptz not null default now(),
  -- En fazla 30 gün (+1 gün pay)
  check (expires_at > created_at and expires_at <= created_at + interval '31 days')
);
create index report_shares_profile_idx on public.report_shares (student_profile_id);

alter table public.report_shares enable row level security;

create policy report_shares_select on public.report_shares
  for select to authenticated using (public.owns_profile(student_profile_id));
create policy report_shares_insert on public.report_shares
  for insert to authenticated
  with check (public.owns_profile(student_profile_id) and revoked_at is null and view_count = 0);
create policy report_shares_update on public.report_shares
  for update to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));
create policy report_shares_delete on public.report_shares
  for delete to authenticated using (public.owns_profile(student_profile_id));

revoke all on public.report_shares from anon, authenticated;
grant select, insert, delete on public.report_shares to authenticated;
-- Sahip yalnızca iptal edebilir; süreyi uzatamaz, sayaçları değiştiremez
grant update (revoked_at) on public.report_shares to authenticated;

-- ---------------------------------------------------------------------------
-- Herkese açık okuma: yalnızca geçerli (süresi dolmamış, iptal edilmemiş) bağlantı için
-- raporun ihtiyaç duyduğu alanlar döner. Ad yalnızca ilk kelime; soyad, kurum, sınıf,
-- öğrenci numarası, PDF ve soru düzeyi veri hiç döndürülmez.
-- ---------------------------------------------------------------------------
create or replace function public.get_shared_report(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_share public.report_shares;
  v_profile public.student_profiles;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select * into v_share
  from public.report_shares
  where token_hash = p_token_hash and revoked_at is null and expires_at > now();
  if not found then
    return null;
  end if;

  update public.report_shares
  set view_count = view_count + 1, last_viewed_at = now()
  where id = v_share.id;

  select * into v_profile from public.student_profiles where id = v_share.student_profile_id;

  return jsonb_build_object(
    'first_name', split_part(btrim(v_profile.display_name), ' ', 1),
    'yks_date', v_profile.yks_date,
    'exam_year', v_profile.exam_year,
    'expires_at', v_share.expires_at,
    'exams', coalesce((
      select jsonb_agg(x order by x->>'exam_date', x->>'created_at')
      from (
        select jsonb_build_object(
          'id', e.id,
          'exam_type', e.exam_type,
          'exam_name', e.exam_name,
          'exam_date', e.exam_date,
          'created_at', e.created_at,
          'total_net', e.total_net,
          'rank_general', e.rank_general,
          'participants_general', e.participants_general,
          'question_count', e.question_count,
          'correct_count', e.correct_count,
          'incorrect_count', e.incorrect_count,
          'blank_count', e.blank_count,
          'subjects', coalesce((
            select jsonb_agg(jsonb_build_object(
              'subject_code', s.subject_code,
              'parent_subject_code', s.parent_subject_code,
              'is_group_total', s.is_group_total,
              'question_count', s.question_count,
              'correct_count', s.correct_count,
              'incorrect_count', s.incorrect_count,
              'blank_count', s.blank_count,
              'net', s.net
            ))
            from public.exam_subject_results s
            where s.exam_id = e.id
          ), '[]'::jsonb)
        ) as x
        from public.exams e
        where e.student_profile_id = v_profile.id and e.import_status = 'verified'
        order by e.exam_date desc, e.created_at desc
        limit 60
      ) latest
    ), '[]'::jsonb),
    'focus', coalesce((
      select jsonb_agg(f)
      from (
        select jsonb_build_object('topic', t.name, 'subject_code', r.subject_code, 'reason', r.reason) as f
        from public.study_recommendations r
        left join public.topics t on t.id = r.topic_id
        where r.student_profile_id = v_profile.id and r.status = 'pending'
        order by r.effective_priority desc
        limit 5
      ) top
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.get_shared_report(text) from public;
grant execute on function public.get_shared_report(text) to anon, authenticated;
