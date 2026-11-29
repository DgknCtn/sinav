-- Ders bazlı net hedefleri, haftalık çalışma planı ve YKS tarihi.

-- ---------------------------------------------------------------------------
-- YKS tarihi: ÖSYM takvimi açıklanınca kullanıcı girer; boşsa uygulama tahmin eder
-- ---------------------------------------------------------------------------
alter table public.student_profiles add column yks_date date;

-- ---------------------------------------------------------------------------
-- Ders bazlı net hedefleri (ör. "Mart'a kadar TYT Matematik 30 net")
-- ---------------------------------------------------------------------------
create table public.subject_targets (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  target_net numeric(5, 2) not null check (target_net > 0 and target_net <= 120),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_profile_id, subject_code)
);
create trigger subject_targets_updated_at before update on public.subject_targets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Haftalık çalışma planı: önerilerden ya da elle oluşturulan görevler
-- ---------------------------------------------------------------------------
create type public.study_task_status as enum ('todo', 'done');

create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  title text not null check (char_length(title) between 1 and 160),
  subject_code text references public.subjects (code),
  topic_id uuid references public.topics (id) on delete set null,
  recommendation_id uuid references public.study_recommendations (id) on delete set null,
  status public.study_task_status not null default 'todo',
  done_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index study_tasks_profile_week_idx on public.study_tasks (student_profile_id, week_start);
create index study_tasks_topic_idx on public.study_tasks (topic_id);
create index study_tasks_recommendation_idx on public.study_tasks (recommendation_id);
-- Aynı öneri aynı haftaya iki kez eklenmez
create unique index study_tasks_week_recommendation_key
  on public.study_tasks (student_profile_id, week_start, recommendation_id)
  where recommendation_id is not null;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.subject_targets enable row level security;
alter table public.study_tasks enable row level security;

create policy subject_targets_owner on public.subject_targets
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

create policy study_tasks_owner on public.study_tasks
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

revoke all on public.subject_targets, public.study_tasks from anon;
grant select, insert, update, delete on public.subject_targets, public.study_tasks to authenticated;
