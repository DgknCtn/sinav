-- Sistem durumu: zamanlanmış işlerin son çalışma kaydı (kişisel veri içermez).
-- Geri alma: drop table public.system_heartbeats;

create table public.system_heartbeats (
  name text primary key check (name ~ '^[a-z0-9_-]{2,40}$'),
  last_at timestamptz not null default now(),
  ok boolean not null default true,
  -- Yalnızca sayılar ve kısa hata özeti (ör. {"synced":1,"sent":0})
  detail jsonb not null default '{}'::jsonb check (pg_column_size(detail) <= 2000)
);

alter table public.system_heartbeats enable row level security;
-- Oturum açmış kullanıcı durum sayfasında görür; yalnızca sunucu (service_role) yazar
create policy system_heartbeats_select on public.system_heartbeats for select to authenticated using (true);
revoke all on public.system_heartbeats from anon, authenticated;
grant select on public.system_heartbeats to authenticated;
