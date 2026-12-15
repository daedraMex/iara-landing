# Iara · Landing — instrucciones para agentes

Landing de **Iara**, la quiniela gratis del futbol femenil (Mundial Femenil Brasil 2027).
Objetivo: que la gente **aparte su lugar** (registro con correo) y entienda el juego
en un vistazo. Tiene que cargar rapidísimo en celular y posicionar en Google en 4 idiomas.

## Fuente de verdad del diseño

- `docs/diseno/Main.dc.html` es el diseño aprobado (exportado de un canvas de diseño).
  Es **referencia**: copia su estructura, textos, colores, tamaños, animaciones y
  comportamiento. **No** copies su runtime (`support.js`, `<x-dc>`, `{{…}}`,
  `<sc-for>`, `DCLogic`): eso no va en producción.
- Los textos de los 4 idiomas están en el objeto `I18N` del script de ese archivo.
- Ilustraciones: `src/assets/estampas/{volea,portera,regate}.svg` (ya optimizadas, ~8 KB c/u).
- Si algo del diseño no se puede hacer igual, **pregunta** antes de inventar.

## Stack

- **Astro** (última estable), salida **estática** (`output: 'static'`). Sin React/Vue/etc.
- Node 22+. `npm` como gestor.
- CSS: estilos con scope en cada componente `.astro` + `src/styles/tokens.css` con
  variables CSS. Sin Tailwind.

## Estructura

```
src/
  i18n/es.json  es-ES.json  en.json  pt.json   ← TODOS los textos, un archivo por idioma
  i18n/index.ts                                ← t(lang), lista de idiomas, rutas
  components/  Header, Hero, Ligas, Album, ComoFunciona, Puntos, Premios, Marcas,
               Registro, Footer, Estampa, Marquee …
  layouts/Base.astro                           ← <head>, meta, hreflang, fuentes
  pages/index.astro (es) · es-es/index.astro · en/index.astro · pt/index.astro
  styles/tokens.css
  assets/estampas/*.svg
supabase/migrations/001_registros.sql
```

## Reglas

1. **Textos en un solo lugar**: ni una palabra visible escrita dentro de un componente;
   todo sale de `src/i18n/*.json`. Las 4 versiones deben tener las mismas claves.
2. **Idiomas = páginas**: `/` (es-MX), `/es-es/`, `/en/`, `/pt/`. El selector de idioma
   son **links** (`<a href>`), no JavaScript. `<html lang>` correcto en cada una.
   `hreflang` entre las 4 + `x-default` → `/`.
3. **Colores** (de `Main.dc.html`, objeto `C`): bg `#F2F4FF`, ink `#121330`,
   muted `#4A4D6B`, blue `#2B2BD9`, yellow `#FFDF00`, pink `#D81B60`, green `#00A651`,
   lav `#DCDDFF`. Como variables en `tokens.css`.
4. **Fuentes**: Oswald (500, 700) y Plus Jakarta Sans (400–800) **auto-hospedadas** con
   `@fontsource` (solo pesos usados, subset latin + latin-ext para ç/ã/ñ),
   `font-display: swap`, precarga de la de títulos. Nada de Google Fonts por link.
5. **Imágenes**: los SVG como `<img>` con `width`/`height`, `alt` del diseño,
   `loading="lazy"` excepto las del hero (`fetchpriority="high"` en la primera).
6. **JavaScript**: cero en toda la página **excepto** el formulario de registro
   (un `<script>` dentro de `Registro.astro`, sin librerías: `fetch` a Supabase, sin
   `supabase-js`). Presupuesto: **≤ 10 KB** de JS total.
7. **Animaciones**: igual que el diseño, solo CSS (marquee, flotado de estampas,
   scroll-driven con `@supports`). Respetar `prefers-reduced-motion` como el diseño.
8. **Accesibilidad**: `<button>`/`<a>`/`<label>` reales, foco visible, contraste AA,
   objetivos táctiles ≥ 44 px, `aria-label` en botones de solo ícono, un solo `<h1>`.
9. **SEO**: `<title>` y `description` por idioma, Open Graph + Twitter card (imagen OG
   1200×630 generada a partir del hero), `@astrojs/sitemap`, `robots.txt`, canonical.

## Formulario → Supabase

- Tabla `public.registros` (ver `supabase/migrations/001_registros.sql`).
- Variables (en `.env`, **nunca** en git): `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  (`sb_publishable_…`). Es pública por diseño: RLS solo permite INSERT.
  **Nunca** uses la secret key (`sb_secret_…`) en la landing.
- `POST {PUBLIC_SUPABASE_URL}/rest/v1/registros` con headers `apikey: <publishable>`,
  `Content-Type: application/json`, `Prefer: return=minimal`.
  **Sin** header `Authorization`: la publishable key no es un JWT y Supabase rechaza
  la petición con `Invalid JWT` si va ahí. Body: `{email, whatsapp, quiere_album, acepta_avisos, idioma, origen}`
  (`origen` = `utm_source` de la URL o `document.referrer`, máx. 200 caracteres).
- **409** (correo repetido) = éxito ("ya estabas en la lista"). Otro error = mensaje
  claro y botón para reintentar; no perder lo escrito.
- Anti-spam: campo trampa oculto (`name="empresa"`, fuera de la vista y de lectores);
  si viene lleno, fingir éxito sin enviar.
- Éxito: el modal con confeti del diseño (`.ia-shot`), cerrable con Esc y con el botón.
- WhatsApp: opcional; prefijo por idioma como en el diseño (+52, +34, +1, +55).

## Antes de decir "listo" (obligatorio)

1. `npm run build` sin errores ni warnings.
2. Revisar **390 px** y **1440 px** en los 4 idiomas: **sin scroll horizontal** y
   **sin errores en consola**.
3. Lighthouse móvil en `/` y `/pt/`: Performance, Accessibility, Best Practices y SEO **≥ 95**.
4. JS total ≤ 10 KB (`dist/`).
5. Probar el registro contra Supabase: alta nueva, correo repetido, error de red.
6. Entregar capturas 390 y 1440 de `/` y los puntajes de Lighthouse.

## Flujo de trabajo

- Una rama por tarea (`feat/…`, `fix/…`), commits chicos, **PR hacia `main`**.
  Nunca push directo a `main`.
- Staging: se publica desde la rama/PR para revisión (detalles de servidor: pendiente).
- **Producción no la toca ningún agente.** La publica Daedraa al aprobar.
- Secretos: nunca en el repo ni en mensajes. Si encuentras uno versionado, para y avisa.

## Pendientes de producto (no inventar)

- Aviso de privacidad y bases/reglamento: los links existen en el diseño; dejar páginas
  placeholder `/privacidad` y `/bases` con "[TEXTO LEGAL PENDIENTE]".
- Dominio final: pendiente.


## Acceso a GitHub

- git ya tiene credenciales: `git push` a tu rama funciona sin hacer nada.
- Para la API (abrir PRs, comentar), pide un token fresco con `github-token`:
  `curl -H "Authorization: Bearer $(github-token)" https://api.github.com/...`
  o `GH_TOKEN=$(github-token) gh pr create ...` si `gh` está instalado.
- Nunca imprimas, copies ni guardes el token ni la llave de `/root/.config/github-app/`.
- `main` está protegido: no intentes hacer push ahí; todo va por PR.
