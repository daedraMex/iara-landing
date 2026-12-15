// Edge Function `registrar` de la landing de Iara.
// Un solo archivo, sin imports externos: Deno.serve + fetch + crypto.subtle.
// No imprime secretos ni datos personales en logs ni en respuestas.

const ALLOWED_ORIGINS = new Set([
  'https://iaraplay.com',
  'https://www.iaraplay.com',
  'http://localhost:4321',
]);

const ALLOWED_HOSTNAMES = new Set(['iaraplay.com', 'www.iaraplay.com']);
const IDIOMAS = new Set(['es', 'es-ES', 'en', 'pt']);
const EMAIL_MAX = 254;
const EMAIL_LOCAL_MAX = 64;
const TLD_RE = /^[A-Za-z]{2,}$/;
const WHATSAPP_E164_RE = /^\+[1-9][0-9]{7,14}$/;
const MAX_INTENTOS_HORA = 10;

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

type Idioma = 'es' | 'es-ES' | 'en' | 'pt';

export interface RegistroValido {
  email: string;
  whatsapp: string | null;
  quiere_album: boolean;
  acepta_avisos: true;
  idioma: Idioma;
  origen: string | null;
  empresa: string;
  turnstile: string;
}

export type ResultadoValidacion =
  | { ok: true; data: RegistroValido }
  | { ok: false };

// Mismas reglas de correo que el formulario de la landing:
// parte@dominio.tld, sin espacios, sin "..", dominio con al menos un punto,
// TLD de 2+ letras, total <= 254 y parte local <= 64.
function normalizarEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim();
  if (!email || email.length > EMAIL_MAX) return null;
  if (/\s/.test(email) || email.includes('..')) return null;
  const partes = email.split('@');
  if (partes.length !== 2) return null;
  const [local, dominio] = partes;
  if (!local || local.length > EMAIL_LOCAL_MAX) return null;
  if (local.startsWith('.') || local.endsWith('.')) return null;
  if (!dominio || dominio.length > 253) return null;
  const etiquetas = dominio.split('.');
  if (etiquetas.length < 2 || etiquetas.some((e) => !e || e.length > 63)) {
    return null;
  }
  if (!TLD_RE.test(etiquetas[etiquetas.length - 1])) return null;
  return email;
}

// Normaliza WhatsApp a E.164. Compatible con la landing publicada:
// acepta "+52 5512345678" y también el "+52" repetido ("+52 +527296626087").
function normalizarWhatsapp(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 64) return null;
  const compacto = raw.trim().replace(/[\s\-().]/g, '');
  if (!compacto || !/^\+[0-9+]+$/.test(compacto)) return null;
  const digitos = compacto.slice(1).replace(/\+/g, '');
  if (!/^[0-9]+$/.test(digitos)) return null;
  let numero = `+${digitos}`;
  while (numero.startsWith('+5252') && numero.length > 13) {
    numero = `+52${numero.slice(5)}`;
  }
  return WHATSAPP_E164_RE.test(numero) ? numero : null;
}

// Validación pura con las mismas reglas que la tabla public.registros
// (supabase/migrations/001_registros.sql) y el formulario de la landing.
export function validar(body: unknown): ResultadoValidacion {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false };
  }
  const b = body as Record<string, unknown>;

  const email = normalizarEmail(b.email);
  if (!email) {
    return { ok: false };
  }

  let whatsapp: string | null = null;
  if (b.whatsapp !== undefined && b.whatsapp !== null) {
    if (typeof b.whatsapp !== 'string') {
      return { ok: false };
    }
    if (b.whatsapp.trim() !== '') {
      whatsapp = normalizarWhatsapp(b.whatsapp);
      if (!whatsapp) return { ok: false };
    }
  }

  if (b.acepta_avisos !== true) {
    return { ok: false };
  }

  if (typeof b.idioma !== 'string' || !IDIOMAS.has(b.idioma)) {
    return { ok: false };
  }

  let origen: string | null = null;
  if (b.origen !== undefined && b.origen !== null) {
    if (typeof b.origen !== 'string' || b.origen.length > 200) {
      return { ok: false };
    }
    origen = b.origen;
  }

  const empresa = typeof b.empresa === 'string' ? b.empresa : '';
  const turnstile = typeof b.turnstile === 'string' ? b.turnstile : '';

  return {
    ok: true,
    data: {
      email,
      whatsapp,
      quiere_album: b.quiere_album === true,
      acepta_avisos: true,
      idioma: b.idioma as Idioma,
      origen,
      empresa,
      turnstile,
    },
  };
}

export function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { Vary: 'Origin' };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'content-type, apikey, authorization';
  }
  return headers;
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin),
    },
  });
}

function ipCliente(req: Request): string {
  const xff = req.headers.get('x-forwarded-for') || '';
  return xff.split(',')[0]?.trim() || '';
}

