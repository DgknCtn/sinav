-- Sınav Takip — ilk şema
-- Kural: PDF'de bulunmayan değerler NULL tutulur, asla 0 ile doldurulmaz.

-- ---------------------------------------------------------------------------
-- Enum'lar
-- ---------------------------------------------------------------------------
create type public.exam_type as enum ('TYT', 'AYT');
create type public.exam_source_kind as enum ('pdf', 'history_table', 'manual');
create type public.exam_import_status as enum ('draft', 'verified', 'error');
create type public.document_processing_status as enum ('uploaded', 'parsed', 'failed', 'linked');
create type public.import_job_status as enum (
  'queued', 'processing', 'awaiting_confirmation', 'completed', 'failed', 'cancelled'
);
create type public.question_outcome as enum ('correct', 'wrong', 'blank');
create type public.recommendation_type as enum ('review', 'practice', 'analysis');
create type public.recommendation_status as enum ('pending', 'completed', 'postponed');

-- ---------------------------------------------------------------------------
-- Ortak yardımcılar
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Standart ders kataloğu (referans veri, herkes okuyabilir)
-- ---------------------------------------------------------------------------
create table public.subjects (
  code text primary key,
  exam_type public.exam_type not null,
  name text not null,
  parent_code text references public.subjects (code),
  is_group boolean not null default false,
  default_question_count integer,
  sort_order integer not null
);

insert into public.subjects (code, exam_type, name, parent_code, is_group, default_question_count, sort_order) values
  ('TYT_TR',   'TYT', 'Türkçe',          null,      true,  40, 10),
  ('TYT_SOS',  'TYT', 'Sosyal Bilimler', null,      true,  20, 20),
  ('TYT_TAR',  'TYT', 'Tarih',           'TYT_SOS', false,  5, 21),
  ('TYT_COG',  'TYT', 'Coğrafya',        'TYT_SOS', false,  5, 22),
  ('TYT_FEL',  'TYT', 'Felsefe',         'TYT_SOS', false,  5, 23),
  ('TYT_DIN',  'TYT', 'Din Kültürü',     'TYT_SOS', false,  5, 24),
  ('TYT_MAT',  'TYT', 'Matematik',       null,      true,  40, 30),
  ('TYT_MAT_M','TYT', 'Matematik',       'TYT_MAT', false, 30, 31),
  ('TYT_GEO',  'TYT', 'Geometri',        'TYT_MAT', false, 10, 32),
  ('TYT_FEN',  'TYT', 'Fen Bilimleri',   null,      true,  20, 40),
  ('TYT_FIZ',  'TYT', 'Fizik',           'TYT_FEN', false,  7, 41),
  ('TYT_KIM',  'TYT', 'Kimya',           'TYT_FEN', false,  7, 42),
  ('TYT_BIO',  'TYT', 'Biyoloji',        'TYT_FEN', false,  6, 43);
-- AYT dersleri, örnek AYT PDF'i incelendikten sonra ayrı migration ile eklenecek.

-- ---------------------------------------------------------------------------
-- Öğrenci profili (kullanıcı hesabından ayrı)
-- ---------------------------------------------------------------------------
create table public.student_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  exam_year integer check (exam_year between 2020 and 2100),
  student_number text,
  institution_name text,
  class_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index student_profiles_owner_idx on public.student_profiles (owner_user_id);
create trigger student_profiles_updated_at before update on public.student_profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Sınavlar
-- ---------------------------------------------------------------------------
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  exam_type public.exam_type not null,
  exam_name text not null,
  exam_name_normalized text not null,
  exam_date date not null,
  booklet text,

  question_count integer check (question_count >= 0),
  correct_count integer check (correct_count >= 0),
  incorrect_count integer check (incorrect_count >= 0),
  blank_count integer check (blank_count >= 0),
  total_net numeric(6, 2),

  score numeric(7, 3),
  score_type text,
  score_coefficient_note text,

  rank_general integer check (rank_general > 0),
  rank_institution integer check (rank_institution > 0),
  rank_branch integer check (rank_branch > 0),
  rank_class integer check (rank_class > 0),
  participants_general integer check (participants_general > 0),
  participants_institution integer check (participants_institution > 0),
  participants_branch integer check (participants_branch > 0),
  participants_class integer check (participants_class > 0),
  osym_equivalent_ranks jsonb,

  source_kind public.exam_source_kind not null,
  source_provider text not null default 'edesis',
  import_status public.exam_import_status not null default 'draft',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint exams_rank_general_le_participants
    check (rank_general is null or participants_general is null or rank_general <= participants_general)
);
create index exams_profile_date_idx on public.exams (student_profile_id, exam_type, exam_date desc);
-- Mükerrer tespiti için (kullanıcı onayıyla yine de ikinci kayıt açılabilir, bu yüzden unique değil)
create index exams_duplicate_lookup_idx
  on public.exams (student_profile_id, exam_type, exam_date, exam_name_normalized);
