-- Deneme takvimi ve telefon takvimine abonelik (iCalendar).
-- Geri alma:
--   drop function public.get_calendar_feed(text);
--   drop table public.calendar_feeds; drop table public.planned_exams;

create table public.planned_exams (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  exam_date date not null,
  exam_type text not null check (exam_type in ('TYT', 'AYT')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- Türkiye saati; yoksa tüm gün
  start_time time,
  note text check (char_length(note) <= 300),
  -- Sonuç kaydedilince bağlanır (aynı gün + tür)
  exam_id uuid references public.exams (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index planned_exams_profile_date_idx on public.planned_exams (student_profile_id, exam_date);
create trigger planned_exams_updated_at before update on public.planned_exams
  for each row execute function public.set_updated_at();

alter table public.planned_exams enable row level security;
create policy planned_exams_owner on public.planned_exams
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));
revoke all on public.planned_exams from anon;
grant select, insert, update, delete on public.planned_exams to authenticated;

-- ---------------------------------------------------------------------------
-- Abonelik bağlantıları: her telefon için ayrı, iptal edilebilir. Anahtar saklanmaz (SHA-256).
-- ---------------------------------------------------------------------------
create table public.calendar_feeds (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  label text check (char_length(label) <= 60),
  revoked_at timestamptz,
  last_fetched_at timestamptz,
  created_at timestamptz not null default now()
);
create index calendar_feeds_profile_idx on public.calendar_feeds (student_profile_id);

alter table public.calendar_feeds enable row level security;
create policy calendar_feeds_select on public.calendar_feeds
  for select to authenticated using (public.owns_profile(student_profile_id));
create policy calendar_feeds_insert on public.calendar_feeds
  for insert to authenticated with check (public.owns_profile(student_profile_id) and revoked_at is null);
create policy calendar_feeds_update on public.calendar_feeds
  for update to authenticated using (public.owns_profile(student_profile_id)) with check (public.owns_profile(student_profile_id));
revoke all on public.calendar_feeds from anon, authenticated;
grant select, insert on public.calendar_feeds to authenticated;
-- Sahip yalnızca iptal edebilir
grant update (revoked_at) on public.calendar_feeds to authenticated;

-- ---------------------------------------------------------------------------
-- Takvim uygulamalarının oturumsuz okuması: yalnızca geçerli bağlantı için, son 60 gün ve
-- sonrası. Yalnızca takvim için gereken alanlar: sonuç, net, öğrenci adı döndürülmez.
-- ---------------------------------------------------------------------------
create or replace function public.get_calendar_feed(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feed public.calendar_feeds;
  v_profile public.student_profiles;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  select * into v_feed from public.calendar_feeds where token_hash = p_token_hash and revoked_at is null;
  if not found then
    return null;
  end if;
  update public.calendar_feeds set last_fetched_at = now() where id = v_feed.id;
  select * into v_profile from public.student_profiles where id = v_feed.student_profile_id;

  return jsonb_build_object(
    'yks_date', v_profile.yks_date,
    'exam_year', v_profile.exam_year,
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'exam_date', p.exam_date,
        'exam_type', p.exam_type,
        'name', p.name,
        'start_time', p.start_time,
        'note', p.note,
        'updated_at', p.updated_at
      ) order by p.exam_date)
      from public.planned_exams p
      where p.student_profile_id = v_profile.id and p.exam_date >= current_date - 60
    ), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.get_calendar_feed(text) from public;
grant execute on function public.get_calendar_feed(text) to anon, authenticated;
