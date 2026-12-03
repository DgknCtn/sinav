-- Çalışma günlüğü: gün başına ders, süre ve çözülen soru.
-- Geri alma: drop table public.study_logs;

create table public.study_logs (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  log_date date not null,
  -- Boşsa "genel" çalışma (ders seçilmedi)
  subject_code text references public.subjects (code),
  minutes integer not null check (minutes between 1 and 720),
  questions integer check (questions between 0 and 2000),
  correct integer check (correct >= 0 and (questions is null or correct <= questions)),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  check (correct is null or questions is not null)
);
create index study_logs_profile_date_idx on public.study_logs (student_profile_id, log_date);

alter table public.study_logs enable row level security;
create policy study_logs_owner on public.study_logs
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));
revoke all on public.study_logs from anon;
grant select, insert, update, delete on public.study_logs to authenticated;
