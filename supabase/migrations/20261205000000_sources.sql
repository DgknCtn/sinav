-- Otomatik sonuç çekme (Faz 2): kaynak bağlantıları ve görülen sınavlar.
-- Kimlik bilgisi Supabase Vault'ta şifreli durur; tabloda yalnızca Vault kimliği ve maskeli
-- kullanıcı adı tutulur. Kimlik bilgisini yalnızca service_role okuyabilir.
-- Geri alma:
--   drop function public.save_source_credentials(text, text, text, text);
--   drop function public.delete_source_connection(uuid);
--   drop function public.get_source_credentials(uuid);
--   drop trigger source_connections_delete_secret on public.source_connections; drop function public.delete_source_secret();
--   delete from vault.secrets where name like 'source:%';
--   drop table public.source_items; drop table public.source_connections;
--   (notification_outbox olay kısıtı eski listeye döndürülür)

create table public.source_connections (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.student_profiles (id) on delete cascade,
  provider text not null check (provider in ('sinavza')),
  tenancy text not null check (tenancy ~ '^[a-z0-9-]{2,40}$'),
  -- "••••••1226": hangi hesabın bağlı olduğunu gösterir, kimliği açık etmez
  username_hint text not null check (char_length(username_hint) <= 40),
  vault_secret_id uuid not null,
  status text not null default 'active' check (status in ('active', 'auth_failed', 'error')),
  last_run_at timestamptz,
  last_success_at timestamptz,
  -- Kısa, sır içermeyen açıklama
  last_error text check (char_length(last_error) <= 300),
  -- Son çalışmada alınan karne sayısı
  last_found integer,
  -- Bir çalışmaya sığmayan karne kaldı: sonraki saatte devam edilir
  has_backlog boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_profile_id, provider)
);
create trigger source_connections_updated_at before update on public.source_connections
  for each row execute function public.set_updated_at();

-- Kaynakta görülen her sınav bir kez işlenir (aynı karne ikinci kez indirilmez)
create table public.source_items (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.source_connections (id) on delete cascade,
  external_id text not null check (char_length(external_id) <= 64),
  exam_date date,
  exam_type text check (exam_type in ('TYT', 'AYT')),
  status text not null check (status in ('imported', 'existing', 'no_report', 'failed')),
  import_job_id uuid references public.import_jobs (id) on delete set null,
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (connection_id, external_id)
);
create index source_items_connection_idx on public.source_items (connection_id);

alter table public.source_connections enable row level security;
alter table public.source_items enable row level security;

-- Sahip yalnızca görür; ekleme/silme fonksiyonlarla (Vault ile birlikte), güncelleme yalnızca sunucuda
create policy source_connections_select on public.source_connections
  for select to authenticated using (public.owns_profile(student_profile_id));
create policy source_items_select on public.source_items
  for select to authenticated using (
    exists (select 1 from public.source_connections c where c.id = connection_id and public.owns_profile(c.student_profile_id))
  );

revoke all on public.source_connections, public.source_items from anon, authenticated;
grant select on public.source_connections, public.source_items to authenticated;

-- Bağlantı hangi yoldan silinirse silinsin (doğrudan, profil silinince cascade ile, "tüm
-- verileri sil") Vault'taki kimlik bilgisi de silinir; sahipsiz parola kalmaz.
create or replace function public.delete_source_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from vault.secrets where id = old.vault_secret_id;
  return old;
end;
$$;
revoke execute on function public.delete_source_secret() from public, anon, authenticated;
create trigger source_connections_delete_secret after delete on public.source_connections
  for each row execute function public.delete_source_secret();

-- ---------------------------------------------------------------------------
-- Kimlik bilgisini kaydet / güncelle (oturumdaki kullanıcının kendi profili için)
-- ---------------------------------------------------------------------------
create or replace function public.save_source_credentials(p_provider text, p_tenancy text, p_username text, p_password text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile uuid;
  v_conn public.source_connections;
  v_secret text;
  v_hint text;
begin
  select id into v_profile from public.student_profiles
  where owner_user_id = (select auth.uid()) order by created_at limit 1;
  if v_profile is null then
    raise exception 'profile_not_found';
  end if;
  if p_provider <> 'sinavza' or p_tenancy !~ '^[a-z0-9-]{2,40}$'
     or coalesce(char_length(p_username), 0) not between 3 and 100
     or coalesce(char_length(p_password), 0) not between 4 and 200 then
    raise exception 'invalid_credentials_input';
  end if;

  v_secret := jsonb_build_object('username', p_username, 'password', p_password)::text;
  v_hint := repeat('•', greatest(char_length(p_username) - 4, 2)) || right(p_username, 4);

  select * into v_conn from public.source_connections
  where student_profile_id = v_profile and provider = p_provider;

  if found then
    perform vault.update_secret(v_conn.vault_secret_id, v_secret);
    update public.source_connections
    set tenancy = p_tenancy, username_hint = v_hint, status = 'active', last_error = null
    where id = v_conn.id;
    return v_conn.id;
  end if;

  insert into public.source_connections (student_profile_id, provider, tenancy, username_hint, vault_secret_id)
  values (v_profile, p_provider, p_tenancy, v_hint,
          vault.create_secret(v_secret, 'source:' || gen_random_uuid()::text, 'Sınav kaynağı kimlik bilgisi'))
  returning id into v_conn.id;
  return v_conn.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Bağlantıyı ve Vault'taki kimlik bilgisini birlikte siler
-- ---------------------------------------------------------------------------
create or replace function public.delete_source_connection(p_connection_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conn public.source_connections;
begin
  select * into v_conn from public.source_connections where id = p_connection_id;
  if not found or not public.owns_profile(v_conn.student_profile_id) then
    raise exception 'connection_not_found';
  end if;
  -- Vault'taki kimlik bilgisini source_connections_delete_secret tetikleyicisi siler
  delete from public.source_connections where id = v_conn.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Kimlik bilgisini okur: yalnızca sunucu (service_role) senkronu için
-- ---------------------------------------------------------------------------
create or replace function public.get_source_credentials(p_connection_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select s.decrypted_secret::jsonb
  from public.source_connections c
  join vault.decrypted_secrets s on s.id = c.vault_secret_id
  where c.id = p_connection_id;
$$;

revoke execute on function public.save_source_credentials(text, text, text, text) from public, anon;
revoke execute on function public.delete_source_connection(uuid) from public, anon;
revoke execute on function public.get_source_credentials(uuid) from public, anon, authenticated;
grant execute on function public.save_source_credentials(text, text, text, text) to authenticated;
grant execute on function public.delete_source_connection(uuid) to authenticated;
grant execute on function public.get_source_credentials(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Bildirim: otomatik çekilen sonuç onay bekliyor
-- ---------------------------------------------------------------------------
alter table public.notification_outbox drop constraint notification_outbox_event_check;
alter table public.notification_outbox add constraint notification_outbox_event_check
  check (event in ('result_saved', 'weekly_summary', 'record', 'drop', 'plan_behind', 'sync_failed', 'import_ready', 'test'));