create trigger exams_updated_at before update on public.exams
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Ders sonuçları (alt dersler + grup toplamları)
-- ---------------------------------------------------------------------------
create table public.exam_subject_results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  parent_subject_code text references public.subjects (code),
  is_group_total boolean not null default false,
  source_subject_name text,
  question_count integer check (question_count >= 0),
  correct_count integer check (correct_count >= 0),
  incorrect_count integer check (incorrect_count >= 0),
  blank_count integer check (blank_count >= 0),
  net numeric(6, 2),            -- kaynak (PDF) değeri
  computed_net numeric(6, 2),   -- formülle hesaplanan değer
  net_formula_version text,
  reference_avg numeric(6, 2),  -- PDF'deki ORT sütunu
  unique (exam_id, subject_code)
);

-- ---------------------------------------------------------------------------
-- Konu kataloğu (profil başına; PDF'deki kesik etiketler alias olarak tutulur)
-- ---------------------------------------------------------------------------
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  name text not null,
  aliases text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (student_profile_id, subject_code, name)
);

-- ---------------------------------------------------------------------------
-- Soru bazlı sonuçlar (konu analizinin tek doğruluk kaynağı)
-- ---------------------------------------------------------------------------
create table public.exam_question_results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  question_no integer not null check (question_no > 0),
  topic_id uuid references public.topics (id) on delete set null,
  source_topic_label text,
  correct_answer text,
  student_answer text,
  outcome public.question_outcome not null,
  unique (exam_id, subject_code, question_no)
);
create index exam_question_results_topic_idx on public.exam_question_results (topic_id);

create view public.exam_topic_results
with (security_invoker = true) as
select
  q.exam_id,
  q.subject_code,
  q.topic_id,
  count(*)::int as question_count,
  count(*) filter (where q.outcome = 'correct')::int as correct_count,
  count(*) filter (where q.outcome = 'wrong')::int as incorrect_count,
  count(*) filter (where q.outcome = 'blank')::int as blank_count
from public.exam_question_results q
where q.topic_id is not null
group by q.exam_id, q.subject_code, q.topic_id;

-- ---------------------------------------------------------------------------
-- Yüklenen PDF'ler ve içe aktarma işleri
-- ---------------------------------------------------------------------------
create table public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  exam_id uuid references public.exams (id) on delete set null,
  storage_key text not null unique,
  original_filename text not null,
  file_size integer not null check (file_size > 0),
  checksum text not null,
  processing_status public.document_processing_status not null default 'uploaded',
  uploaded_at timestamptz not null default now()
);
create index uploaded_documents_checksum_idx on public.uploaded_documents (student_profile_id, checksum);
create index uploaded_documents_exam_idx on public.uploaded_documents (exam_id);

