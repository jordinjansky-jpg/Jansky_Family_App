// access-gate.js — full-page message when the database refuses this device.
// Touches the DOM by design (like theme.js): any page can hit this, and the
// page's own code can't render because its first read was refused.
// Loaded on demand by firebase.js. See DESIGN.md §5.19 "Not signed in".

import { renderErrorState } from './components.js';

let shown = false;

export function showAccessGate(onRetry) {
  if (shown) return;
  shown = true;
  const root = document.createElement('main');
  root.className = 'app-shell';
  document.body.replaceChildren(root);
  renderErrorState(root, {
    title: "This device isn't signed in",
    message: 'Your family data is safe. Tap Try again to sign in.',
    retry: onRetry,
  });
}
