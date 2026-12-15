# Edge Function `registrar`

Recibe los registros de la landing, verifica el captcha de Turnstile, aplica un
límite de intentos por IP (guardando sólo un hash con sal) e inserta en
`public.registros` usando la llave de service role. La llave pública de Supabase
ya no escribe directamente en la tabla.

## Pasos para Erika, en este orden

1. **Crear la función en el panel de Supabase**:
   - Ve a **Edge Functions → Deploy a new function → Via editor**.
   - Nombre: `registrar`.
   - Pega el contenido completo de `supabase/functions/registrar/index.ts` y despliega.

2. **Apagar "Enforce JWT verification"**:
   - En la configuración de la función `registrar`, desactiva la opción
     **Enforce JWT verification**.
   - La landing manda la llave publishable en el header `apikey`, no un JWT.
     Si esta opción queda encendida, la función responderá `401`.

3. **Poner los secretos de la función**:
   - En **Edge Functions → Secrets** (o **Project Settings → Edge Functions → Secrets**),
     agrega:
     - `TURNSTILE_SECRET`: el secret key de Turnstile, que está en el panel de
       Cloudflare (Turnstile → tu widget → Settings → Secret key).
     - `IP_SALT`: genera un valor aleatorio con `openssl rand -hex 32` y pégalo.
       No lo compartas ni lo cambies sin razón: se usa para guardar sólo el hash
       de la IP en `registro_intentos`.
   - `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` las pone Supabase automáticamente;
     no hace falta agregarlas a mano.

## Notas

- La landing llama a `${PUBLIC_SUPABASE_URL}/functions/v1/registrar` con
  `Content-Type: application/json` y `apikey: <publishable key>`.
- El archivo no tiene imports externos: se puede pegar tal cual en el editor.
- La función responde `{ "ok": true }` también cuando el correo ya existe (409),
  para no revelar si un correo estaba registrado.
- No corras `003_cerrar_insert_anon.sql` hasta que la función esté desplegada y
  la landing nueva esté publicada.
