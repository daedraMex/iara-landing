-- Registros de la landing de Iara ("Aparta tu lugar").
-- Córrelo una vez en Supabase → SQL Editor.
--
-- Seguridad: la landing usa la llave PÚBLICA (anon). Con RLS activo y una sola
-- política de INSERT, esa llave puede agregar registros pero NO leerlos,
-- cambiarlos ni borrarlos. Los registros sólo se ven desde el panel de Supabase
-- (o con la llave service_role, que nunca va en la landing).

create table if not exists public.registros (
  id            bigint generated always as identity primary key,
  email         text not null
                check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp      text
                check (whatsapp is null or char_length(whatsapp) <= 30),
  quiere_album  boolean not null default false,
  acepta_avisos boolean not null check (acepta_avisos),
  idioma        text not null check (idioma in ('es', 'es-ES', 'en', 'pt')),
  origen        text check (origen is null or char_length(origen) <= 200), -- utm_source / referrer
  created_at    timestamptz not null default now()
);

-- Un correo, un registro (sin importar mayúsculas). Un duplicado responde 409:
-- la landing lo toma como "ya estabas registrada".
create unique index if not exists registros_email_unico on public.registros (lower(email));

alter table public.registros enable row level security;

drop policy if exists "la landing puede registrar" on public.registros;
create policy "la landing puede registrar"
  on public.registros
  for insert
  to anon
  with check (true);

-- Sin políticas de select / update / delete para anon: nadie con la llave
-- pública puede leer la lista.

-- Para ver cuántos van (en el SQL Editor):
--   select count(*), count(*) filter (where quiere_album) as album, idioma
--   from public.registros group by rollup (idioma);

-- Sin estos permisos, Supabase responde 401 (42501) aunque la política RLS exista.
-- Solo INSERT: la llave pública nunca debe poder leer la lista.
grant usage on schema public to anon;
grant insert on public.registros to anon;