create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  document_id uuid references public.uploaded_documents (id) on delete cascade,
  exam_id uuid references public.exams (id) on delete set null,
  parser_version text,
  status public.import_job_status not null default 'queued',
  extracted_data jsonb,
  field_confidence jsonb,
  validation_errors jsonb not null default '[]',
  warnings jsonb not null default '[]',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  -- Ara sonuçlar süresiz tutulmaz (PRD §7.7)
  purge_after timestamptz
);
create index import_jobs_profile_idx on public.import_jobs (student_profile_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Düzeltme geçmişi
-- ---------------------------------------------------------------------------
create table public.exam_revisions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  changed_by uuid references auth.users (id) on delete set null,
  change_kind text not null, -- 'import_correction' | 'edit' | 'upgrade_from_history'
  changed_fields jsonb not null,
  reason text,
  created_at timestamptz not null default now()
);
create index exam_revisions_exam_idx on public.exam_revisions (exam_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Hedefler ve öneriler
-- ---------------------------------------------------------------------------
create table public.target_goals (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  university_name text not null,
  program_name text not null,
  score_type text,
  target_rank integer check (target_rank > 0),
  exam_year integer check (exam_year between 2020 and 2100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger target_goals_updated_at before update on public.target_goals
  for each row execute function public.set_updated_at();

create table public.study_recommendations (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  subject_code text not null references public.subjects (code),
  topic_id uuid references public.topics (id) on delete cascade,
  recommendation_type public.recommendation_type not null,
  reason text not null,
  priority numeric(5, 3) not null,
  status public.recommendation_status not null default 'pending',
  status_set_by_user boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger study_recommendations_updated_at before update on public.study_recommendations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Yetkilendirme yardımcıları
-- ---------------------------------------------------------------------------
create function public.owns_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.student_profiles sp
    where sp.id = p_profile_id and sp.owner_user_id = (select auth.uid())
  );
$$;

create function public.owns_exam(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.exams e
    join public.student_profiles sp on sp.id = e.student_profile_id
    where e.id = p_exam_id and sp.owner_user_id = (select auth.uid())
  );
$$;

revoke execute on function public.owns_profile(uuid) from public, anon;
revoke execute on function public.owns_exam(uuid) from public, anon;
grant execute on function public.owns_profile(uuid) to authenticated;
grant execute on function public.owns_exam(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.subjects enable row level security;
alter table public.student_profiles enable row level security;
alter table public.exams enable row level security;
alter table public.exam_subject_results enable row level security;
alter table public.topics enable row level security;
alter table public.exam_question_results enable row level security;
alter table public.uploaded_documents enable row level security;
alter table public.import_jobs enable row level security;
alter table public.exam_revisions enable row level security;
alter table public.target_goals enable row level security;
alter table public.study_recommendations enable row level security;

create policy subjects_read on public.subjects
  for select to authenticated using (true);

create policy student_profiles_owner on public.student_profiles
  for all to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

create policy exams_owner on public.exams
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

create policy exam_subject_results_owner on public.exam_subject_results
  for all to authenticated
  using (public.owns_exam(exam_id))
  with check (public.owns_exam(exam_id));

create policy topics_owner on public.topics
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

create policy exam_question_results_owner on public.exam_question_results
  for all to authenticated
  using (public.owns_exam(exam_id))
  with check (public.owns_exam(exam_id));

create policy uploaded_documents_owner on public.uploaded_documents
  for all to authenticated
  using (owner_user_id = (select auth.uid()) and public.owns_profile(student_profile_id))
  with check (owner_user_id = (select auth.uid()) and public.owns_profile(student_profile_id));

create policy import_jobs_owner on public.import_jobs
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

create policy exam_revisions_owner on public.exam_revisions
  for all to authenticated
  using (public.owns_exam(exam_id))
  with check (public.owns_exam(exam_id));

create policy target_goals_owner on public.target_goals
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

create policy study_recommendations_owner on public.study_recommendations
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

-- Anonim rol hiçbir uygulama verisine erişemez
revoke all on all tables in schema public from anon;
grant select on public.subjects to authenticated;
grant select, insert, update, delete on
  public.student_profiles, public.exams, public.exam_subject_results, public.topics,
  public.exam_question_results, public.uploaded_documents, public.import_jobs,
  public.exam_revisions, public.target_goals, public.study_recommendations
  to authenticated;
grant select on public.exam_topic_results to authenticated;

-- ---------------------------------------------------------------------------
-- Özel PDF depolama: yol biçimi  <auth.uid()>/<document_id>.pdf
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exam-pdfs', 'exam-pdfs', false, 15728640, array['application/pdf'])
on conflict (id) do nothing;

create policy exam_pdfs_select on storage.objects
  for select to authenticated
  using (bucket_id = 'exam-pdfs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy exam_pdfs_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'exam-pdfs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy exam_pdfs_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'exam-pdfs' and (storage.foldername(name))[1] = (select auth.uid())::text);
