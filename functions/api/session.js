// POST /api/session — Cloudflare Pages Function.
//
// Trades the Cloudflare Access sign-in the visitor already has for a Firebase
// sign-in the database rules trust (auth.token.family === true). Who counts as
// family is decided in ONE place: the Access policy on dashboard.jansky.app.
// No emails or secrets belong in this repo — it is public.
//
// Pages environment variables (Settings → Variables and Secrets, Production):
//   ACCESS_TEAM_DOMAIN        https://<team>.cloudflareaccess.com
//   ACCESS_AUD                Access application "AUD tag"
//   FIREBASE_SERVICE_ACCOUNT  service-account JSON (Secret)

const FIREBASE_AUD = 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';
const enc = new TextEncoder();

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function b64urlToBytes(str) {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function bytesToB64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jsonPart = (part) => JSON.parse(new TextDecoder().decode(b64urlToBytes(part)));

/** Verify the Access JWT. Returns its payload, or null if it can't be trusted. */
async function verifyAccessJwt(jwt, teamDomain, aud) {
  const parts = (jwt || '').split('.');
  if (parts.length !== 3) return null;
  let header, payload, signature;
  try {
    header = jsonPart(parts[0]);
    payload = jsonPart(parts[1]);
    signature = b64urlToBytes(parts[2]);
  } catch { return null; }
  if (header.alg !== 'RS256') return null;

  const now = Math.floor(Date.now() / 1000);
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (payload.iss !== teamDomain || !auds.includes(aud)) return null;
  if (!(payload.exp > now) || (payload.nbf && payload.nbf > now + 60)) return null;
  if (!payload.email) return null; // service tokens carry no email

  const res = await fetch(`${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`access certs ${res.status}`);
  const jwk = (await res.json()).keys?.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
  const ok = await crypto.subtle.verify(alg, key, signature, enc.encode(`${parts[0]}.${parts[1]}`));
  return ok ? payload : null;
}

/** Sign a Firebase custom token carrying the `family` claim. */
async function mintFirebaseToken(email, account) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(email.toLowerCase())));
  // Hashed so the uid is stable per person without exposing the address.
  const uid = 'family-' + [...digest.slice(0, 10)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const now = Math.floor(Date.now() / 1000);
  const part = (o) => bytesToB64url(enc.encode(JSON.stringify(o)));
  const input = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({
    iss: account.client_email, sub: account.client_email, aud: FIREBASE_AUD,
    iat: now, exp: now + 300, uid, claims: { family: true },
  })}`;
  const pem = account.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const key = await crypto.subtle.importKey(
    'pkcs8', b64urlToBytes(pem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'],
  );
  return `${input}.${bytesToB64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(input)))}`;
}

export async function onRequestPost({ request, env }) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.FIREBASE_SERVICE_ACCOUNT) {
    return reply(503, { error: 'not-configured' });
  }
  try {
    const teamDomain = env.ACCESS_TEAM_DOMAIN.replace(/\/+$/, '');
    const who = await verifyAccessJwt(request.headers.get('Cf-Access-Jwt-Assertion'), teamDomain, env.ACCESS_AUD);
    if (!who) return reply(401, { error: 'not-signed-in' });
    return reply(200, { token: await mintFirebaseToken(who.email, JSON.parse(env.FIREBASE_SERVICE_ACCOUNT)) });
  } catch (err) {
    console.error('[session]', err?.message || err); // never echo details: they could quote the key
    return reply(500, { error: 'session-failed' });
  }
}