async function hashIp(salt: string, ip: string): Promise<string> {
  const bytes = new TextEncoder().encode(salt + ip);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verificarTurnstile(
  secret: string,
  token: string,
  ip: string,
): Promise<boolean> {
  if (!secret || !token) return false;
  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);
  if (ip) form.set('remoteip', ip);

  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean; hostname?: string };
    const hostname = typeof data.hostname === 'string' ? data.hostname.toLowerCase() : '';
    return data.success === true && ALLOWED_HOSTNAMES.has(hostname);
  } catch {
    return false;
  }
}

function restHeaders(
  serviceKey: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

function env(name: string): string {
  return Deno.env.get(name) ?? '';
}

export async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== 'POST') {
    return json({ ok: false, error: 'metodo' }, 405, origin);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'json' }, 400, origin);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ ok: false, error: 'datos' }, 400, origin);
  }

  // 1. Honeypot: si viene lleno, fingir éxito sin guardar nada.
  const raw = body as Record<string, unknown>;
  const empresa =
    typeof raw.empresa === 'string'
      ? raw.empresa
      : raw.empresa != null && raw.empresa !== false
        ? String(raw.empresa)
        : '';
  if (empresa.trim() !== '') {
    return json({ ok: true }, 200, origin);
  }

  // 2. Validación de campos.
  const validacion = validar(body);
  if (!validacion.ok) {
    return json({ ok: false, error: 'datos' }, 400, origin);
  }
  const data = validacion.data;

  // 3. Verificación de Turnstile.
  const turnstileSecret = env('TURNSTILE_SECRET');
  const ip = ipCliente(req);
  const turnstileOk = await verificarTurnstile(turnstileSecret, data.turnstile, ip);
  if (!turnstileOk) {
    return json({ ok: false, error: 'captcha' }, 403, origin);
  }

  // 4. Límite por IP (sólo se guarda el hash con sal).
  const supabaseUrl = env('SUPABASE_URL').replace(/\/+$/, '');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const ipSalt = env('IP_SALT');
  if (!supabaseUrl || !serviceKey || !ipSalt) {
    return json({ ok: false }, 500, origin);
  }

  try {
    const ipHash = await hashIp(ipSalt, ip);
    const ahora = Date.now();
    const haceUnaHora = new Date(ahora - 60 * 60 * 1000).toISOString();

    const countUrl =
      `${supabaseUrl}/rest/v1/registro_intentos` +
      `?select=ip_hash&ip_hash=eq.${encodeURIComponent(ipHash)}` +
      `&created_at=gte.${encodeURIComponent(haceUnaHora)}&limit=${MAX_INTENTOS_HORA}`;
    const countRes = await fetch(countUrl, {
      headers: restHeaders(serviceKey),
    });
    if (!countRes.ok) throw new Error('count');
    const intentos = await countRes.json();
    if (Array.isArray(intentos) && intentos.length >= MAX_INTENTOS_HORA) {
      return json({ ok: false, error: 'limite' }, 429, origin);
    }

    // Registrar el intento antes del insert, aunque el insert luego falle.
    const intentoRes = await fetch(`${supabaseUrl}/rest/v1/registro_intentos`, {
      method: 'POST',
      headers: restHeaders(serviceKey, { Prefer: 'return=minimal' }),
      body: JSON.stringify({ ip_hash: ipHash }),
    });
    if (!intentoRes.ok) throw new Error('intento');

    // Limpieza de intentos de más de 24 h (mejor esfuerzo).
    try {
      const hace24h = new Date(ahora - 24 * 60 * 60 * 1000).toISOString();
      await fetch(
        `${supabaseUrl}/rest/v1/registro_intentos?created_at=lt.${encodeURIComponent(hace24h)}`,
        {
          method: 'DELETE',
          headers: restHeaders(serviceKey, { Prefer: 'return=minimal' }),
        },
      );
    } catch {
      // La limpieza no debe bloquear un registro válido.
    }

    // 5. Insertar en registros con service role.
    const insertRes = await fetch(`${supabaseUrl}/rest/v1/registros`, {
      method: 'POST',
      headers: restHeaders(serviceKey, { Prefer: 'return=minimal' }),
      body: JSON.stringify({
        email: data.email,
        whatsapp: data.whatsapp,
        quiere_album: data.quiere_album,
        acepta_avisos: data.acepta_avisos,
        idioma: data.idioma,
        origen: data.origen,
      }),
    });

    // 409 = correo repetido: no revelamos si ya estaba.
    if (insertRes.ok || insertRes.status === 409) {
      return json({ ok: true }, 200, origin);
    }
    return json({ ok: false }, 500, origin);
  } catch {
    // 6. Cualquier otro error: 500 sin detalles internos.
    return json({ ok: false }, 500, origin);
  }
}

Deno.serve(handler);
