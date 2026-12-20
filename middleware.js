import { next } from '@vercel/functions';
import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto';

const LOGIN = '/__fc_access';
const LOGOUT = '/__fc_logout';
const COOKIE = '__Host-fc_session';
const TTL = 8 * 60 * 60;
const privateHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function equals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

function credentials() {
  const email = process.env.FC_ACCESS_EMAIL?.trim().toLowerCase();
  const password = process.env.FC_ACCESS_PASSWORD;
  const secret = process.env.FC_SESSION_SECRET;
  if (!email || !password || !secret || !/^[a-f0-9]{64}$/i.test(secret)) return null;
  // Las sesiones anteriores se invalidan al cambiar las credenciales.
  const key = createHmac('sha256', Buffer.from(secret, 'hex'))
    .update(JSON.stringify(['fc-access-v1', email, password])).digest();
  return { email, password, key };
}

function signature(key, payload) {
  return createHmac('sha256', key).update(payload).digest('base64url');
}

function createToken(key) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const payload = exp + '.' + randomBytes(24).toString('base64url');
  return payload + '.' + signature(key, payload);
}

function validToken(request, key) {
  const cookies = (request.headers.get('cookie') || '').split(';').map(c => c.trim());
  const matches = cookies.filter(c => c.startsWith(COOKIE + '='));
  if (matches.length !== 1) return false;
  const token = matches[0].slice(COOKIE.length + 1);
  if (!/^\d{10,12}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const [exp, nonce, sig] = token.split('.');
  const now = Math.floor(Date.now() / 1000);
  if (+exp <= now || +exp > now + TTL) return false;
  return equals(sig, signature(key, exp + '.' + nonce));
}

function cookie(token, maxAge) {
  return COOKIE + '=' + token + '; Path=/; Max-Age=' + maxAge + '; Secure; HttpOnly; SameSite=Strict';
}

function redirect(location, sessionCookie) {
  const headers = new Headers({ ...privateHeaders, Location: location });
  if (sessionCookie) headers.set('Set-Cookie', sessionCookie);
  return new Response(null, { status: 303, headers });
}

function loginPage(error = '', status = 200) {
  return new Response(`<!doctype html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Acceso privado | Formación Cristiana</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#f5f5f2;color:#24352e;font:16px/1.5 system-ui,sans-serif}
main{width:min(100%,410px);padding:36px;border:1px solid #dce3dc;border-radius:22px;background:#fff;box-shadow:0 20px 60px #183e3214}
.mark{display:grid;place-items:center;width:52px;height:52px;border-radius:16px;background:#183e32;color:#fff;font-size:26px}
.brand{margin:18px 0 4px;color:#245a47;font-size:13px;font-weight:700;letter-spacing:.04em}
h1{margin:0;font-size:30px;line-height:1.15;letter-spacing:-.035em}
p{margin:10px 0 24px;color:#617168;font-size:15px}
label{display:block;font-weight:600;font-size:14px;margin:16px 0 6px}
input{width:100%;padding:13px 14px;border:1px solid #c9d4cc;border-radius:10px;background:#fff;color:#24352e;font:inherit}
input:focus{outline:2px solid #245a47;outline-offset:2px}
button{width:100%;padding:13px;margin-top:24px;border:0;border-radius:10px;background:#245a47;color:#fff;font:inherit;font-weight:700;cursor:pointer}
button:hover{background:#183e32}
button:focus-visible{outline:3px solid #86a995;outline-offset:3px}
.error{padding:12px 14px;margin:18px 0 0;border-radius:9px;background:#fff1ef;color:#a62d26;font-size:14px}
@media(max-width:420px){main{padding:26px}}
</style>
</head>
<body><main>
<div class="mark" aria-hidden="true">✦</div>
<div class="brand">Formación Cristiana</div>
<h1>Acceso privado</h1>
<p>Ingresá tus credenciales para acceder al contenido del campus.</p>
${error ? '<div class="error" role="alert">' + error + '</div>' : ''}
<form method="post" action="${LOGIN}">
<label for="email">Correo electrónico</label>
<input id="email" name="email" type="email" autocomplete="username" required maxlength="254" placeholder="Correo electrónico">
<label for="password">Contraseña</label>
<input id="password" name="password" type="password" autocomplete="current-password" required maxlength="1024" placeholder="Contraseña">
<button type="submit">Ingresar</button>
</form>
</main></body></html>`, {
    status,
    headers: {
      ...privateHeaders,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      'X-Frame-Options': 'DENY',
    },
  });
}

function sameOrigin(request, url) {
  return request.headers.get('sec-fetch-site') !== 'cross-site' &&
    (!request.headers.has('origin') || request.headers.get('origin') === url.origin);
}

function unavailable() {
  return new Response('Acceso temporalmente no disponible. Contactá al administrador.', {
    status: 503,
    headers: { ...privateHeaders, 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

// SIN un matcher: protege la página, JavaScript, CSS, imágenes y PDF.
export default async function middleware(request) {
  try {
    const auth = credentials();
    if (!auth) return unavailable();
    const url = new URL(request.url);
    const authenticated = validToken(request, auth.key);
    if (url.pathname === LOGIN) {
      if (request.method === 'GET' || request.method === 'HEAD') {
        return authenticated ? redirect('/') : loginPage();
      }
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: 'GET, HEAD, POST' } });
      if (!sameOrigin(request, url)) return new Response(null, { status: 403, headers: privateHeaders });
      const type = request.headers.get('content-type') || '';
      if (!type.toLowerCase().startsWith('application/x-www-form-urlencoded') ||
          Number(request.headers.get('content-length') || 0) > 8192) {
        return new Response(null, { status: 400, headers: privateHeaders });
      }
      const body = await request.text();
      if (body.length > 8192) return new Response(null, { status: 413, headers: privateHeaders });
      const form = new URLSearchParams(body);
      const emailOK = form.getAll('email').length === 1 && equals(form.get('email')?.trim().toLowerCase(), auth.email);
      const passOK = form.getAll('password').length === 1 && equals(form.get('password'), auth.password);
      if (!emailOK || !passOK) return loginPage('Usuario o contraseña incorrectos.', 401);
      return redirect('/', cookie(createToken(auth.key), TTL));
    }
    if (url.pathname === LOGOUT) {
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: 'POST' } });
      if (!sameOrigin(request, url)) return new Response(null, { status: 403, headers: privateHeaders });
      return redirect(LOGIN, cookie('', 0));
    }
    if (!authenticated) {
      if (request.method === 'GET' || request.method === 'HEAD') return redirect(LOGIN);
      return new Response(null, { status: 401, headers: privateHeaders });
    }
    return next({ headers: privateHeaders });
  } catch {
    // Nunca liberar contenido si falla la comprobación del acceso.
    return unavailable();
  }
}
