-- ============================================================================
-- WhatsApp en formato internacional E.164 (+527296626087).
--
-- ¡¡CORRER DESPUÉS DE DESPLEGAR LA FUNCIÓN NUEVA `registrar`!!
--
-- La función nueva ya normaliza y valida lo que llega de la landing nueva
-- (y acepta el formato viejo mientras se publica). Corre esta migración sólo
-- cuando la Edge Function actualizada ya esté desplegada en Supabase.
--
-- No borra filas: si un número no se puede normalizar a E.164, se guarda
-- whatsapp = null y el registro se conserva.
-- ============================================================================

-- 1) Diagnóstico previo: filas que NO cumplen el formato E.164.
--    (Ejecuta esta consulta antes del update para ver qué se va a corregir.)
--
-- select id, email, whatsapp
-- from public.registros
-- where whatsapp is not null
--   and whatsapp !~ '^\+[1-9][0-9]{7,14}$';

begin;

-- 2) Normalizar las existentes:
--    - quitar espacios, guiones, puntos y paréntesis;
--    - quitar '+' intermedios y colapsar el +52 repetido al inicio
--      (p. ej. '+52 +527296626087' o '+52 527296626087' -> '+527296626087').
update public.registros r
set whatsapp = '+' || regexp_replace(
  regexp_replace(r.whatsapp, '[[:space:]().+-]', '', 'g'),
  '^52(52)+',
  '52'
)
where r.whatsapp is not null;

-- 3) Las que aun así no cumplan el formato: whatsapp = null (sin borrar filas).
--    Además de E.164, se descartan largos nacionales inválidos para las ladas
--    conocidas (p. ej. '+52729662608' tiene 9 dígitos en México y no sirve).
update public.registros
set whatsapp = null
where whatsapp is not null
  and (
    whatsapp !~ '^\+[1-9][0-9]{7,14}$'
    or (whatsapp ~ '^\+52' and whatsapp !~ '^\+52[0-9]{10}$')
    or (whatsapp ~ '^\+1' and whatsapp !~ '^\+1[0-9]{10}$')
    or (whatsapp ~ '^\+34' and whatsapp !~ '^\+34[0-9]{9}$')
    or (whatsapp ~ '^\+55' and whatsapp !~ '^\+55[0-9]{10,11}$')
    or (whatsapp ~ '^\+54' and whatsapp !~ '^\+54[0-9]{10}$')
    or (whatsapp ~ '^\+57' and whatsapp !~ '^\+57[0-9]{10}$')
  );

-- 4) Restricción de formato para los próximos registros.
alter table public.registros
  drop constraint if exists registros_whatsapp_e164;

alter table public.registros
  add constraint registros_whatsapp_e164
  check (whatsapp is null or whatsapp ~ '^\+[1-9][0-9]{7,14}$');

commit;
