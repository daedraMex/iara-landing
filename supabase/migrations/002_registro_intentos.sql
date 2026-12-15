-- Intentos de registro por IP (para limitar spam).
-- Sólo guarda el hash sha256(IP_SALT + ip), nunca la IP en claro.
-- La usa únicamente la Edge Function `registrar` con service role.
-- Se puede correr en cualquier momento.

create table if not exists public.registro_intentos (
  ip_hash    text not null,
  created_at timestamptz not null default now()
);

create index if not exists registro_intentos_ip_hash_created_at_idx
  on public.registro_intentos (ip_hash, created_at);

alter table public.registro_intentos enable row level security;

-- Sin políticas: nadie con anon/authenticated puede leer ni escribir.
-- Revocamos cualquier permiso que Supabase haya otorgado por defecto a anon.
revoke all on table public.registro_intentos from public, anon, authenticated;

-- Sólo la Edge Function con service role necesita leer, insertar y borrar.
grant select, insert, delete on table public.registro_intentos to service_role;

grant usage on schema public to service_role;
grant insert on public.registros to service_role;
