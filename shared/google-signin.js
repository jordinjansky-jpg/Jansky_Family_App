// google-signin.js — Google sign-in by full-page redirect.
// Not signInWithPopup (popups fail in home screen apps) and not
// signInWithRedirect (needs third-party storage, which Safari blocks). This is
// the same top-level bounce Cloudflare Access already does on every device.
// No DOM access beyond location/history/localStorage.

// The project's public web client ID (Firebase → Authentication → Google).
// Not a secret. Empty until Google sign-in is turned on.
export const GOOGLE_CLIENT_ID = '876304971688-osrli50e3e6fkcuk4nst4bd8fqpgqmbl.apps.googleusercontent.com';

const PENDING_KEY = 'dr-signin-pending';
const MAX_AGE_MS = 10 * 60 * 1000;

const randomHex = () =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

const redirectUri = () => `${location.origin}/signin.html`;

/** Only same-site paths: a crafted ?return= must not send anyone elsewhere. */
export function safeReturnPath(path) {
  try {
    const url = new URL(path || '/index.html', location.origin);
    if (url.origin !== location.origin || url.pathname === '/signin.html') return '/index.html';
    return url.pathname + url.search;
  } catch { return '/index.html'; }
}

/** Leave for Google's account picker. Comes back to signin.html. */
export function startGoogleSignIn(returnPath, clientId = GOOGLE_CLIENT_ID) {
  const pending = { state: randomHex(), nonce: randomHex(), returnPath: safeReturnPath(returnPath), at: Date.now() };
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(),
    response_type: 'id_token',
    scope: 'openid email',
    state: pending.state,
    nonce: pending.nonce,
    prompt: 'select_account',
  }));
}

/**
 * Read Google's answer from the URL fragment, once. Returns null when this
 * isn't a return trip, { error } when it can't be trusted, else
 * { idToken, returnPath }.
 */
export function takeGoogleAnswer() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has('id_token') && !params.has('error')) return null;
  history.replaceState(null, '', location.pathname); // keep the token out of history

  let pending = null;
  try { pending = JSON.parse(localStorage.getItem(PENDING_KEY)); } catch {}
  localStorage.removeItem(PENDING_KEY);
  if (!pending || pending.state !== params.get('state') || Date.now() - pending.at > MAX_AGE_MS) return { error: 'mismatch' };
  if (params.has('error')) return { error: params.get('error'), returnPath: pending.returnPath };

  const idToken = params.get('id_token');
  try {
    const body = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    if (JSON.parse(atob(body)).nonce !== pending.nonce) return { error: 'mismatch' };
  } catch { return { error: 'mismatch' }; }
  return { idToken, returnPath: pending.returnPath }; // Firebase verifies the signature
}

/** iPhone/iPad app opened from the home screen, where storage is separate from Safari. */
export function isIosHomeScreenApp() {
  return navigator.standalone === true;
}
