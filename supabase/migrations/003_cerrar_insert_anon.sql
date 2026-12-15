-- ============================================================================
-- ¡¡NO CORRER TODAVÍA!!
--
-- Este archivo cierra el INSERT directo de la landing con la llave pública
-- (anon) a public.registros.
--
-- Córrelo SOLO DESPUÉS de que:
--   1. La Edge Function `registrar` esté creada/desplegada en Supabase,
--      con "Enforce JWT verification" apagado y los secretos puestos.
--   2. La landing nueva (que manda a /functions/v1/registrar) esté desplegada
--      en producción.
--   3. Hayas probado un registro real en iaraplay.com.
--
-- Si lo corres antes, el formulario actual dejará de funcionar.
-- ============================================================================

drop policy if exists "la landing puede registrar" on public.registros;

revoke insert on public.registros from anon;
