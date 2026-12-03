-- Bildirimler: cihaz abonelikleri (Web Push), tercihler ve gönderim kuyruğu (outbox).
-- Geri alma:
--   select cron.unschedule('notify-drain');
--   drop function public.trigger_notify_drain();
--   drop table notification_outbox, notification_prefs, push_subscriptions; drop type notification_status;
--   (Vault sırları: delete from vault.secrets where name in ('notify_drain_url', 'cron_secret');)

-- ---------------------------------------------------------------------------
-- Web Push abonelikleri: tarayıcı/cihaz başına bir satır
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 2000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  device_label text check (char_length(device_label) <= 120),
  created_at timestamptz not null default now(),
  last_success_at timestamptz
);
create index push_subscriptions_owner_idx on public.push_subscriptions (owner_user_id);

-- ---------------------------------------------------------------------------
-- Tercihler: profil başına tek satır (tek hesap modeli)
-- ---------------------------------------------------------------------------
create table public.notification_prefs (
  student_profile_id uuid primary key references public.student_profiles (id) on delete cascade,
  -- Olay → açık/kapalı. Eksik anahtar = açık.
  events jsonb not null default '{}'::jsonb,
  -- Türkiye saati, "HH:MM"; başlangıç > bitiş ise gece yarısını aşar (22:00–08:00)
  quiet_start text not null default '22:00' check (quiet_start ~ '^[0-2][0-9]:[0-5][0-9]$'),
  quiet_end text not null default '08:00' check (quiet_end ~ '^[0-2][0-9]:[0-5][0-9]$'),
  updated_at timestamptz not null default now()
);
create trigger notification_prefs_updated_at before update on public.notification_prefs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Gönderim kuyruğu: her bildirim önce buraya yazılır; idempotency_key aynı olayın
-- iki kez gönderilmesini engeller, başarısız gönderim yeniden denenir.
-- ---------------------------------------------------------------------------
create type public.notification_status as enum ('pending', 'sent', 'failed', 'skipped');

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  event text not null check (event in ('result_saved', 'weekly_summary', 'record', 'drop', 'plan_behind', 'sync_failed', 'test')),
  idempotency_key text not null check (char_length(idempotency_key) <= 200),
  -- Yalnızca bildirim metni ve bağlantı; kişisel ayrıntı tutulmaz
  payload jsonb not null,
  status public.notification_status not null default 'pending',
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  unique (student_profile_id, idempotency_key)
);
create index notification_outbox_due_idx on public.notification_outbox (status, next_attempt_at);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.push_subscriptions enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.notification_outbox enable row level security;

create policy push_subscriptions_owner on public.push_subscriptions
  for all to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

create policy notification_prefs_owner on public.notification_prefs
  for all to authenticated
  using (public.owns_profile(student_profile_id))
  with check (public.owns_profile(student_profile_id));

-- Kullanıcı kendi kuyruğunu yalnızca görür (durum sayfası); kuyruğa yalnızca sunucu (service role) yazar
create policy notification_outbox_select on public.notification_outbox
  for select to authenticated using (public.owns_profile(student_profile_id));

revoke all on public.push_subscriptions, public.notification_prefs, public.notification_outbox from anon;
grant select, insert, update, delete on public.push_subscriptions, public.notification_prefs to authenticated;
grant select on public.notification_outbox to authenticated;

-- ---------------------------------------------------------------------------
-- Saat başı tetikleyici: pg_cron → pg_net → /api/cron/notify
-- Adres ve gizli anahtar repoda değil, Supabase Vault'ta durur:
--   select vault.create_secret('https://<site>/api/cron/notify', 'notify_drain_url');
--   select vault.create_secret('<CRON_SECRET ile aynı>', 'cron_secret');
-- Sırlar yoksa fonksiyon hiçbir şey yapmaz.
-- ---------------------------------------------------------------------------
create or replace function public.trigger_notify_drain()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'notify_drain_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
end;
$$;
revoke execute on function public.trigger_notify_drain() from public, anon, authenticated;

-- pg_cron/pg_net yalnızca Supabase'de bulunur (testlerdeki PGlite'ta yok)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    execute 'create extension if not exists pg_net';
    execute 'create extension if not exists pg_cron';
    execute $cron$select cron.schedule('notify-drain', '5 * * * *', 'select public.trigger_notify_drain()')$cron$;
  end if;
end;
$$;
