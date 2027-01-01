// access-gate.js — full-page sign-in message when the database refuses a device.
// Touches the DOM by design (like theme.js): any page can hit this, and the
// page's own code can't render because its first read was refused.
// Loaded on demand by firebase.js. See DESIGN.md §5.19 "Not signed in".

import { renderErrorState } from './components.js';
import { startGoogleSignIn, isIosHomeScreenApp } from './google-signin.js';

let shown = false;

/** email: the Google account already signed in but not approved, or null. */
export function showAccessGate(email) {
  if (shown) return;
  shown = true;
  const root = document.createElement('main');
  root.className = 'app-shell';
  document.body.replaceChildren(root);
  const safariHint = isIosHomeScreenApp() ? ` If it doesn't stick, open ${location.host} in Safari instead.` : '';
  renderErrorState(root, {
    title: email ? "That account isn't on the family list" : "This device isn't signed in",
    message: (email
      ? `You're signed in as ${email}. Pick a different Google account.`
      : 'Sign in once and this device stays signed in.') + safariHint,
    retry: () => startGoogleSignIn(location.pathname + location.search),
    retryLabel: 'Sign in with Google',
  });
}
