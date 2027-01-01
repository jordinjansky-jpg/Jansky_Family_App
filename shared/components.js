// components.js — Reusable UI rendering functions (v2)
// cache-bust 2026-05-12: force fresh CF Pages content hash (prior upload corrupted)
// These functions return HTML strings or create DOM elements.
// Pages call these functions and insert results into the DOM.

import { escapeHtml, formatDateShort, parseRecipeTimeToMinutes, formatRecipeTime, scaleQty, parseSteps, pickWinner } from './utils.js';
import { getPresets, getColorPalette, loadDeviceTheme, saveDeviceTheme, applyTheme, defaultThemeConfig, applyTaskDisplayPrefs, applyTextSize } from './theme.js';
import { normalizeTaskGrouping } from './state.js';
import { renderCategoryIcon } from './category-icons.js';

const esc = (s) => escapeHtml(String(s ?? ''));

// For user-supplied URLs that land in href attributes: esc() blocks markup
// injection but not javascript: URLs — require an http(s) scheme.
const safeHref = (url) => /^https?:\/\//i.test(url || '') ? esc(url) : '#';

// SVG glyph map for weather conditions (Lucide-style, monochrome).
// Module-level so renderAmbientStrip and renderWeatherSheet share one copy.
const WEATHER_GLYPHS = {
  sun:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19a4.5 4.5 0 1 0-1.5-8.78A6 6 0 0 0 4 13.5 5.5 5.5 0 0 0 9.5 19h8z"/></svg>',
  rain:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14a4 4 0 0 0-1-7.87A6 6 0 0 0 4 11"/><line x1="8" y1="19" x2="8" y2="21"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="16" y1="19" x2="16" y2="21"/></svg>',
  snow:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>',
  fog:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="8" x2="21" y2="8"/><line x1="3" y1="13" x2="21" y2="13"/><line x1="3" y1="18" x2="15" y2="18"/></svg>'
};

// Detailed icon map for weather sheet (8 condition types + sunrise/sunset).
// Separate from WEATHER_GLYPHS which uses 5 coarser types for the ambient strip.
const WEATHER_ICONS = {
  'clear':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  'partly-cloudy':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="2.5"/><path d="M9 4v1M4.87 4.87l.71.71M3.5 9h1M4.87 13.13l.71-.71M13.13 4.87l-.71.71"/><path d="M19 16a4.5 4.5 0 0 0-1.5-8.75A5.5 5.5 0 0 0 9 12a4 4 0 0 0 4 4h6z"/></svg>',
  'cloudy':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19a4.5 4.5 0 1 0-1.5-8.78A6 6 0 0 0 4 13.5 5.5 5.5 0 0 0 9.5 19h8z"/></svg>',
  'rain':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14a4 4 0 0 0-1.5-7.75A5.5 5.5 0 0 0 4 10.5a4 4 0 0 0 4 4h9z"/><line x1="8" y1="19" x2="6.5" y2="23"/><line x1="12" y1="19" x2="10.5" y2="23"/><line x1="16" y1="19" x2="14.5" y2="23"/></svg>',
  'drizzle':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14a4 4 0 0 0-1.5-7.75A5.5 5.5 0 0 0 4 10.5a4 4 0 0 0 4 4h9z"/><line x1="8" y1="19" x2="7.3" y2="21.2"/><line x1="12" y1="19" x2="11.3" y2="21.2"/><line x1="16" y1="19" x2="15.3" y2="21.2"/></svg>',
  'thunder':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14a4 4 0 0 0-1.5-7.75A5.5 5.5 0 0 0 4 10.5a4 4 0 0 0 4 4h9z"/><polyline points="13 13 9.5 20 14 20 10.5 23"/></svg>',
  'snow':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14a4 4 0 0 0-1.5-7.75A5.5 5.5 0 0 0 4 10.5a4 4 0 0 0 4 4h9z"/><circle cx="8" cy="19.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="19.5" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="22.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="22.5" r="1" fill="currentColor" stroke="none"/></svg>',
  'fog':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="8" x2="21" y2="8"/><line x1="3" y1="13" x2="21" y2="13"/><line x1="3" y1="18" x2="15" y2="18"/></svg>',
  'sunrise':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="2" x2="12" y2="9"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/><line x1="23" y1="22" x2="1" y2="22"/><polyline points="8 6 12 2 16 6"/></svg>',
  'sunset':
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="9" x2="12" y2="2"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/><line x1="23" y1="22" x2="1" y2="22"/><polyline points="16 5 12 9 8 5"/></svg>',
};

/**
 * Render a color-button + swatch popover.
 * @param {string} selected  - hex color currently selected
 * @param {string} inputId   - id for the hidden input (callers read .value from it)
 */
export function renderColorButton(selected, inputId) {
  const palette = getColorPalette();
  const norm = (selected || '').toLowerCase();
  const swatches = palette.map(c =>
    `<button type="button" class="cpick-swatch${c.toLowerCase() === norm ? ' cpick-swatch--active' : ''}" data-color="${c}" style="background:${c}" aria-label="${c}"></button>`
  ).join('');
  return `<div class="cpick-wrap">
    <button type="button" class="cpick-btn" style="background:${selected || palette[0]}" aria-label="Choose color" aria-expanded="false"></button>
    <div class="cpick-pop" hidden>${swatches}</div>
    <input type="hidden" id="${inputId}" value="${selected || palette[0]}">
  </div>`;
}

/**
 * Wire the color button + popover created by renderColorButton.
 * @param {Element} container - the .cpick-wrap element
 * @param {function|null} onChange - called with the hex color when a swatch is picked
 */
export function initColorButton(container, onChange) {
  if (!container) return;
  const btn = container.querySelector('.cpick-btn');
  const pop = container.querySelector('.cpick-pop');
  const hidden = container.querySelector('input[type="hidden"]');

  btn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!pop.hidden) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); return; }
    const rect = btn.getBoundingClientRect();
    pop.style.left = Math.min(rect.left, window.innerWidth - 330) + 'px';
    pop.style.top = '0px';
    pop.hidden = false;
    const popH = pop.getBoundingClientRect().height;
    const top = (rect.bottom + 6 + popH > window.innerHeight)
      ? Math.max(6, rect.top - popH - 6)
      : rect.bottom + 6;
    pop.style.top = top + 'px';
    btn.setAttribute('aria-expanded', 'true');
  });

  pop?.addEventListener('click', (e) => {
    const swatch = e.target.closest('.cpick-swatch');
    if (!swatch) return;
    const color = swatch.dataset.color;
    pop.querySelectorAll('.cpick-swatch').forEach(s => s.classList.remove('cpick-swatch--active'));
    swatch.classList.add('cpick-swatch--active');
    btn.style.background = color;
    if (hidden) hidden.value = color;
    pop.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (onChange) onChange(color);
  });

  // Outside-click closer. Self-removes when the container leaves the DOM —
  // this runs on every Customize/avatar/person-form open, and the old version
  // leaked one document-level capture listener (plus its closure) per open.
  document.addEventListener('click', function closeOnOutside(e) {
    if (!container.isConnected) {
      document.removeEventListener('click', closeOnOutside, { capture: true });
      return;
    }
    if (!container.contains(e.target)) { pop.hidden = true; btn?.setAttribute('aria-expanded', 'false'); }
  }, { capture: true, passive: true });
}

/**
 * After innerHTML is set on a container, propagate data-*-color attributes
 * onto their elements as CSS custom properties. Lets us avoid inline
 * style attributes for per-record runtime colors.
 *
 * Reads: data-owner-color, data-person-color, data-event-color, data-bg-color.
 * Sets the matching CSS custom property on the element via Element.style.setProperty.
 */
export function applyDataColors(root) {
  if (!root) return;
  root.querySelectorAll('[data-owner-color]').forEach(el => {
    el.style.setProperty('--owner-color', el.dataset.ownerColor);
  });
  root.querySelectorAll('[data-person-color]').forEach(el => {
    el.style.setProperty('--person-color', el.dataset.personColor);
  });
  root.querySelectorAll('[data-event-color]').forEach(el => {
    el.style.setProperty('--event-color', el.dataset.eventColor);
  });
  root.querySelectorAll('[data-bg-color]').forEach(el => {
    el.style.setProperty('background', el.dataset.bgColor);
  });
  root.querySelectorAll('[data-confetti]').forEach(el => {
    // Parse a compact descriptor so the confetti renderer needn't inject raw style.
    // Format: "L|C|D|S" where L=left%, C=color, D=delay-seconds, S=size-px
    const [left, color, delay, size] = el.dataset.confetti.split('|');
    if (left) el.style.setProperty('left', `${left}%`);
    if (color) el.style.setProperty('background', color);
    if (delay) el.style.setProperty('animation-delay', `${delay}s`);
    if (size) {
      el.style.setProperty('width', `${size}px`);
      el.style.setProperty('height', `${size}px`);
    }
  });
  root.querySelectorAll('[data-progress]').forEach(el => {
    el.style.setProperty('width', `${el.dataset.progress}%`);
  });
  root.querySelectorAll('[data-timegrid-pos]').forEach(el => {
    // Format: "top|height|left|width" (top/height in px, left/width in %)
    const [top, height, left, width] = el.dataset.timegridPos.split('|');
    if (top) el.style.setProperty('top', `${top}px`);
    if (height) el.style.setProperty('height', `${height}px`);
    if (left) el.style.setProperty('left', `${left}%`);
    if (width) el.style.setProperty('width', `${width}%`);
  });
  root.querySelectorAll('[data-timegrid-height]').forEach(el => {
    el.style.setProperty('height', `${el.dataset.timegridHeight}px`);
  });
  root.querySelectorAll('[data-mobile-order]').forEach(el => {
    el.style.setProperty('--mobile-order', el.dataset.mobileOrder);
  });
  root.querySelectorAll('[data-event-bg]').forEach(el => {
    el.style.setProperty('--event-bg', el.dataset.eventBg);
  });
  root.querySelectorAll('[data-event-border-image]').forEach(el => {
    el.style.setProperty('border-image', `${el.dataset.eventBorderImage} 1`);
    el.style.setProperty('border-image-slice', '1');
  });
}

/**
 * Derive 1-2 letter initials from a person's name when they haven't set custom ones.
 * "Jordin" → "J", "Mary Sue" → "MS". Single-name people get one letter so the
 * default avatar matches the name's first letter (set custom initials for "JJ").
 */
export function derivePersonInitials(name) {
  if (!name) return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/**
 * Render a circular avatar for a person.
 *  - If they have an avatarUrl, show the image
 *  - Otherwise show initials (custom or derived) on their color
 *  - size: 'xs' | 'sm' | 'md' | 'lg' (default sm)
 */
export function renderPersonAvatar(person, opts = {}) {
  const size = opts.size || 'sm';
  const extraClass = opts.className ? ` ${opts.className}` : '';
  if (!person) return `<span class="person-avatar person-avatar--${size}${extraClass}"></span>`;
  const initials = person.initials || derivePersonInitials(person.name || '');
  const color = person.color || '#999';
  if (person.avatarUrl) {
    return `<span class="person-avatar person-avatar--${size}${extraClass}" data-bg-color="${esc(color)}">
      <img src="${esc(person.avatarUrl)}" alt="${esc(person.name || '')}">
    </span>`;
  }
  return `<span class="person-avatar person-avatar--${size}${extraClass}" data-bg-color="${esc(color)}">
    <span class="person-avatar__initials">${esc(initials)}</span>
  </span>`;
}

/**
 * Open the shared Avatar editor sub-sheet — used wherever a person's
 * color / initials / photo can be customized (admin Person form,
 * Setup wizard, etc.). Live preview as the user edits; calls onChange
 * with any subset of { color, initials, photo } on every change so the
 * host form can mirror the avatar in its own UI.
 */
export function openAvatarEditor({ initialColor, initialInitials, initialAvatarUrl, name, onChange }) {
  let color = initialColor;
  let initials = initialInitials || '';
  let photo = initialAvatarUrl || '';

  const CLOSE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  const overlay = document.createElement('div');
  overlay.className = 'ef2-subsheet-overlay';
  const previewPerson = () => ({ name, initials, color, avatarUrl: photo });
  overlay.innerHTML = `<div class="ef2-subsheet ps-avatar-editor">
    <div class="sheet__header">
      <h2 class="sheet__title">Avatar</h2>
      <button class="ef2-icon-btn" id="pae_close" type="button" aria-label="Close">${CLOSE_SVG}</button>
    </div>
    <div class="sheet__content">
      <div class="pae-preview" id="pae_preview">
        ${renderPersonAvatar(previewPerson(), { size: 'xl' })}
      </div>
      <input type="file" accept="image/*" id="pae_photoFile" hidden>
      <div class="pae-photo-row">
        <button class="btn btn--secondary btn--full" id="pae_uploadBtn" type="button">${photo ? 'Replace photo' : 'Upload photo'}</button>
        ${photo ? `<button class="btn btn--ghost btn--sm" id="pae_removeBtn" type="button">Remove photo</button>` : ''}
      </div>
      <label class="field">
        <span class="field__label">Initials (optional)</span>
        <input id="pae_initials" type="text" class="field__input" maxlength="2" autocomplete="off" placeholder="${esc(derivePersonInitials(name) || 'J')}" value="${esc(initials)}">
        <span class="form-hint">Leave blank to auto-use the first letter of the name.</span>
      </label>
      <div class="field">
        <span class="field__label">Color</span>
        ${renderColorButton(color, 'pae_color')}
      </div>
    </div>
    <div class="sheet__footer">
      <button class="btn btn--primary btn--full" id="pae_done" type="button">Done</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('active'));
  applyDataColors(overlay);

  const refreshPreview = () => {
    const slot = overlay.querySelector('#pae_preview');
    if (!slot) return;
    slot.innerHTML = renderPersonAvatar(previewPerson(), { size: 'xl' });
    applyDataColors(slot);
  };

  const close = () => {
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 280);
  };

  overlay.querySelector('#pae_close')?.addEventListener('click', close);
  overlay.querySelector('#pae_done')?.addEventListener('click', close);

  initColorButton(overlay.querySelector('#pae_color')?.closest('.cpick-wrap'), (c) => {
    color = c;
    onChange?.({ color });
    refreshPreview();
  });

  overlay.querySelector('#pae_initials')?.addEventListener('input', (e) => {
    const v = (e.target.value || '').toUpperCase();
    e.target.value = v;
    initials = v.trim();
    onChange?.({ initials });
    refreshPreview();
  });

  const triggerUpload = () => overlay.querySelector('#pae_photoFile')?.click();
  const removePhoto = () => {
    photo = '';
    onChange?.({ photo: '' });
    overlay.querySelector('.pae-photo-row').innerHTML = `
      <button class="btn btn--secondary btn--full" id="pae_uploadBtn" type="button">Upload photo</button>`;
    overlay.querySelector('#pae_uploadBtn').addEventListener('click', triggerUpload);
    refreshPreview();
  };
  const onPhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    openPhotoCropper({
      file,
      size: 320,
      onApply: (dataUrl) => {
        photo = dataUrl;
        onChange?.({ photo });
        overlay.querySelector('.pae-photo-row').innerHTML = `
          <button class="btn btn--secondary btn--full" id="pae_uploadBtn" type="button">Replace photo</button>
          <button class="btn btn--ghost btn--sm" id="pae_removeBtn" type="button">Remove photo</button>`;
        overlay.querySelector('#pae_uploadBtn').addEventListener('click', triggerUpload);
        overlay.querySelector('#pae_removeBtn').addEventListener('click', removePhoto);
        refreshPreview();
      },
    });
  };
  overlay.querySelector('#pae_uploadBtn')?.addEventListener('click', triggerUpload);
  overlay.querySelector('#pae_photoFile')?.addEventListener('change', onPhotoChange);
  overlay.querySelector('#pae_removeBtn')?.addEventListener('click', removePhoto);
}

/**
 * Open a circular photo cropper. User drags to pan, zooms with slider/pinch.
 * Calls onApply(dataUrl) with a JPEG data URL sized to `size` × `size`.
 */
export function openPhotoCropper({ file, size = 320, onApply, onCancel }) {
  const WIN = 280;
  const overlay = document.createElement('div');
  overlay.className = 'photo-cropper-overlay';
  overlay.innerHTML = `<div class="photo-cropper">
    <div class="sheet__header"><h2 class="sheet__title">Adjust photo</h2></div>
    <div class="pc-window" id="pc_win">
      <img class="pc-image" id="pc_img" alt="">
    </div>
    <div class="pc-zoom-row">
      <span aria-hidden="true">−</span>
      <input type="range" id="pc_zoom" min="100" max="300" value="100" step="1">
      <span aria-hidden="true">+</span>
    </div>
    <div class="sheet__footer pc-footer">
      <button class="btn btn--ghost" id="pc_cancel" type="button">Cancel</button>
      <button class="btn btn--primary" id="pc_apply" type="button">Apply</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('active'));

  const img = overlay.querySelector('#pc_img');
  const winEl = overlay.querySelector('#pc_win');
  const zoom = overlay.querySelector('#pc_zoom');

  let imgW = 0, imgH = 0;
  let baseScale = 1;
  let zoomMul = 1;
  let tx = 0, ty = 0;

  const eff = () => baseScale * zoomMul;

  function clamp() {
    const dW = imgW * eff();
    const dH = imgH * eff();
    tx = Math.min(0, Math.max(WIN - dW, tx));
    ty = Math.min(0, Math.max(WIN - dH, ty));
  }

  function apply() {
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${eff()})`;
  }

  const reader = new FileReader();
  reader.onload = () => {
    img.onload = () => {
      imgW = img.naturalWidth;
      imgH = img.naturalHeight;
      baseScale = Math.max(WIN / imgW, WIN / imgH);
      zoomMul = 1;
      zoom.value = '100';
      tx = (WIN - imgW * baseScale) / 2;
      ty = (WIN - imgH * baseScale) / 2;
      apply();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);

  let dragStart = null;
  const startDrag = (x, y) => { dragStart = { x, y, tx, ty }; };
  const moveDrag = (x, y) => {
    if (!dragStart) return;
    tx = dragStart.tx + (x - dragStart.x);
    ty = dragStart.ty + (y - dragStart.y);
    clamp();
    apply();
  };
  const endDrag = () => { dragStart = null; };

  // Document-level mouse listeners are removed on close — each crop session
  // used to leave them (and the cropper's closure) attached forever.
  const onDocMove = e => moveDrag(e.clientX, e.clientY);
  winEl.addEventListener('mousedown', e => { e.preventDefault(); startDrag(e.clientX, e.clientY); });
  document.addEventListener('mousemove', onDocMove);
  document.addEventListener('mouseup', endDrag);
  winEl.addEventListener('touchstart', e => { const t = e.touches[0]; startDrag(t.clientX, t.clientY); }, { passive: true });
  winEl.addEventListener('touchmove', e => { e.preventDefault(); const t = e.touches[0]; moveDrag(t.clientX, t.clientY); }, { passive: false });
  winEl.addEventListener('touchend', endDrag);

  zoom.addEventListener('input', () => {
    const oldEff = eff();
    zoomMul = parseInt(zoom.value, 10) / 100;
    const newEff = eff();
    const cw = WIN / 2;
    const anchorX = (cw - tx) / oldEff;
    const anchorY = (cw - ty) / oldEff;
    tx = cw - anchorX * newEff;
    ty = cw - anchorY * newEff;
    clamp();
    apply();
  });

  const close = () => {
    document.removeEventListener('mousemove', onDocMove);
    document.removeEventListener('mouseup', endDrag);
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 220);
  };

  overlay.querySelector('#pc_cancel').addEventListener('click', () => { close(); onCancel?.(); });
  overlay.querySelector('#pc_apply').addEventListener('click', () => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const e2 = eff();
    ctx.drawImage(img, -tx / e2, -ty / e2, WIN / e2, WIN / e2, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    close();
    onApply?.(dataUrl);
  });
}

function formatEventTime(time24) {
  if (!time24) return '';
  const [h, m] = time24.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function formatMovedDate(dateStr) {
  if (!dateStr) return 'moved';
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const d = new Date(dateStr + 'T12:00:00');
  if (isNaN(d)) return 'moved';
  return `${days[d.getDay()]} ${d.getMonth()+1}/${d.getDate()}`;
}

/**
 * Navigation bar configuration.
 * Adding a page = adding one entry here + creating the HTML file.
 */
const NAV_ITEMS = [
  { label: 'Home',    href: 'index.html',      id: 'home' },
  { label: 'Rewards', href: 'rewards.html',    id: 'rewards' },
  { label: 'Scores',  href: 'scoreboard.html', id: 'scoreboard' },
  { label: 'Tracker', href: 'tracker.html',    id: 'tracker' }
];

/**
 * Bottom navigation. 5 items: Home, Rewards, Scores, Tracker, More.
 * More is a button (opens a sheet in-page); the first four are anchors.
 *
 * Signatures:
 *   renderNavBar(activePage)                       // legacy — More is rendered
 *                                                  //   but unbound (no-op)
 *   renderNavBar(activePage, { onMoreClick })      // Phase 1+ — dashboard binds More
 *
 * Person-link mode: the page rewrites href values after render (existing behavior).
 */
export function renderNavBar(activePage, options = {}) {
  // Slot 1 (Home) and slot 5 (More) are locked. Slots 2/3/4 are user-pickable
  // from the Customize sheet. `options.tabs` is the user's pick (array of 3
  // page IDs); falls back to defaults when omitted (initial page-load before
  // we know who's linked).
  const PAGE_DEFS = {
    home:       { page: 'home',       href: 'index.html',      label: 'Home',    svg: `<path d="M3 12l9-9 9 9"></path><path d="M5 10v10h14V10"></path>` },
    kitchen:    { page: 'kitchen',    href: 'kitchen.html',    label: 'Kitchen', svg: `<path d="M3 2v7a3 3 0 0 0 6 0V2"/><path d="M6 9v13"/><path d="M14 2v20"/><path d="M18 2c-2 2-3 4-3 7s1 4 3 4v9"/>` },
    calendar:   { page: 'calendar',   href: 'calendar.html',   label: 'Calendar', svg: `<rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>` },
    scoreboard: { page: 'scoreboard', href: 'scoreboard.html', label: 'Scores',  svg: `<path d="M8 21h8"></path><path d="M12 17v4"></path><path d="M17 4h3v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V4h3"></path><path d="M7 4h10v5a5 5 0 0 1-10 0z"></path>` },
    rewards:    { page: 'rewards',    href: 'rewards.html',    label: 'Rewards', svg: `<path d="M20 12v10H4V12"/><rect x="2" y="7" width="20" height="5" rx="1"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>` },
    tracker:    { page: 'tracker',    href: 'tracker.html',    label: 'Tracker', svg: `<line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line>` },
    activities: { page: 'activities', href: 'activities.html', label: 'Activities', svg: `<path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>` },
  };
  // Build a user-pick-or-default ordered list of the 3 middle slots, then wrap
  // with Home up front. When the caller doesn't pass tabs explicitly, fall
  // back to whatever's saved in localStorage (covers pages that haven't been
  // migrated to initBottomNav yet so the user's choice still applies).
  let userTabs = Array.isArray(options.tabs) && options.tabs.length === 3 ? options.tabs : null;
  if (!userTabs) {
    try {
      const raw = JSON.parse(localStorage.getItem('dr-customize-navTabs') || 'null');
      if (Array.isArray(raw) && raw.length === 3) userTabs = raw;
    } catch { /* */ }
  }
  if (!userTabs) userTabs = DEFAULT_NAV_TABS;
  const middleTabs = userTabs.map(id => PAGE_DEFS[id]).filter(Boolean);
  // If the user's stored selection has dropped an unknown page (e.g. we
  // renamed a page), fall through to defaults for the missing slots.
  while (middleTabs.length < 3) middleTabs.push(PAGE_DEFS[DEFAULT_NAV_TABS[middleTabs.length]]);
  const items = [PAGE_DEFS.home, ...middleTabs.slice(0, 3)];
  const mainPages = new Set(items.map(i => i.page));
  const moreActive = activePage && !mainPages.has(activePage);
  const personHome = (typeof sessionStorage !== 'undefined') ? sessionStorage.getItem('dr-person-home') : null;
  const navEnv = (typeof location !== 'undefined') ? new URLSearchParams(location.search).get('env') : null;
  const linkItems = items.map(it => {
    const isActive = it.page === activePage;
    let href = it.href;
    if (personHome) {
      href = it.page === 'home'
        ? `person.html?person=${encodeURIComponent(personHome)}`
        : `${it.href}?person=${encodeURIComponent(personHome)}`;
    }
    // Preserve the dev env so tapping a nav tab doesn't bounce a dev session to prod.
    if (navEnv) href += (href.includes('?') ? '&' : '?') + `env=${encodeURIComponent(navEnv)}`;
    return `<a class="bottom-nav__item${isActive ? ' is-active' : ''}" href="${href}" data-page="${it.page}">
      <svg class="nav-item__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <g class="nav-icon__base">${it.svg}</g>
        <g class="nav-icon__core">${it.svg}</g>
      </svg>
      <span class="nav-item__label">${esc(it.label)}</span>
    </a>`;
  }).join('');
  const moreItem = `<button class="bottom-nav__item${moreActive ? ' is-active' : ''}" id="navMore" type="button"${options.onMoreClick ? '' : ' data-more-unbound="1"'}>
    <svg class="nav-item__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <g class="nav-icon__base">
        <circle cx="5" cy="12" r="1.5"></circle>
        <circle cx="12" cy="12" r="1.5"></circle>
        <circle cx="19" cy="12" r="1.5"></circle>
      </g>
      <g class="nav-icon__core">
        <circle cx="5" cy="12" r="1.5"></circle>
        <circle cx="12" cy="12" r="1.5"></circle>
        <circle cx="19" cy="12" r="1.5"></circle>
      </g>
    </svg>
    <span class="nav-item__label">More</span>
  </button>`;
  return `<nav class="bottom-nav" role="navigation" aria-label="Main navigation">${linkItems}${moreItem}</nav>`;
}

/**
 * Wire the #navMore button on non-dashboard pages.
 * Shows a sheet with Admin, Calendar, Rewards, Theme options (alphabetical).
 * Call after renderNavBar() has mounted to DOM.
 * @param {HTMLElement} sheetMount - element to mount the sheet into
 * @param {Function} getTheme - returns current family theme for openDeviceThemeSheet
 * @param {object} [personOpts] - { person, writePerson, displayDefaults } for person mode
 * @param {object} [familyOpts] - { settings, writeSettings, displayDefaults } for family-defaults mode
 * @param {Function} [onApply] - called after a theme/pref change so the page can re-render
 */
/**
 * One-call bottom-nav setup: renders the nav bar with user's preferred tabs
 * and wires the More menu. Also listens for nav-tab changes (fired when the
 * Customize sheet reorders) and re-renders both the bar and the More handler.
 *
 * Replaces the two-step pattern (renderNavBar + initNavMore) every page used
 * to do separately. Pages just call this once.
 */
export function initBottomNav({ navMount, activePage, sheetMount, getTheme, personOpts, currentPage, onPageRender }) {
  function paint() {
    const tabs = readNavTabsPref(personOpts);
    if (navMount) navMount.innerHTML = renderNavBar(activePage, { tabs, onMoreClick: true });
    initNavMore(sheetMount, getTheme, personOpts, undefined, () => { onPageRender?.(); }, { currentPage });
  }
  paint();
  document.addEventListener('dr-nav-tabs-changed', paint);
}

export function initNavMore(sheetMount, getTheme, personOpts, familyOpts, onApply, opts = {}) {
  const currentPage = opts.currentPage || location.pathname.split('/').pop().replace('.html', '').replace('index', 'home');
  const _svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20">${p}</svg>`;
  const ALL_PAGES = {
    kitchen:    { id: 'kitchen',    label: 'Kitchen',  href: 'kitchen.html',    icon: _svg('<path d="M3 11h18M3 11V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v5M3 11v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8"></path>') },
    calendar:   { id: 'calendar',   label: 'Calendar', href: 'calendar.html',   icon: _svg('<rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>') },
    scoreboard: { id: 'scoreboard', label: 'Scores',   href: 'scoreboard.html', icon: _svg('<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>') },
    rewards:    { id: 'rewards',    label: 'Rewards',  href: 'rewards.html',    icon: _svg('<polyline points="20 12 20 22 4 22 4 12"></polyline><rect x="2" y="7" width="20" height="5"></rect><line x1="12" y1="22" x2="12" y2="7"></line><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"></path>') },
    tracker:    { id: 'tracker',    label: 'Tracker',  href: 'tracker.html',    icon: _svg('<line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line>') },
    admin:      { id: 'admin',      label: 'Admin',      href: 'admin.html',      icon: _svg('<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>') },
    activities: { id: 'activities', label: 'Activities', href: 'activities.html', icon: _svg('<path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>') },
    signin:     { id: 'signin',     label: 'Sign-in',    href: 'signin.html',     icon: _svg('<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line>') },
  };
  const customizeItem = { id: 'customize', label: 'Customize', icon: _svg('<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>') };

  // Resolve the user's nav choice (which 3 pages occupy slots 2/3/4) so we can
  // surface the *other* pages in More. Defaults match the historical nav order.
  const navTabs = readNavTabsPref(personOpts);
  // "Pages not in user's nav" + Admin + Customize, deduped against the current
  // page (no point linking to where you already are).
  const overflowPages = Object.values(ALL_PAGES).filter(p =>
    !navTabs.includes(p.id) && p.id !== currentPage && p.id !== 'admin' && p.id !== 'signin'
  );
  const items = [...overflowPages, ALL_PAGES.admin, customizeItem, ALL_PAGES.signin];

  function openMoreSheet() {
    sheetMount.innerHTML = renderBottomSheet(
      `<h3 class="sheet-section-title">More</h3>${renderOverflowMenu(items)}`
    );
    requestAnimationFrame(() => {
      const sheet = document.getElementById('bottomSheet');
      sheet?.classList.add('active');
      sheet?.addEventListener('click', (e) => {
        if (e.target === sheet) sheetMount.innerHTML = '';
      });
    });
    sheetMount.querySelector('.overflow-menu')?.addEventListener('click', (ev) => {
      const row = ev.target.closest('[data-item-id]');
      if (!row) return;
      sheetMount.innerHTML = '';
      const id = row.dataset.itemId;
      const page = ALL_PAGES[id];
      if (page) {
        // Preserve the dev env so the More menu doesn't bounce a dev session to prod.
        const env = new URLSearchParams(location.search).get('env');
        location.href = env ? `${page.href}${page.href.includes('?') ? '&' : '?'}env=${encodeURIComponent(env)}` : page.href;
        return;
      }
      if (id === 'customize') openDeviceThemeSheet(sheetMount, typeof getTheme === 'function' ? getTheme() : getTheme, onApply, personOpts, familyOpts, { currentPage });
    });
  }

  document.getElementById('navMore')?.addEventListener('click', openMoreSheet);
  // #headerAdmin is NOT re-rendered with the nav bar, so re-running initNavMore
  // (every dr-nav-tabs-changed repaint) must not stack another listener on it.
  const headerAdmin = document.getElementById('headerAdmin');
  if (headerAdmin && !headerAdmin.dataset.navBound) {
    headerAdmin.dataset.navBound = '1';
    headerAdmin.addEventListener('click', () => {
      // Preserve dev env so the gear doesn't kick a dev session back to prod.
      const env = new URLSearchParams(location.search).get('env');
      location.href = env ? `admin.html?env=${encodeURIComponent(env)}` : 'admin.html';
    });
  }
}

// Default nav tabs (matches existing nav order). slots[0..2] map to the middle
// three slots of the 5-slot bar; Home is locked to slot 1, More to slot 5.
export const DEFAULT_NAV_TABS = ['kitchen', 'scoreboard', 'rewards'];

// Read the user's preferred nav tabs from person.prefs.customize.navTabs (if
// linkedPerson) or device localStorage (if not). Falls back to defaults.
export function readNavTabsPref(personOpts) {
  let raw = null;
  if (personOpts?.person?.prefs?.customize?.navTabs) {
    raw = personOpts.person.prefs.customize.navTabs;
  } else {
    try { raw = JSON.parse(localStorage.getItem('dr-customize-navTabs') || 'null'); } catch { /* */ }
  }
  if (!Array.isArray(raw) || raw.length !== 3) return [...DEFAULT_NAV_TABS];
  const valid = raw.filter(id => ['kitchen','calendar','scoreboard','rewards','tracker','activities'].includes(id));
  if (valid.length !== 3 || new Set(valid).size !== 3) return [...DEFAULT_NAV_TABS];
  return valid;
}

// The person object carries a synthetic `id` field in memory; never persist
// it into the record itself (rundown/people/{id} shouldn't contain id).
function personRecordForWrite(person) {
  const { id, ...data } = person;
  return data;
}

// Write nav tabs to person (if linkedPerson) or localStorage. Mirrors the read
// path's branching logic so the same UI works in both contexts.
export async function writeNavTabsPref(personOpts, tabs) {
  if (personOpts?.writePerson && personOpts?.person) {
    const next = {
      ...personOpts.person,
      prefs: {
        ...(personOpts.person.prefs || {}),
        customize: {
          ...((personOpts.person.prefs || {}).customize || {}),
          navTabs: tabs,
        },
      },
    };
    await personOpts.writePerson(personOpts.person.id, personRecordForWrite(next));
    personOpts.person = next;
  } else {
    try { localStorage.setItem('dr-customize-navTabs', JSON.stringify(tabs)); } catch { /* */ }
  }
}

// ── Kitchen Customize prefs (per-person OR device-local) ──────────────────
const KITCHEN_PREFS_DEFAULT = {
  slotNudge:    { breakfast: false, lunch: false, school: false, dinner: true, snack: false },
  daysShown:    7,
  recipesSort:  'alpha',
  cardDensity:  'roomy',
  tabs:         ['meals', 'recipes', 'lists'],
};

export function readKitchenCustomize(personOpts) {
  let raw = null;
  if (personOpts?.person?.prefs?.customize?.kitchen) {
    raw = personOpts.person.prefs.customize.kitchen;
  } else {
    try { raw = JSON.parse(localStorage.getItem('dr-customize-kitchen') || 'null'); } catch { /* */ }
  }
  if (!raw || typeof raw !== 'object') return { ...KITCHEN_PREFS_DEFAULT, slotNudge: { ...KITCHEN_PREFS_DEFAULT.slotNudge } };
  return {
    slotNudge:   { ...KITCHEN_PREFS_DEFAULT.slotNudge, ...(raw.slotNudge || {}) },
    daysShown:   [3, 7, 14].includes(raw.daysShown) ? raw.daysShown : KITCHEN_PREFS_DEFAULT.daysShown,
    recipesSort: typeof raw.recipesSort === 'string' ? raw.recipesSort : KITCHEN_PREFS_DEFAULT.recipesSort,
    cardDensity: ['compact', 'roomy'].includes(raw.cardDensity) ? raw.cardDensity : KITCHEN_PREFS_DEFAULT.cardDensity,
    tabs:        normalizeTabsPref(raw.tabs, ['meals', 'recipes', 'lists'], KITCHEN_PREFS_DEFAULT.tabs),
  };
}

// Filtered stored tabs can come back empty (corrupted/legacy data) — the
// "keep at least one" guard only lives in the toggle UI, so fall back to the
// defaults rather than rendering a page with zero tabs.
function normalizeTabsPref(rawTabs, validTabs, defaults) {
  if (!Array.isArray(rawTabs)) return [...defaults];
  const filtered = rawTabs.filter(t => validTabs.includes(t));
  return filtered.length > 0 ? filtered : [...defaults];
}

export async function writeKitchenCustomize(personOpts, patch) {
  const current = readKitchenCustomize(personOpts);
  const next = { ...current, ...patch };
  if (personOpts?.writePerson && personOpts?.person) {
    // Mutate prefs IN PLACE so external references to the same person object
    // (e.g. kitchen.js linkedPerson) see the update on the next render.
    if (!personOpts.person.prefs) personOpts.person.prefs = {};
    if (!personOpts.person.prefs.customize) personOpts.person.prefs.customize = {};
    personOpts.person.prefs.customize.kitchen = next;
    await personOpts.writePerson(personOpts.person.id, personRecordForWrite(personOpts.person));
  } else {
    try { localStorage.setItem('dr-customize-kitchen', JSON.stringify(next)); } catch { /* */ }
  }
}

// ── Rewards Customize prefs (per-person OR device-local) ─────────────────
const REWARDS_PREFS_DEFAULT = {
  tabs: ['shop', 'bank', 'history', 'approvals'],
  shopSort: 'cost',
  cardDensity: 'roomy',
  showFamilyBanner: true,
  cardShow: {
    approvalLabel: true,
    description: true,
    stockBadge: true,
    streakBadge: true,
    progressBar: true,
  },
};

export function readRewardsCustomize(personOpts) {
  let raw = null;
  if (personOpts?.person?.prefs?.customize?.rewards) {
    raw = personOpts.person.prefs.customize.rewards;
  } else {
    try { raw = JSON.parse(localStorage.getItem('dr-customize-rewards') || 'null'); } catch { /* */ }
  }
  if (!raw || typeof raw !== 'object') return {
    ...REWARDS_PREFS_DEFAULT,
    cardShow: { ...REWARDS_PREFS_DEFAULT.cardShow },
  };
  return {
    tabs:             normalizeTabsPref(raw.tabs, ['shop', 'bank', 'history', 'approvals'], REWARDS_PREFS_DEFAULT.tabs),
    shopSort:         ['name', 'cost', 'closest'].includes(raw.shopSort) ? raw.shopSort : REWARDS_PREFS_DEFAULT.shopSort,
    cardDensity:      ['roomy', 'compact'].includes(raw.cardDensity) ? raw.cardDensity : REWARDS_PREFS_DEFAULT.cardDensity,
    showFamilyBanner: raw.showFamilyBanner !== false,
    cardShow:         { ...REWARDS_PREFS_DEFAULT.cardShow, ...(raw.cardShow || {}) },
  };
}

export async function writeRewardsCustomize(personOpts, patch) {
  const current = readRewardsCustomize(personOpts);
  const next = { ...current, ...patch };
  if (personOpts?.writePerson && personOpts?.person) {
    // Mutate prefs IN PLACE so external references to the same person object
    // (e.g. rewards.js viewerPerson) see the update on the next render.
    if (!personOpts.person.prefs) personOpts.person.prefs = {};
    if (!personOpts.person.prefs.customize) personOpts.person.prefs.customize = {};
    personOpts.person.prefs.customize.rewards = next;
    await personOpts.writePerson(personOpts.person.id, personRecordForWrite(personOpts.person));
  } else {
    try { localStorage.setItem('dr-customize-rewards', JSON.stringify(next)); } catch { /* */ }
  }
}

const SCOREBOARD_PREFS_DEFAULT = {
  defaultPeriod: 'week',
  showFamilyBanner: true,
  cardShow: {
    rankChip: true,
    leaderRing: true,
    badgeIcons: true,
    timeToGrade: true,
  },
  sections: {
    highlights: true,
    categoryLeaders: true,
  },
  drilldown: {
    familyCompare: true,
    timeContributed: true,
    achievementGallery: true,
    heatmap: true,
    kudosButton: true,
  },
};

export function readScoreboardCustomize(personOpts) {
  let raw = null;
  if (personOpts?.person?.prefs?.customize?.scoreboard) {
    raw = personOpts.person.prefs.customize.scoreboard;
  } else {
    try { raw = JSON.parse(localStorage.getItem('dr-customize-scoreboard') || 'null'); } catch { /* */ }
  }
  if (!raw || typeof raw !== 'object') return {
    ...SCOREBOARD_PREFS_DEFAULT,
    cardShow: { ...SCOREBOARD_PREFS_DEFAULT.cardShow },
    sections: { ...SCOREBOARD_PREFS_DEFAULT.sections },
    drilldown: { ...SCOREBOARD_PREFS_DEFAULT.drilldown },
  };
  return {
    defaultPeriod:    ['today', 'week', 'month', 'year'].includes(raw.defaultPeriod) ? raw.defaultPeriod : SCOREBOARD_PREFS_DEFAULT.defaultPeriod,
    showFamilyBanner: raw.showFamilyBanner !== false,
    cardShow:         { ...SCOREBOARD_PREFS_DEFAULT.cardShow, ...(raw.cardShow || {}) },
    sections:         { ...SCOREBOARD_PREFS_DEFAULT.sections, ...(raw.sections || {}) },
    drilldown:        { ...SCOREBOARD_PREFS_DEFAULT.drilldown, ...(raw.drilldown || {}) },
  };
}

export async function writeScoreboardCustomize(personOpts, patch) {
  const current = readScoreboardCustomize(personOpts);
  const next = { ...current, ...patch };
  if (personOpts?.writePerson && personOpts?.person) {
    // Mutate prefs IN PLACE so external references (scoreboard.html linkedPerson)
    // see the update on the next render.
    if (!personOpts.person.prefs) personOpts.person.prefs = {};
    if (!personOpts.person.prefs.customize) personOpts.person.prefs.customize = {};
    personOpts.person.prefs.customize.scoreboard = next;
    await personOpts.writePerson(personOpts.person.id, personRecordForWrite(personOpts.person));
  } else {
    try { localStorage.setItem('dr-customize-scoreboard', JSON.stringify(next)); } catch { /* */ }
  }
}

// Renderer for the "Navigation buttons" section in Customize. Drag-drop list
// of all 5 main pages; the top 3 occupy nav slots 2/3/4. Caller binds via
// bindNavTabsSection() after the sheet mounts.
function renderNavTabsSection(personOpts) {
  const ALL = [
    { id: 'kitchen',    label: 'Kitchen'    },
    { id: 'calendar',   label: 'Calendar'   },
    { id: 'scoreboard', label: 'Scores'     },
    { id: 'rewards',    label: 'Rewards'    },
    { id: 'tracker',    label: 'Tracker'    },
    { id: 'activities', label: 'Activities' },
  ];
  const tabs = readNavTabsPref(personOpts);
  // Order: user's 3 picks first (in their nav slot order), then the rest.
  const ordered = [
    ...tabs.map(id => ALL.find(p => p.id === id)).filter(Boolean),
    ...ALL.filter(p => !tabs.includes(p.id)),
  ];
  // <details> collapsed by default — this is a "set once" preference, so
  // it shouldn't take up vertical space on every Customize open.
  return `<details class="dt-section dt-collapsible">
    <summary class="dt-collapsible__summary">
      <span class="form-label">Navigation buttons</span>
      <svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
    </summary>
    <p class="form-hint mt-xs">Top 3 appear in the bottom nav. The rest live under More. Drag to reorder.</p>
    <ul class="nav-edit-list" id="dt_navEdit">
      ${ordered.map((p, i) => `
        <li class="nav-edit-row${i < 3 ? ' nav-edit-row--in-nav' : ''}" data-page="${p.id}">
          <span class="nav-edit-handle" aria-label="Drag to reorder">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="18" height="18"><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/></svg>
          </span>
          <span class="nav-edit-label">${esc(p.label)}</span>
          <span class="nav-edit-status">${i < 3 ? `Slot ${i + 2}` : 'In More'}</span>
        </li>
      `).join('')}
    </ul>
  </details>`;
}

function bindNavTabsSection(mountEl, personOpts, onApply, currentPage) {
  const list = mountEl.querySelector('#dt_navEdit');
  if (!list) return;
  let dragging = null;
  let startY = 0;
  let originalIndex = 0;

  function updateBadges() {
    Array.from(list.children).forEach((row, i) => {
      const isInNav = i < 3;
      row.classList.toggle('nav-edit-row--in-nav', isInNav);
      const statusEl = row.querySelector('.nav-edit-status');
      if (statusEl) statusEl.textContent = isInNav ? `Slot ${i + 2}` : 'In More';
    });
  }

  // Document-level move/up listeners so the drag survives even when the
  // user's finger drifts off the small grip handle (very common on touch
  // devices). Local pointerdown on the handle still gates the start so
  // accidental sheet-scroll drags aren't intercepted.
  function onMove(e) {
    if (!dragging) return;
    const dy = e.clientY - startY;
    const rowHeight = dragging.offsetHeight || 44;
    const moveBy = Math.round(dy / rowHeight);
    const newIdx = Math.max(0, Math.min(list.children.length - 1, originalIndex + moveBy));
    const currentIdx = Array.from(list.children).indexOf(dragging);
    if (newIdx !== currentIdx) {
      const before = list.children[newIdx];
      if (newIdx < currentIdx) list.insertBefore(dragging, before);
      else list.insertBefore(dragging, before.nextSibling);
      updateBadges();
    }
    e.preventDefault();
  }

  async function onUp() {
    if (!dragging) return;
    const row = dragging;
    row.classList.remove('is-dragging');
    dragging = null;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
    const newTabs = Array.from(list.children).slice(0, 3).map(r => r.dataset.page);
    await writeNavTabsPref(personOpts, newTabs);
    document.dispatchEvent(new CustomEvent('dr-nav-tabs-changed', { detail: { tabs: newTabs } }));
    if (onApply) onApply();
  }

  list.querySelectorAll('.nav-edit-row').forEach(row => {
    const handle = row.querySelector('.nav-edit-handle');
    handle?.addEventListener('pointerdown', (e) => {
      dragging = row;
      startY = e.clientY;
      originalIndex = Array.from(list.children).indexOf(row);
      row.classList.add('is-dragging');
      // Move/up listeners are document-wide so finger-drift doesn't
      // disconnect the drag. Capture stays as a defense-in-depth fallback.
      handle.setPointerCapture?.(e.pointerId);
      document.addEventListener('pointermove',   onMove);
      document.addEventListener('pointerup',     onUp);
      document.addEventListener('pointercancel', onUp);
      e.preventDefault();
    });
  });
}

// Renderer for the Kitchen-specific Customize section. Only shown when
// currentPage === 'kitchen'. Bind via bindKitchenCustomizeSection().
// Each setting (or closely-related group) is its own <details> collapsible
// so the page section reads as a tidy list of headings until the user
// opens one to tweak it. All closed by default — "set once, forget."
function renderKitchenCustomizeSection(personOpts) {
  const prefs = readKitchenCustomize(personOpts);
  const slotLabels = { breakfast: 'Breakfast', lunch: 'Lunch', school: 'School', dinner: 'Dinner', snack: 'Snack' };
  const sortLabels = { alpha: 'A–Z', recent: 'Recent', quickest: 'Quickest', 'last-cooked': 'Last cooked', 'highest-rated': 'Top rated' };
  const chev = `<svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;
  return `<div class="dt-section dt-section--page">
    <label class="form-label">Kitchen</label>
    <p class="form-hint mt-xs">Settings that only apply to this page.</p>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Kitchen tabs</span>${chev}
      </summary>
      <p class="form-hint mt-xs">Hide tabs you don't use. Always keeps at least one visible.</p>
      ${['meals', 'recipes', 'lists'].map(t => `
        <div class="dt-toggle-row"><span class="dt-toggle-row__label">${esc(t.charAt(0).toUpperCase() + t.slice(1))}</span>
          <label class="form-toggle"><input type="checkbox" data-kc-tab="${esc(t)}"${prefs.tabs.includes(t) ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
      `).join('')}
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Meals tab</span>${chev}
      </summary>
      <div class="form-group mt-sm">
        <label class="form-label form-label--sub">Days shown</label>
        <div class="segmented-control" id="dt_kcDaysShown">
          ${[3, 7, 14].map(d => `<button type="button" class="segmented-btn${prefs.daysShown === d ? ' segmented-btn--active' : ''}" data-days="${d}">${d}</button>`).join('')}
        </div>
      </div>
      <div class="form-group mt-md">
        <label class="form-label form-label--sub">Show empty slots as nudges</label>
        <p class="form-hint mt-xs">Active slots show as "Plan ___" on the day cards even when empty.</p>
        ${Object.entries(slotLabels).map(([k, label]) => `
          <div class="dt-toggle-row"><span class="dt-toggle-row__label">${esc(label)}</span>
            <label class="form-toggle"><input type="checkbox" data-kc-slot="${esc(k)}"${prefs.slotNudge[k] ? ' checked' : ''}><span class="form-toggle__track"></span></label>
          </div>
        `).join('')}
      </div>
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Recipes tab</span>${chev}
      </summary>
      <div class="form-group mt-sm">
        <label class="form-label form-label--sub">Default sort</label>
        <div class="dt-themes" id="dt_kcRecipesSort">
          ${Object.entries(sortLabels).map(([k, label]) => `<button class="dt-theme-btn${prefs.recipesSort === k ? ' dt-theme-btn--active' : ''}" data-sort="${esc(k)}" type="button">${esc(label)}</button>`).join('')}
        </div>
      </div>
      <div class="form-group mt-md">
        <label class="form-label form-label--sub">Card density</label>
        <div class="segmented-control" id="dt_kcCardDensity">
          <button type="button" class="segmented-btn${prefs.cardDensity === 'roomy'   ? ' segmented-btn--active' : ''}" data-density="roomy">Roomy</button>
          <button type="button" class="segmented-btn${prefs.cardDensity === 'compact' ? ' segmented-btn--active' : ''}" data-density="compact">Compact</button>
        </div>
      </div>
    </details>
  </div>`;
}

function bindKitchenCustomizeSection(mountEl, personOpts, onApply) {
  if (!mountEl.querySelector('.dt-section--page')) return;
  const refire = () => { if (onApply) onApply(); };

  // Slot nudge toggles
  mountEl.querySelectorAll('[data-kc-slot]').forEach(input => {
    input.addEventListener('change', async () => {
      const prefs = readKitchenCustomize(personOpts);
      prefs.slotNudge[input.dataset.kcSlot] = input.checked;
      await writeKitchenCustomize(personOpts, { slotNudge: prefs.slotNudge });
      refire();
    });
  });

  // Days shown segmented
  mountEl.querySelectorAll('#dt_kcDaysShown .segmented-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      mountEl.querySelectorAll('#dt_kcDaysShown .segmented-btn').forEach(b => b.classList.remove('segmented-btn--active'));
      btn.classList.add('segmented-btn--active');
      await writeKitchenCustomize(personOpts, { daysShown: parseInt(btn.dataset.days, 10) });
      refire();
    });
  });

  // Recipes sort
  mountEl.querySelectorAll('#dt_kcRecipesSort .dt-theme-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      mountEl.querySelectorAll('#dt_kcRecipesSort .dt-theme-btn').forEach(b => b.classList.remove('dt-theme-btn--active'));
      btn.classList.add('dt-theme-btn--active');
      await writeKitchenCustomize(personOpts, { recipesSort: btn.dataset.sort });
      refire();
    });
  });

  // Card density
  mountEl.querySelectorAll('#dt_kcCardDensity .segmented-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      mountEl.querySelectorAll('#dt_kcCardDensity .segmented-btn').forEach(b => b.classList.remove('segmented-btn--active'));
      btn.classList.add('segmented-btn--active');
      await writeKitchenCustomize(personOpts, { cardDensity: btn.dataset.density });
      refire();
    });
  });

  // Tab visibility — guard against turning off the last tab.
  mountEl.querySelectorAll('[data-kc-tab]').forEach(input => {
    input.addEventListener('change', async () => {
      const allInputs = Array.from(mountEl.querySelectorAll('[data-kc-tab]'));
      const enabled = allInputs.filter(i => i.checked).map(i => i.dataset.kcTab);
      if (enabled.length === 0) {
        input.checked = true; // revert — must keep at least one
        return;
      }
      await writeKitchenCustomize(personOpts, { tabs: enabled });
      refire();
    });
  });
}

function renderRewardsCustomizeSection(personOpts) {
  const prefs = readRewardsCustomize(personOpts);
  const sortLabels = { name: 'A–Z', cost: 'Cost', closest: 'Closest to affordable' };
  const chev = `<svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;
  return `<div class="dt-section dt-section--page">
    <label class="form-label">Rewards</label>
    <p class="form-hint mt-xs">Settings that only apply to this page.</p>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Rewards tabs</span>${chev}
      </summary>
      <p class="form-hint mt-xs">Hide tabs you don't use. Always keeps at least one visible.</p>
      ${[
        { id: 'shop',      label: 'Shop' },
        { id: 'bank',      label: 'Bank' },
        { id: 'history',   label: 'History' },
        { id: 'approvals', label: 'Approve' },
      ].map(t => `
        <div class="dt-toggle-row"><span class="dt-toggle-row__label">${esc(t.label)}</span>
          <label class="form-toggle"><input type="checkbox" data-rc-tab="${esc(t.id)}"${prefs.tabs.includes(t.id) ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
      `).join('')}
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Shop tab</span>${chev}
      </summary>
      <div class="form-group mt-sm">
        <label class="form-label form-label--sub">Default sort</label>
        <div class="dt-themes" id="dt_rcShopSort">
          ${Object.entries(sortLabels).map(([k, label]) => `<button class="dt-theme-btn${prefs.shopSort === k ? ' dt-theme-btn--active' : ''}" data-sort="${esc(k)}" type="button">${esc(label)}</button>`).join('')}
        </div>
      </div>
      <div class="form-group mt-md">
        <label class="form-label form-label--sub">Card density</label>
        <div class="segmented-control" id="dt_rcCardDensity">
          <button type="button" class="segmented-btn${prefs.cardDensity === 'roomy'   ? ' segmented-btn--active' : ''}" data-density="roomy">Roomy</button>
          <button type="button" class="segmented-btn${prefs.cardDensity === 'compact' ? ' segmented-btn--active' : ''}" data-density="compact">Compact</button>
        </div>
      </div>
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Show on reward cards</span>${chev}
      </summary>
      ${[
        { key: 'approvalLabel', label: 'Instant / Approval label' },
        { key: 'description',   label: 'Description line' },
        { key: 'stockBadge',    label: 'Stock count badge' },
        { key: 'streakBadge',   label: 'Streak badge' },
        { key: 'progressBar',   label: 'Progress bar' },
      ].map(t => `
        <div class="dt-toggle-row"><span class="dt-toggle-row__label">${esc(t.label)}</span>
          <label class="form-toggle"><input type="checkbox" data-rc-show="${esc(t.key)}"${prefs.cardShow[t.key] ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
      `).join('')}
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Family banner</span>${chev}
      </summary>
      <div class="dt-toggle-row"><span class="dt-toggle-row__label">Show family balance summary</span>
        <label class="form-toggle"><input type="checkbox" id="dt_rcFamBanner"${prefs.showFamilyBanner ? ' checked' : ''}><span class="form-toggle__track"></span></label>
      </div>
      <p class="form-hint mt-xs">Hidden automatically in kid mode and single-person families.</p>
    </details>
  </div>`;
}

function bindRewardsCustomizeSection(mountEl, personOpts, onApply) {
  if (!mountEl.querySelector('.dt-section--page')) return;
  const refire = () => { if (onApply) onApply(); };

  mountEl.querySelectorAll('[data-rc-tab]').forEach(input => {
    input.addEventListener('change', async () => {
      const checked = Array.from(mountEl.querySelectorAll('[data-rc-tab]:checked')).map(i => i.dataset.rcTab);
      if (checked.length === 0) { input.checked = true; return; }
      await writeRewardsCustomize(personOpts, { tabs: checked });
      refire();
    });
  });

  mountEl.querySelectorAll('#dt_rcShopSort [data-sort]').forEach(btn => {
    btn.addEventListener('click', async () => {
      mountEl.querySelectorAll('#dt_rcShopSort [data-sort]').forEach(b => b.classList.remove('dt-theme-btn--active'));
      btn.classList.add('dt-theme-btn--active');
      await writeRewardsCustomize(personOpts, { shopSort: btn.dataset.sort });
      refire();
    });
  });

  mountEl.querySelectorAll('#dt_rcCardDensity [data-density]').forEach(btn => {
    btn.addEventListener('click', async () => {
      mountEl.querySelectorAll('#dt_rcCardDensity [data-density]').forEach(b => b.classList.remove('segmented-btn--active'));
      btn.classList.add('segmented-btn--active');
      await writeRewardsCustomize(personOpts, { cardDensity: btn.dataset.density });
      refire();
    });
  });

  mountEl.querySelectorAll('[data-rc-show]').forEach(input => {
    input.addEventListener('change', async () => {
      const key = input.dataset.rcShow;
      const current = readRewardsCustomize(personOpts).cardShow;
      const cardShow = { ...current, [key]: input.checked };
      await writeRewardsCustomize(personOpts, { cardShow });
      refire();
    });
  });

  mountEl.querySelector('#dt_rcFamBanner')?.addEventListener('change', async (e) => {
    await writeRewardsCustomize(personOpts, { showFamilyBanner: e.target.checked });
    refire();
  });
}

function renderScoreboardCustomizeSection(personOpts) {
  const prefs = readScoreboardCustomize(personOpts);
  const periodLabels = { today: 'Today', week: 'Week', month: 'Month', year: 'Year' };
  const chev = `<svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;
  return `<div class="dt-section dt-section--page">
    <label class="form-label">Scoreboard</label>
    <p class="form-hint mt-xs">Settings that only apply to this page.</p>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Default period</span>${chev}
      </summary>
      <div class="segmented-control mt-sm" id="dt_scDefaultPeriod">
        ${Object.entries(periodLabels).map(([k, label]) => `<button type="button" class="segmented-btn${prefs.defaultPeriod === k ? ' segmented-btn--active' : ''}" data-period="${esc(k)}">${esc(label)}</button>`).join('')}
      </div>
      <p class="form-hint mt-xs">Which period the leaderboard opens with on page load.</p>
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Show on hero cards</span>${chev}
      </summary>
      ${[
        { key: 'rankChip',    label: 'Rank chip (#1, #2, ...)' },
        { key: 'leaderRing',  label: 'Gold ring on leader' },
        { key: 'badgeIcons',  label: 'Achievement badge icons' },
        { key: 'timeToGrade', label: 'Time-to-grade hint (Today tab)' },
      ].map(t => `
        <div class="dt-toggle-row"><span class="dt-toggle-row__label">${esc(t.label)}</span>
          <label class="form-toggle"><input type="checkbox" data-sc-card="${esc(t.key)}"${prefs.cardShow[t.key] ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
      `).join('')}
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Page sections</span>${chev}
      </summary>
      ${[
        { key: 'highlights',      label: 'Highlights row' },
        { key: 'categoryLeaders', label: 'Category Leaders' },
      ].map(t => `
        <div class="dt-toggle-row"><span class="dt-toggle-row__label">${esc(t.label)}</span>
          <label class="form-toggle"><input type="checkbox" data-sc-section="${esc(t.key)}"${prefs.sections[t.key] ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
      `).join('')}
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Drilldown</span>${chev}
      </summary>
      ${[
        { key: 'familyCompare',      label: 'Family-avg comparison' },
        { key: 'timeContributed',    label: 'Time contributed' },
        { key: 'achievementGallery', label: 'Achievement gallery' },
        { key: 'heatmap',            label: '90-day heatmap' },
        { key: 'kudosButton',        label: 'Send Kudos button' },
      ].map(t => `
        <div class="dt-toggle-row"><span class="dt-toggle-row__label">${esc(t.label)}</span>
          <label class="form-toggle"><input type="checkbox" data-sc-drill="${esc(t.key)}"${prefs.drilldown[t.key] ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
      `).join('')}
    </details>

    <details class="dt-collapsible dt-collapsible--nested" open>
      <summary class="dt-collapsible__summary">
        <span class="form-label form-label--sub">Family banner</span>${chev}
      </summary>
      <div class="dt-toggle-row"><span class="dt-toggle-row__label">Show family balance summary</span>
        <label class="form-toggle"><input type="checkbox" id="dt_scFamBanner"${prefs.showFamilyBanner ? ' checked' : ''}><span class="form-toggle__track"></span></label>
      </div>
    </details>
  </div>`;
}

function bindScoreboardCustomizeSection(mountEl, personOpts, onApply) {
  if (!mountEl.querySelector('.dt-section--page')) return;
  const refire = () => { if (onApply) onApply(); };

  // Default period
  mountEl.querySelectorAll('#dt_scDefaultPeriod [data-period]').forEach(btn => {
    btn.addEventListener('click', async () => {
      mountEl.querySelectorAll('#dt_scDefaultPeriod [data-period]').forEach(b => b.classList.remove('segmented-btn--active'));
      btn.classList.add('segmented-btn--active');
      await writeScoreboardCustomize(personOpts, { defaultPeriod: btn.dataset.period });
      refire();
    });
  });

  // Card-show toggles
  mountEl.querySelectorAll('[data-sc-card]').forEach(input => {
    input.addEventListener('change', async () => {
      const key = input.dataset.scCard;
      const current = readScoreboardCustomize(personOpts).cardShow;
      const cardShow = { ...current, [key]: input.checked };
      await writeScoreboardCustomize(personOpts, { cardShow });
      refire();
    });
  });

  // Sections toggles
  mountEl.querySelectorAll('[data-sc-section]').forEach(input => {
    input.addEventListener('change', async () => {
      const key = input.dataset.scSection;
      const current = readScoreboardCustomize(personOpts).sections;
      const sections = { ...current, [key]: input.checked };
      await writeScoreboardCustomize(personOpts, { sections });
      refire();
    });
  });

  // Drilldown toggles
  mountEl.querySelectorAll('[data-sc-drill]').forEach(input => {
    input.addEventListener('change', async () => {
      const key = input.dataset.scDrill;
      const current = readScoreboardCustomize(personOpts).drilldown;
      const drilldown = { ...current, [key]: input.checked };
      await writeScoreboardCustomize(personOpts, { drilldown });
      refire();
    });
  });

  // Family banner
  mountEl.querySelector('#dt_scFamBanner')?.addEventListener('change', async (e) => {
    await writeScoreboardCustomize(personOpts, { showFamilyBanner: e.target.checked });
    refire();
  });
}

/**
 * Header renderer. Two call shapes:
 *
 *  STANDARD (all pages except admin):
 *    renderHeader({ title, subtitle, showBell })
 *    — font-2xl title, optional subtitle, gear button, optional bell
 *
 *  ADMIN VARIANT:
 *    renderHeader({ variant: 'admin', title, subtitle })
 *    — same structure but no bell and no gear (avoids self-referential settings button)
 */
export function renderHeader(options = {}) {
  if (options.variant === 'admin') {
    return _renderHeaderAdmin(options);
  }
  return _renderHeaderV2(options);
}

function _renderHeaderV2({ title = '', subtitle = '', showBell = false, showSettings = true, showStatus = false, statusActive = false } = {}) {
  const statusHtml = showStatus
    ? `<span class="app-header__status${statusActive ? ' is-active' : ''}" aria-hidden="true"></span>`
    : '';
  const bellHtml = showBell
    ? `<button class="app-header__icon-btn" id="headerBell" aria-label="Notifications" type="button">
         <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="22" height="22">
           <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path>
           <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>
         </svg>
         <span class="btn-icon__dot is-hidden" id="headerBellDot" aria-hidden="true"></span>
       </button>`
    : '';
  const settingsHtml = showSettings
    ? `<button class="app-header__icon-btn" id="headerAdmin" aria-label="Admin" title="Admin" type="button">
         <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="22" height="22">
           <circle cx="12" cy="12" r="3"/>
           <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 10 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 5.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
         </svg>
       </button>`
    : '';
  return `<header class="app-header">
    <div class="app-header__inner">
      <div class="app-header__titles">
        <h1 class="app-header__title">${esc(title)}</h1>
        ${subtitle ? `<div class="app-header__subtitle">${esc(subtitle)}</div>` : ''}
      </div>
      <div class="app-header__center" id="headerCenter"></div>
      <div class="app-header__actions">
        ${statusHtml}${bellHtml}${settingsHtml}
      </div>
    </div>
  </header>`;
}

function _renderHeaderAdmin({ title = '', subtitle = '' } = {}) {
  return `<header class="app-header">
    <div class="app-header__inner">
      <div class="app-header__titles">
        <h1 class="app-header__title">${esc(title)}</h1>
        ${subtitle ? `<div class="app-header__subtitle">${esc(subtitle)}</div>` : ''}
      </div>
      <div class="app-header__actions"></div>
    </div>
  </header>`;
}

/**
 * Render a connection status indicator.
 * connected: boolean
 */
export function renderConnectionStatus(connected) {
  const cls = connected ? 'connection-dot--online' : 'connection-dot--offline';
  const label = connected ? 'Connected' : 'Offline';
  return `<span class="connection-dot ${cls}" title="${label}" role="status" aria-label="${label}"></span>`;
}

/**
 * Render an undo toast.
 * message: what happened (e.g., "3 tasks marked complete")
 * Returns an HTML string. The page is responsible for inserting it and handling the undo click.
 */
export function renderUndoToast(message) {
  return `<div class="undo-toast" role="alert">
    <span class="undo-toast__message">${message}</span>
    <button class="undo-toast__btn" type="button">Undo</button>
  </div>`;
}

/**
 * Render an empty state message.
 */
const EMPTY_VARIANTS = {
  'all-done':     { icon: '🏆', title: 'Nothing left — you crushed it!' },
  'free-day':     { icon: '🏖️', title: 'Free day!', subtitle: 'Nothing scheduled — enjoy it.' },
  'future-empty': { icon: '📅', title: 'Nothing planned yet' },
  'no-match':     { icon: '🔍', title: 'No tasks for {name}', subtitle: 'Try a different filter.' },
  'kid-done':     { icon: '🎉', title: "You're all done!", subtitle: 'Go play!' },
  'kid-free':     { icon: '☀️', title: 'No chores today!', subtitle: 'Lucky you!' }
};

export function renderEmptyState(icon, title, subtitle = '', options = {}) {
  const { variant, personName, gradeHtml } = options;
  if (variant && EMPTY_VARIANTS[variant]) {
    const v = EMPTY_VARIANTS[variant];
    icon = v.icon;
    title = v.title.replace('{name}', esc(personName || ''));
    subtitle = v.subtitle || subtitle || '';
  }
  const gradeRow = gradeHtml ? `<div class="empty-state__grade">${gradeHtml}</div>` : '';
  return `<div class="empty-state">
    <span class="empty-state__icon">${icon}</span>
    <h3 class="empty-state__title">${title}</h3>
    ${subtitle ? `<p class="empty-state__subtitle">${subtitle}</p>` : ''}
    ${gradeRow}
  </div>`;
}

/**
 * Render an error state into a DOM element.
 * Spec §5.19: title, optional message, optional retry callback.
 * root: HTMLElement to write into
 * options: { title, message, retry, retryLabel }
 */
export function renderErrorState(root, { title = 'Something went wrong', message = 'Check your connection and try again.', retry, retryLabel = 'Try again' } = {}) {
  const retryBtn = retry ? `<button class="error-state__retry" type="button" id="errorStateRetry">${esc(retryLabel)}</button>` : '';
  root.innerHTML = `<div class="error-state">
    <span class="error-state__icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span>
    <h3 class="error-state__title">${esc(title)}</h3>
    ${message ? `<p class="error-state__message">${esc(message)}</p>` : ''}
    ${retryBtn}
  </div>`;
  if (retry) root.querySelector('#errorStateRetry')?.addEventListener('click', retry);
}

/**
 * Render a bottom sheet shell.
 * content: HTML string for the sheet body
 * Returns an HTML string.
 */
export function renderBottomSheet(content) {
  return `<div class="bottom-sheet-overlay" id="bottomSheet" role="dialog" aria-modal="true">
    <div class="bottom-sheet">
      <div class="bottom-sheet__handle"></div>
      <div class="bottom-sheet__content">
        ${content}
      </div>
    </div>
  </div>`;
}

/**
 * Render the canonical sticky footer for a form sheet (Cancel + primary action).
 * See DESIGN.md §5.23 v2 "Sticky footer (the fs-footer rule — universal)".
 *
 * @param {object}  opts
 * @param {string}  opts.saveLabel              Visible text on the primary button (e.g. "Save", "Add Event").
 * @param {string}  opts.cancelId               DOM id for the Cancel button (caller wires the listener).
 * @param {string}  opts.saveId                 DOM id for the primary button.
 * @param {boolean} [opts.disabled=false]       If true, primary button rendered with the disabled attribute.
 * @param {string}  [opts.cancelLabel='Cancel'] Override the Cancel text if needed.
 * @returns {string} HTML for `<div class="fs-footer">…</div>` — drop into bottom-sheet content directly.
 */
export function renderFormFooter({ saveLabel, cancelId, saveId, disabled = false, cancelLabel = 'Cancel' }) {
  const disabledAttr = disabled ? ' disabled' : '';
  return `<div class="fs-footer">
    <button class="btn btn--ghost" id="${esc(cancelId)}" type="button">${esc(cancelLabel)}</button>
    <button class="btn btn--primary" id="${esc(saveId)}" type="button"${disabledAttr}>${esc(saveLabel)}</button>
  </div>`;
}

/**
 * Render the canonical form-sheet header (title + ✕, optional ✓ + 🗑️ icons).
 * See DESIGN.md §5.23 v2 "Vertical structure (top-to-bottom)" + §13.13 v2.
 *
 * @param {object}  opts
 * @param {string}  opts.title                  Sheet title (e.g. "New Event", "Edit Recipe").
 * @param {string}  opts.closeId                DOM id for the ✕ close button (always present).
 * @param {string}  [opts.saveId]               DOM id for header ✓ save button. Omit for footer-only save.
 * @param {string}  [opts.deleteId]             DOM id for header 🗑️ delete button. Edit mode only.
 * @param {string}  [opts.saveLabel='Save']     aria-label/title for the ✓ button.
 * @param {string}  [opts.deleteLabel='Delete'] aria-label/title for the 🗑️ button.
 * @returns {string} HTML for `<div class="sheet__header">…</div>`.
 */
export function renderFormSheetHeader({ title, closeId, saveId = null, deleteId = null, saveLabel = 'Save', deleteLabel = 'Delete' }) {
  const CLOSE_SVG  = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
  const SAVE_SVG   = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const DELETE_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>`;
  const deleteBtn = deleteId ? `<button class="ef2-icon-btn rf-delete-btn" id="${esc(deleteId)}" type="button" aria-label="${esc(deleteLabel)}" title="${esc(deleteLabel)}">${DELETE_SVG}</button>` : '';
  // No header save button — the footer's primary action is the single save (a
  // header checkmark + a footer button was a confusing double-save). saveId /
  // saveLabel are still accepted for back-compat but no longer rendered.
  const closeBtn  = `<button class="ef2-icon-btn" id="${esc(closeId)}" type="button" aria-label="Close">${CLOSE_SVG}</button>`;
  const actionsHtml = deleteBtn
    ? `<div class="rf-header-actions">${deleteBtn}${closeBtn}</div>`
    : closeBtn;
  return `<div class="sheet__header">
    <h2 class="sheet__title">${esc(title)}</h2>
    ${actionsHtml}
  </div>`;
}

/**
 * Render the canonical date-input control: visible pill button + hidden native
 * <input type="date">. See DESIGN.md §5.23 v2 "Date input convention".
 * Replaces every raw <input type="date"> in form sheets — never expose the
 * raw native input as the visible control.
 *
 * After mounting, call bindDateInput() with the same ids to wire click and
 * change handlers.
 *
 * @param {object}  opts
 * @param {string}  opts.btnId      DOM id for the visible pill button.
 * @param {string}  opts.inputId    DOM id for the hidden native <input> (also the value source for save handlers).
 * @param {string}  opts.labelId    DOM id for the <span> inside the button — bindDateInput updates this on change.
 * @param {string}  [opts.value=''] ISO date string (YYYY-MM-DD) or empty.
 * @param {string}  [opts.label=''] Initial visible label (e.g. formatDateShort(value) or "Set date").
 * @returns {string} HTML for `<div class="fs-date-wrap">…</div>`.
 */
export function renderDateInput({ btnId, inputId, labelId, value = '', label = '' }) {
  return `<div class="fs-date-wrap">
    <button type="button" class="fs-date-btn" id="${esc(btnId)}">
      <span id="${esc(labelId)}">${esc(label)}</span>
    </button>
    <input type="date" class="fs-date-hidden" id="${esc(inputId)}" value="${esc(value)}">
  </div>`;
}

/**
 * Wire up a renderDateInput() control: clicking the button calls .showPicker()
 * on the hidden input (or .focus() as fallback); changing the input updates
 * the visible label via the caller's format function.
 *
 * Call after the renderDateInput() HTML has been inserted into the DOM.
 *
 * @param {object}   opts
 * @param {string}   opts.btnId      Same btnId passed to renderDateInput().
 * @param {string}   opts.inputId    Same inputId passed to renderDateInput().
 * @param {string}   opts.labelId    Same labelId passed to renderDateInput().
 * @param {function} opts.format     (isoValue) => displayString. Called on change events. For empty string, return your own placeholder (e.g. "Set date").
 * @param {function} [opts.onChange] Optional extra callback fired after label update — receives the new ISO value.
 */
export function bindDateInput({ btnId, inputId, labelId, format, onChange }) {
  const btn = document.getElementById(btnId);
  const input = document.getElementById(inputId);
  const label = document.getElementById(labelId);
  if (!btn || !input || !label) return;
  btn.addEventListener('click', () => {
    // C3/C4: open the custom Monday-first sub-sheet instead of the native OS
    // picker (which is top-anchored + locale-week-start). The hidden input is
    // still the value source — set it + fire change so this handler's own
    // change listener runs.
    openDatePicker({
      value: input.value,
      min: input.min || '',
      max: input.max || '',
      onPick: (iso) => { input.value = iso; input.dispatchEvent(new Event('change', { bubbles: true })); },
    });
  });
  input.addEventListener('change', () => {
    label.textContent = format(input.value);
    if (typeof onChange === 'function') onChange(input.value);
  });
}

// ── Custom date picker (C3/C4) ────────────────────────────────────────────
// A Monday-first calendar sub-sheet that replaces the native OS date pickers
// (which are top-anchored and locale-week-start, violating "week = Monday").
// Self-contained: an overlay appended to <body> that calls onPick(isoDate).
const DP_DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DP_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dpPad = (n) => String(n).padStart(2, '0');
function dpTodayIso() { const d = new Date(); return `${d.getFullYear()}-${dpPad(d.getMonth() + 1)}-${dpPad(d.getDate())}`; }

function dpRenderCard({ year, month, selected, min, max, today, weekStartDay, title }) {
  const headers = Array.from({ length: 7 }, (_, i) => DP_DOW[(weekStartDay + i) % 7]);
  const first = new Date(year, month, 1);
  const lead = (first.getDay() - weekStartDay + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < lead; i++) cells += `<span class="dp-day dp-day--blank"></span>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${dpPad(month + 1)}-${dpPad(d)}`;
    const disabled = (min && iso < min) || (max && iso > max);
    const cls = ['dp-day'];
    if (iso === selected) cls.push('dp-day--selected');
    if (iso === today) cls.push('dp-day--today');
    cells += `<button type="button" class="${cls.join(' ')}" data-dp-iso="${iso}"${disabled ? ' disabled' : ''}>${d}</button>`;
  }
  return `<div class="dp-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="dp-head">
      <button type="button" class="dp-nav" data-dp-prev aria-label="Previous month">&lsaquo;</button>
      <span class="dp-month">${DP_MONTHS[month]} ${year}</span>
      <button type="button" class="dp-nav" data-dp-next aria-label="Next month">&rsaquo;</button>
    </div>
    <div class="dp-weekdays">${headers.map(h => `<span>${esc(h)}</span>`).join('')}</div>
    <div class="dp-grid">${cells}</div>
    <div class="dp-foot">
      <button type="button" class="btn btn--ghost btn--sm" data-dp-cancel>Cancel</button>
      <button type="button" class="btn btn--ghost btn--sm" data-dp-today>Today</button>
    </div>
  </div>`;
}

export function openDatePicker({ value = '', min = '', max = '', weekStartDay = 1, today = '', title = 'Select date', onPick } = {}) {
  document.getElementById('dpOverlay')?.remove();
  const todayIso = today || dpTodayIso();
  const start = (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) ? value : todayIso;
  const selected = (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) ? value : '';
  let [year, m] = start.split('-').map(Number);
  let month = m - 1;

  const overlay = document.createElement('div');
  overlay.id = 'dpOverlay';
  overlay.className = 'dp-overlay';

  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    overlay.classList.remove('active');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => overlay.remove(), 180);
  }
  const draw = () => {
    overlay.querySelector('.dp-card')?.remove();
    overlay.insertAdjacentHTML('beforeend', dpRenderCard({ year, month, selected, min, max, today: todayIso, weekStartDay, title }));
  };

  draw();
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('active'));
  document.addEventListener('keydown', onKey);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) { close(); return; }
    if (e.target.closest('[data-dp-prev]')) { if (--month < 0) { month = 11; year--; } draw(); return; }
    if (e.target.closest('[data-dp-next]')) { if (++month > 11) { month = 0; year++; } draw(); return; }
    if (e.target.closest('[data-dp-cancel]')) { close(); return; }
    if (e.target.closest('[data-dp-today]')) { onPick?.(todayIso); close(); return; }
    const day = e.target.closest('[data-dp-iso]');
    if (day && !day.disabled) { onPick?.(day.dataset.dpIso); close(); }
  });
}

/**
 * Render an emoji picker grid. Selected cell gets a card border + ✓ overlay
 * per DESIGN.md §5.23 v2 "Selection states" #1 (card border + ✓ check for
 * grid pickers). Pairs with bindEmojiPicker() for click-to-select wiring.
 *
 * Hidden input keeps id `hiddenId` so save handlers continue to read `.value`
 * exactly like a native text input.
 *
 * @param {object}  opts
 * @param {string}  opts.pickerId            DOM id for the wrapper grid.
 * @param {string}  opts.hiddenId            DOM id for the hidden value-tracking input.
 * @param {string}  [opts.value='']          Currently selected emoji.
 * @param {string[]} opts.emojis             Curated emoji list to render as cells.
 * @param {boolean} [opts.allowCustom=true]  If true, append a "+" cell that reveals a text input for custom emoji entry.
 * @param {string}  [opts.customPlaceholder='Type any emoji…'] Placeholder for the custom-entry text input.
 * @returns {string} HTML for `<div class="fs-emoji-grid">…</div>` + hidden input.
 */
export function renderEmojiPicker({ pickerId, hiddenId, value = '', emojis, allowCustom = true, customPlaceholder = 'Type any emoji…' }) {
  const isCustom = value && !emojis.includes(value);
  const cellsHtml = emojis.map(e =>
    `<button type="button" class="fs-emoji-cell${value === e ? ' is-selected' : ''}" data-emoji="${esc(e)}" role="radio" aria-checked="${value === e ? 'true' : 'false'}" aria-label="${esc(e)}">${esc(e)}</button>`
  ).join('');
  const customCell = allowCustom
    ? `<button type="button" class="fs-emoji-cell fs-emoji-cell--custom${isCustom ? ' is-selected' : ''}" data-custom="1" role="radio" aria-checked="${isCustom ? 'true' : 'false'}" aria-label="Custom emoji">${isCustom ? esc(value) : '+'}</button>`
    : '';
  const customInput = allowCustom
    ? `<input type="text" class="fs-emoji-custom-input${isCustom ? '' : ' is-hidden'}" id="${esc(pickerId)}__custom" placeholder="${esc(customPlaceholder)}" maxlength="4" value="${isCustom ? esc(value) : ''}">`
    : '';
  return `<div class="fs-emoji-grid" id="${esc(pickerId)}" role="radiogroup">${cellsHtml}${customCell}${customInput}</div>
<input type="hidden" id="${esc(hiddenId)}" value="${esc(value)}">`;
}

/**
 * Wire a renderEmojiPicker(): clicking a cell selects it. Clicking the "+"
 * custom cell reveals a text input that updates the hidden value as the user
 * types.
 *
 * @param {object}   opts
 * @param {string}   opts.pickerId    Same pickerId passed to renderEmojiPicker().
 * @param {string}   opts.hiddenId    Same hiddenId passed to renderEmojiPicker().
 * @param {function} [opts.onChange]  (newEmoji) => void after each selection change.
 */
export function bindEmojiPicker({ pickerId, hiddenId, onChange }) {
  const root = document.getElementById(pickerId);
  const hidden = document.getElementById(hiddenId);
  const customInput = document.getElementById(`${pickerId}__custom`);
  if (!root || !hidden) return;
  const setValue = (val, sourceCell) => {
    hidden.value = val;
    root.querySelectorAll('.fs-emoji-cell').forEach(c => {
      c.classList.remove('is-selected');
      c.setAttribute('aria-checked', 'false');
    });
    if (sourceCell) {
      sourceCell.classList.add('is-selected');
      sourceCell.setAttribute('aria-checked', 'true');
    }
    if (typeof onChange === 'function') onChange(val);
  };
  root.addEventListener('click', (e) => {
    const cell = e.target.closest('.fs-emoji-cell');
    if (!cell || !root.contains(cell)) return;
    if (cell.dataset.custom === '1') {
      customInput?.classList.remove('is-hidden');
      customInput?.focus();
      setValue(customInput?.value.trim() || '', cell);
      return;
    }
    customInput?.classList.add('is-hidden');
    if (customInput) customInput.value = '';
    setValue(cell.dataset.emoji, cell);
  });
  customInput?.addEventListener('input', () => {
    const v = customInput.value.trim();
    if (!v) return;
    const customCell = root.querySelector('.fs-emoji-cell--custom');
    if (customCell) customCell.textContent = v;
    setValue(v, customCell);
  });
}

/**
 * Render a chip-picker — short list of mutually-exclusive options as a row of
 * pills (purple-filled active state). For short lists (≤7 options). For longer
 * lists, use a sub-sheet pattern instead. Anchors on `.tabs.tabs--pill` (same
 * visual as the Slot picker in Meal Plan).
 *
 * Pairs with bindChipPicker() for click-to-select wiring. The hidden input
 * keeps the id `hiddenId`, so `document.getElementById(hiddenId).value` works
 * the same as a native <select> for save handlers.
 *
 * See DESIGN.md §5.23 v2 "Active states" — purple-filled (segmented) is the
 * canonical active treatment for this pattern.
 *
 * @param {object}  opts
 * @param {string}  opts.pickerId       DOM id for the wrapper <nav>.
 * @param {string}  opts.hiddenId       DOM id for the hidden value-tracking <input>. Save handlers read this.
 * @param {array}   opts.options        Array of { value, label } objects.
 * @param {string}  [opts.value='']     Currently selected value (empty = none selected).
 * @param {boolean} [opts.allowClear=true] If true, clicking the active chip deselects.
 * @returns {string} HTML for `<nav class="tabs tabs--pill">…</nav>` + hidden input.
 */
export function renderChipPicker({ pickerId, hiddenId, options, value = '', allowClear = true }) {
  const chipsHtml = options.map(opt =>
    `<button class="tab${opt.value === value ? ' is-active' : ''}" data-val="${esc(opt.value)}" type="button">${esc(opt.label)}</button>`
  ).join('');
  return `<nav class="tabs tabs--pill" id="${esc(pickerId)}" data-allow-clear="${allowClear ? '1' : '0'}">${chipsHtml}</nav>
<input type="hidden" id="${esc(hiddenId)}" value="${esc(value)}">`;
}

/**
 * Wire a renderChipPicker(): clicking a chip activates it and updates the hidden
 * input. If allowClear is true (default), clicking the active chip clears the
 * selection.
 *
 * @param {object}   opts
 * @param {string}   opts.pickerId   Same pickerId passed to renderChipPicker().
 * @param {string}   opts.hiddenId   Same hiddenId passed to renderChipPicker().
 * @param {function} [opts.onChange] (newValue) => void after each selection change.
 */
export function bindChipPicker({ pickerId, hiddenId, onChange }) {
  const root = document.getElementById(pickerId);
  const hidden = document.getElementById(hiddenId);
  if (!root || !hidden) return;
  const allowClear = root.dataset.allowClear === '1';
  root.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-val]');
    if (!chip || !root.contains(chip)) return;
    const wasActive = chip.classList.contains('is-active');
    root.querySelectorAll('.tab').forEach(t => t.classList.remove('is-active'));
    if (wasActive && allowClear) {
      hidden.value = '';
    } else {
      chip.classList.add('is-active');
      hidden.value = chip.dataset.val;
    }
    if (typeof onChange === 'function') onChange(hidden.value);
  });
}

/**
 * Render a switch-toggle (real on/off switch, not a chip). Use for "always
 * on / always off" binary controls — never use a chip-toggle for these per
 * §5.23 v2 "Active states". Anchors on the existing `.form-toggle` CSS (§5.16).
 *
 * The `<input type="checkbox">` retains the supplied id, so save handlers
 * read `document.getElementById(id).checked` exactly like a raw checkbox.
 *
 * @param {object}  opts
 * @param {string}  opts.id            DOM id for the underlying <input>.
 * @param {boolean} [opts.checked=false] Initial checked state.
 * @returns {string} HTML for `<label class="form-toggle">…</label>`.
 */
export function renderSwitchToggle({ id, checked = false }) {
  return `<label class="form-toggle"><input type="checkbox" id="${esc(id)}"${checked ? ' checked' : ''}><span class="form-toggle__track"></span></label>`;
}

/**
 * Render a helper text line under a form field. Anchors on the Category form's
 * `.form-hint` class — promote to canonical helper-text primitive per §5.23 v2.
 * Drops the inline `style=""` violation that the existing usage carries.
 *
 * @param {string} text   Helper copy (escaped).
 * @param {object} [opts]
 * @param {boolean} [opts.error=false] If true, render as `.form-hint--error`.
 * @param {string}  [opts.id]          Optional DOM id (useful for hide/show error states).
 * @returns {string} HTML for `<p class="form-hint">…</p>`.
 */
export function renderHelperText(text, { error = false, id } = {}) {
  const idAttr = id ? ` id="${esc(id)}"` : '';
  const cls = error ? 'form-hint form-hint--error' : 'form-hint';
  return `<p${idAttr} class="${cls}">${esc(text)}</p>`;
}

/**
 * Render the canonical 6-element AM/PM time picker (start + end time). Replaces
 * every native <input type="time"> in form sheets — that input renders as a
 * wheel on Android. See DESIGN.md §5.23 v2 "Time input" + §13.13 Step 4.
 *
 * Caller wires up after mount: <prefix>_startText / <prefix>_endText are text
 * inputs (HH:MM); <prefix>_startAmPm / <prefix>_endAmPm are AM/PM toggle buttons
 * with data-ampm attributes (caller toggles on click).
 *
 * Uses .ef2-time-* CSS classes (not fs-time-*). The CSS rename is deferred to
 * the Phase 3 sweep per DESIGN.md §5.23 v2 "Existing per-form prefixes stay
 * where they are — don't churn working CSS."
 *
 * @param {object}  [opts]
 * @param {string}  [opts.idPrefix='ef2']  Generates `<prefix>_startText`, `_startAmPm`, `_endText`, `_endAmPm`.
 * @param {string}  [opts.startTime='09:00'] 24h "HH:MM".
 * @param {string}  [opts.endTime='10:00']   24h "HH:MM".
 * @returns {string} HTML for `<div class="ef2-time-inputs">…</div>`.
 */
export function renderTimeInput({ idPrefix = 'ef2', startTime = '09:00', endTime = '10:00' } = {}) {
  const start = ef2ParseTime(startTime);
  const end = ef2ParseTime(endTime);
  return `<div class="ef2-time-inputs">
    <div class="ef2-time-entry">
      <input type="text" class="ef2-time-text" id="${esc(idPrefix)}_startText" inputmode="numeric" maxlength="5" placeholder="9:00" value="${ef2TimeToText(startTime)}">
      <button class="ef2-ampm-btn" id="${esc(idPrefix)}_startAmPm" data-ampm="${start.ampm}" type="button">${start.ampm}</button>
    </div>
    <span class="ef2-time-arrow" aria-hidden="true">→</span>
    <div class="ef2-time-entry">
      <input type="text" class="ef2-time-text" id="${esc(idPrefix)}_endText" inputmode="numeric" maxlength="5" placeholder="10:00" value="${ef2TimeToText(endTime)}">
      <button class="ef2-ampm-btn" id="${esc(idPrefix)}_endAmPm" data-ampm="${end.ampm}" type="button">${end.ampm}</button>
    </div>
  </div>`;
}

/**
 * Open the Repeat sub-sheet (simple "type-only" variant — None / Daily / Weekly
 * / Monthly / Yearly / Custom, no inner weekly-day chips or end conditions).
 * Mounts into the supplied element, wires the back/cancel/done buttons, and
 * delegates close behavior to the caller via closeSheet so the helper works
 * with either closeTaskSheet (calendar) or closeAdminSheet (admin).
 *
 * Dashboard's openRepeatSheet stays page-local — it produces a richer rule
 * (weekly day chips, custom interval, end-on/end-after) that this helper
 * deliberately doesn't cover. Phase 4 dedup target is the simple variant.
 *
 * @param {object}   opts
 * @param {Element}  opts.mount        The sheet mount element (taskSheetMount).
 * @param {object}   [opts.currentRule] Current rule object passed to renderRepeatSheet.
 * @param {function} [opts.onDone]      (rule|null) => void — fired ~320ms after close.
 * @param {function} [opts.onCancel]    () => void — fired ~320ms after close.
 * @param {function} opts.closeSheet    () => void — closes the host sheet.
 */
export function openRepeatSubsheet({ mount, currentRule, onDone, onCancel, closeSheet }) {
  mount.innerHTML = renderBottomSheet(renderRepeatSheet(currentRule));
  requestAnimationFrame(() => document.getElementById('bottomSheet')?.classList.add('active'));

  const getSelectedType = () => mount.querySelector('.ef2-repeat-option.is-selected')?.dataset.type || 'none';

  // Full binding for everything renderRepeatSheet draws. The original helper
  // only bound the type rows — weekly day chips did nothing on tap and any
  // end condition the user set was silently dropped on Done.
  mount.querySelectorAll('.ef2-repeat-option').forEach(opt => {
    opt.addEventListener('click', () => {
      mount.querySelectorAll('.ef2-repeat-option').forEach(o => o.classList.remove('is-selected'));
      opt.classList.add('is-selected');
      const type = opt.dataset.type;
      mount.querySelector('#rptWeeklySub')?.classList.toggle('is-open', type === 'weekly');
      mount.querySelector('#rptCustomSub')?.classList.toggle('is-open', type === 'custom');
      mount.querySelector('#rptEndSection')?.classList.toggle('is-open', type !== 'none');
    });
  });

  mount.querySelectorAll('.ef2-day-chip').forEach(chip => {
    chip.addEventListener('click', () => chip.classList.toggle('is-active'));
  });

  mount.querySelector('#rptEndType')?.addEventListener('change', (e) => {
    mount.querySelector('#rptEndDateWrap')?.classList.toggle('is-hidden', e.target.value !== 'on');
    mount.querySelector('#rptEndCountWrap')?.classList.toggle('is-hidden', e.target.value !== 'after');
  });
  mount.querySelector('#rptEndDateBtn')?.addEventListener('click', () => {
    const input = mount.querySelector('#rptEndDate');
    if (!input) return;
    openDatePicker({
      value: input.value || '', min: input.min || '', title: 'Repeat ends',
      onPick: (iso) => { input.value = iso; input.dispatchEvent(new Event('change', { bubbles: true })); },
    });
  });
  mount.querySelector('#rptEndDate')?.addEventListener('change', (e) => {
    const label = mount.querySelector('#rptEndDateLabel');
    if (label && e.target.value) label.textContent = formatDateShort(e.target.value);
  });

  mount.querySelector('#rptBack')?.addEventListener('click', () => {
    closeSheet();
    if (onCancel) setTimeout(onCancel, 320);
  });
  mount.querySelector('#rptCancel')?.addEventListener('click', () => {
    closeSheet();
    if (onCancel) setTimeout(onCancel, 320);
  });
  mount.querySelector('#rptDone')?.addEventListener('click', () => {
    const type = getSelectedType();
    let rule = null;
    if (type !== 'none') {
      rule = { type };
      if (type === 'weekly') {
        rule.days = [...mount.querySelectorAll('.ef2-day-chip.is-active')].map(c => c.dataset.day);
      }
      if (type === 'custom') {
        rule.every = parseInt(mount.querySelector('#rptEvery')?.value, 10) || 2;
        rule.unit = mount.querySelector('#rptUnit')?.value || 'weeks';
      }
      const endType = mount.querySelector('#rptEndType')?.value || 'never';
      if (endType === 'on') {
        rule.end = { type: 'on', date: mount.querySelector('#rptEndDate')?.value || '' };
      } else if (endType === 'after') {
        rule.end = { type: 'after', count: parseInt(mount.querySelector('#rptEndCount')?.value, 10) || 5 };
      }
    }
    closeSheet();
    if (onDone) setTimeout(() => onDone(rule), 320);
  });
}

/**
 * Open the Event-Form photo-source sub-sheet (Camera / Gallery / Files +
 * optional AI context note). Replaces the duplicate openPhotoSourceSheet
 * (dashboard) + openCalPhotoSourceSheet (calendar) implementations per form
 * review P15.
 *
 * The caller wires the actual file-input clicks via onSelect — typically
 * they click hidden `<input type="file">` elements that already exist inside
 * the Event Form (ef2_photoCamera / ef2_photoGallery / ef2_photoFiles).
 *
 * @param {object}   opts
 * @param {function} opts.onSelect            (source, contextValue) => void.
 *                                            source ∈ 'camera' | 'gallery' | 'files'.
 *                                            Called immediately before close.
 * @param {string}   [opts.defaultContext=''] Pre-fill value for the optional
 *                                            AI-context input (typically the
 *                                            current event title).
 * @returns {{ overlay: HTMLElement, close: function }}
 */
export function openEventPhotoSourceSheet({ onSelect, defaultContext = '' }) {
  const CAM_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
  const GAL_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
  const FILE_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;

  const overlay = document.createElement('div');
  overlay.className = 'ef2-subsheet-overlay';
  overlay.innerHTML = `<div class="ef2-subsheet">
    <div class="sheet__header">
      <h2 class="sheet__title">Import from</h2>
    </div>
    <div class="sheet__content">
      <div class="field">
        <label class="field__label" for="ef2_photoCtx">Optional note for AI</label>
        <input class="field__input" id="ef2_photoCtx" type="text" placeholder="e.g. May 2026, Sophie's school" value="${esc(defaultContext)}" autocomplete="off">
      </div>
      <button class="ef2-source-btn" data-source="camera" type="button"><span class="ef2-source-icon">${CAM_SVG}</span><span>Camera</span></button>
      <button class="ef2-source-btn" data-source="gallery" type="button"><span class="ef2-source-icon">${GAL_SVG}</span><span>Gallery</span></button>
      <button class="ef2-source-btn" data-source="files" type="button"><span class="ef2-source-icon">${FILE_SVG}</span><span>Files</span></button>
    </div>
    <div class="sheet__footer">
      <button class="btn btn--ghost" id="ef2_photoSourceCancel">Cancel</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('active'));

  const close = () => {
    overlay.classList.remove('active');
    setTimeout(() => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 320);
  };

  overlay.querySelector('#ef2_photoSourceCancel')?.addEventListener('click', close);
  overlay.querySelectorAll('.ef2-source-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const ctx = overlay.querySelector('#ef2_photoCtx')?.value.trim() || '';
      onSelect(btn.dataset.source, ctx);
      close();
    });
  });

  return { overlay, close };
}

/**
 * Quick-add chooser for the event composer (C12/X7). Collapses the three
 * cryptic title-row icons (AI title-parse / photo / calendar URL) into one
 * labeled sheet so each action is self-describing. Caller wires the three
 * callbacks to its existing handlers. Shared by calendar + dashboard composers.
 *
 * @param {object}   opts
 * @param {boolean}  [opts.canParse=false] Whether the title has text to parse.
 *                                         When false the parse row is disabled
 *                                         with a "type a title first" hint.
 * @param {function} opts.onParse  Run the AI title parse.
 * @param {function} opts.onPhoto  Open the photo source chooser.
 * @param {function} opts.onIcal   Open the calendar-URL importer.
 */
export function openEventQuickAddSheet({ canParse = false, onParse, onPhoto, onIcal } = {}) {
  const WAND_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8L19 13"/><path d="M15 9h.01"/><path d="M17.8 6.2L19 5"/><path d="m3 21 9-9"/><path d="M12.2 6.2L11 5"/></svg>`;
  const CAM_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
  const ICAL_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;

  const overlay = document.createElement('div');
  overlay.className = 'ef2-subsheet-overlay';
  overlay.innerHTML = `<div class="ef2-subsheet">
    <div class="sheet__header">
      <h2 class="sheet__title">Add faster</h2>
    </div>
    <div class="sheet__content">
      <button class="ef2-source-btn" data-action="parse" type="button"${canParse ? '' : ' disabled'}>
        <span class="ef2-source-icon">${WAND_SVG}</span>
        <span class="ef2-source-text"><span class="ef2-source-title">Auto-fill from title</span><span class="ef2-source-sub">${canParse ? 'AI reads what you typed' : 'Type a title first'}</span></span>
      </button>
      <button class="ef2-source-btn" data-action="photo" type="button">
        <span class="ef2-source-icon">${CAM_SVG}</span>
        <span class="ef2-source-text"><span class="ef2-source-title">Scan a photo</span><span class="ef2-source-sub">Camera, gallery, or file</span></span>
      </button>
      <button class="ef2-source-btn" data-action="ical" type="button">
        <span class="ef2-source-icon">${ICAL_SVG}</span>
        <span class="ef2-source-text"><span class="ef2-source-title">Import calendar link</span><span class="ef2-source-sub">Paste a .ics URL</span></span>
      </button>
    </div>
    <div class="sheet__footer">
      <button class="btn btn--ghost" id="ef2_quickAddCancel">Cancel</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('active'));

  const close = () => {
    overlay.classList.remove('active');
    setTimeout(() => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 320);
  };

  overlay.querySelector('#ef2_quickAddCancel')?.addEventListener('click', close);
  overlay.querySelectorAll('.ef2-source-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const action = btn.dataset.action;
      close();
      if (action === 'parse') onParse?.();
      else if (action === 'photo') onPhoto?.();
      else if (action === 'ical') onIcal?.();
    });
  });

  return { overlay, close };
}

/**
 * Open the iCal URL sub-sheet over the existing bottom sheet. Caller provides
 * onImport callback that fetches + parses the URL and runs the confirmation
 * flow. Replaces the duplicate openEfIcalSheet (dashboard) + openCalEfIcalSheet
 * (calendar) implementations per form review P15.
 *
 * @param {object}   opts
 * @param {function} opts.onImport       async (url, statusEl, btnEl, closeFn) => void.
 *                                       Called when the user taps Import. The
 *                                       caller decides when to close (typically
 *                                       on success after capturing form state).
 *                                       On thrown error, the helper resets the
 *                                       button and shows a generic status.
 * @param {boolean}  [opts.focusOnOpen=false] Focus the URL input after the
 *                                       overlay animates in (use for keyboard
 *                                       contexts; phone PWAs typically prefer
 *                                       false to avoid keyboard popping).
 * @returns {{ overlay: HTMLElement, close: function }}
 */
export function openIcalUrlSubsheet({ onImport, focusOnOpen = false }) {
  const overlay = document.createElement('div');
  overlay.className = 'ef2-subsheet-overlay';
  overlay.innerHTML = `<div class="ef2-subsheet">
    <div class="sheet__header">
      <h2 class="sheet__title">Calendar URL</h2>
    </div>
    <div class="sheet__content">
      <p class="sheet__hint">Paste a .ics calendar feed URL (e.g. from TeamSnap or your school).</p>
      <div class="field">
        <label class="field__label" for="ef2IcalUrl">Calendar URL (.ics)</label>
        <input class="field__input" id="ef2IcalUrl" type="url" placeholder="https://…/calendar.ics" autocomplete="off">
      </div>
      <div id="ef2IcalStatus" class="sheet__hint"></div>
    </div>
    <div class="sheet__footer">
      <button class="btn btn--ghost" id="ef2IcalCancel">Cancel</button>
      <button class="btn btn--primary" id="ef2IcalImport">Import</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    overlay.classList.add('active');
    if (focusOnOpen) overlay.querySelector('#ef2IcalUrl')?.focus();
  });

  const close = () => {
    overlay.classList.remove('active');
    setTimeout(() => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 320);
  };

  overlay.querySelector('#ef2IcalCancel')?.addEventListener('click', close);
  overlay.querySelector('#ef2IcalImport')?.addEventListener('click', async () => {
    const url = overlay.querySelector('#ef2IcalUrl')?.value.trim();
    if (!url) return;
    const status = overlay.querySelector('#ef2IcalStatus');
    const btn = overlay.querySelector('#ef2IcalImport');
    btn.disabled = true; btn.textContent = 'Fetching…';
    if (status) status.textContent = 'Fetching calendar…';
    try {
      await onImport(url, status, btn, close);
    } catch (err) {
      if (status) status.textContent = "Couldn't fetch that calendar. Check the URL.";
      btn.disabled = false; btn.textContent = 'Import';
    }
  });

  return { overlay, close };
}

/**
 * Render person filter pills.
 * people: array of { id, name, color }
 * activePerson: id of selected person or null for "All"
 * Returns an HTML string.
 * @caller Must call `applyDataColors(container)` after inserting this HTML (propagates --person-color and dot bg).
 */
export function renderPersonFilter(people, activePerson, trailingHtml = '') {
  const allActive = !activePerson ? ' person-pill--active' : '';
  let html = `<div class="person-filter" role="group" aria-label="Filter by person">`;
  html += `<button class="person-pill${allActive}" data-person-id="" aria-pressed="${!activePerson}">All</button>`;

  for (const p of people) {
    const active = activePerson === p.id ? ' person-pill--active' : '';
    html += `<button class="person-pill${active}" data-person-id="${p.id}" data-person-color="${esc(p.color)}" aria-pressed="${activePerson === p.id}">${renderPersonAvatar(p, { size: 'sm' })}${esc(p.name)}</button>`;
  }

  html += trailingHtml;
  html += `</div>`;
  return html;
}

/**
 * Render a progress bar with label.
 * done: number completed, total: number total
 * @caller Must call `applyDataColors(container)` after inserting this HTML (propagates fill width).
 */
export function renderProgressBar(done, total) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const label = total === 0 ? 'No tasks today' : `${done} of ${total} done`;
  return `<div class="progress-section">
    <div class="progress-label">
      <span>${label}</span>
      <span class="progress-pct">${pct}%</span>
    </div>
    <div class="progress-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${label}">
      <div class="progress-bar__fill" data-progress="${pct}"></div>
    </div>
  </div>`;
}

function renderTimeOfDayPill(slot) {
  const s = slot ? String(slot).toLowerCase() : 'anytime';
  const amIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><circle cx="12" cy="12" r="3.5"/><line x1="12" y1="3" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="21"/><line x1="3" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="21" y2="12"/><line x1="5.6" y1="5.6" x2="7" y2="7"/><line x1="17" y1="17" x2="18.4" y2="18.4"/><line x1="5.6" y1="18.4" x2="7" y2="17"/><line x1="17" y1="7" x2="18.4" y2="5.6"/></svg>`;
  const pmIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  if (s === 'am') return `<span class="time-pill time-pill--am" aria-label="Morning">${amIcon}</span>`;
  if (s === 'pm') return `<span class="time-pill time-pill--pm" aria-label="Evening">${pmIcon}</span>`;
  // Anytime: sun upper-left, diagonal divider, moon lower-right
  // Sun center at (7,7): x+y=14, distance from divider (x+y=24) = 10/√2 ≈ 7.07 units.
  // Moon center ≈ (16,18): x+y=34, distance = 10/√2 ≈ 7.07 units. Both equidistant from /.
  const anytimeIcon = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><g class="anytime-sun" stroke="currentColor" stroke-width="1.5"><circle cx="7" cy="7" r="2"/><line x1="7" y1="3.5" x2="7" y2="5"/><line x1="7" y1="9" x2="7" y2="10.5"/><line x1="3.5" y1="7" x2="5" y2="7"/><line x1="9" y1="7" x2="10.5" y2="7"/><line x1="5.1" y1="5.1" x2="6.1" y2="6.1"/><line x1="7.9" y1="7.9" x2="8.9" y2="8.9"/><line x1="5.1" y1="8.9" x2="6.1" y2="7.9"/><line x1="7.9" y1="6.1" x2="8.9" y2="5.1"/></g><line class="anytime-divider" x1="20" y1="4" x2="4" y2="20" stroke="currentColor" stroke-width="1"/><g class="anytime-moon" stroke="currentColor" stroke-width="1.5"><path d="M20 17.5A4 4 0 1 1 15.5 14 3.2 3.2 0 0 0 20 17.5z"/></g></svg>`;
  return `<span class="time-pill time-pill--anytime" aria-label="Anytime">${anytimeIcon}</span>`;
}

/**
 * Render a single task card.
 * options: { entryKey, entry, task, person, category, completed, overdue, dateLabel, points }
 * points: optional { possible, override } — override is the pointsOverride percentage (null = no override)
 * @caller Must call `applyDataColors(container)` after inserting this HTML (propagates --owner-color / --event-color).
 */
export function renderTaskCard(options) {
  const { entryKey, entry, task, person, category, completed, overdue, dateLabel, points, isEvent, isPastDaily = false, avatarStyle = 'tab' } = options;
  const doneClass = completed ? ' card--done task-card--done' : '';
  const overdueClass = overdue ? ' task-card--overdue' : '';
  const eventClass = isEvent ? ' card--event task-card--event' : '';
  const showIcon = category?.showIcon !== false;
  const catIcon = showIcon ? renderCategoryIcon(category, { size: 15 }) : '';
  const ownerColor = person?.color || 'var(--text-faint)';
  const ownerInitial = person?.initials || derivePersonInitials(person?.name || '') || (person?.name || '?')[0].toUpperCase();
  const ownerPhoto = person?.avatarUrl
    ? `<img class="task-card__avatar-img" src="${esc(person.avatarUrl)}" alt="">`
    : null;
  const estLabel = task.estMin ? `${task.estMin}m` : '';
  const eventColor = isEvent && category?.eventColor ? category.eventColor : null;
  const catName = category?.name || '';

  // Rotation label — shown in meta column, not as a tag in the body.
  const rotationLabel = task?.rotation === 'weekly' ? 'Weekly'
    : task?.rotation === 'monthly' ? 'Monthly'
    : task?.rotation === 'once' ? 'One-Time'
    : null;

  // Action tags (delegated, moved, late, skipped, bounty).
  let actionTags = '';
  if (entryKey && entryKey.includes('_delegate')) {
    const fromName = entry.delegatedFromName || '?';
    actionTags += `<span class="task-card__tag task-card__tag--delegated">↪ ${esc(fromName)}</span>`;
  }
  if (entryKey && entryKey.includes('_moved')) {
    const fromDate = entry.movedFromDate || '';
    const movedLabel = fromDate ? formatMovedDate(fromDate) : 'moved';
    actionTags += `<span class="task-card__tag task-card__tag--moved">${esc(movedLabel)}</span>`;
  }
  if (isPastDaily && !completed) {
    actionTags += `<span class="task-card__tag task-card__tag--late">Late</span>`;
  }
  if (entry?.skipped) {
    actionTags += `<span class="task-card__tag task-card__tag--skipped"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg> Skipped</span>`;
  }
  if (task?.bounty) {
    const bountyLabel = task.bounty.type === 'points'
      ? `+${task.bounty.amount} pt`
      : '+ Reward';
    actionTags += `<span class="task-card__tag task-card__bounty">${esc(bountyLabel)}</span>`;
  }

  const eventTimeLabel = isEvent && task.eventTime ? formatEventTime(task.eventTime) : '';
  const timePill = renderTimeOfDayPill(entry.timeOfDay || task.timeOfDay || 'anytime');

  // Leading pill: events use event-time-pill; non-events use avatar variant.
  const eventColorAttr = eventColor ? ` data-event-color="${esc(eventColor)}"` : '';
  const personColorAttr = !isEvent ? ` data-person-color="${esc(ownerColor)}"` : '';
  let leading;
  if (isEvent) {
    leading = `<div class="task-card__event-time-pill"><span>${esc(eventTimeLabel)}</span></div>`;
  } else {
    const initialEl = `<span class="task-card__avatar-initial">${esc(ownerInitial)}</span>`;
    switch (avatarStyle) {
      case 'circle':
        leading = `<div class="task-card__avatar-circle">${ownerPhoto || initialEl}</div>`; break;
      case 'edge':
        leading = `<div class="task-card__avatar-edge"></div>`; break;
      case 'edge-initial':
        leading = `<div class="task-card__avatar-edge task-card__avatar-edge--initial">${ownerPhoto || initialEl}</div>`; break;
      case 'hidden':
        leading = ''; break;
      default:
        leading = `<div class="task-card__avatar-pill">${ownerPhoto || initialEl}</div>`;
    }
  }
  const slotEl = !isEvent ? `<span class="task-card__slot">${timePill}</span>` : '';

  // Event cards carry their identity via the --event variant styling (left
  // stripe); no emoji prefix in chrome (§12).
  const eventPrefix = '';
  const taskName = catIcon ? `${esc(task.name)} ${catIcon}` : `${eventPrefix}${esc(task.name)}`;

  // Tags row: category, date, action tags (rotation moved to meta column).
  const catTag = catName ? `<span class="task-card__cat">${esc(catName)}</span>` : '';
  const dateTag = dateLabel ? `<span class="task-card__date">${esc(dateLabel)}</span>` : '';
  const tagsRow = (catTag || dateTag || actionTags)
    ? `<div class="task-card__tags">${catTag}${dateTag}${actionTags}</div>`
    : '';

  // Right meta column: duration (top) + points (bottom).
  const durItem = estLabel
    ? `<span class="task-card__meta-item task-card__meta-item--duration">${esc(estLabel)}</span>`
    : '';
  let ptsItem = '';
  if (points && !isEvent && !task.exempt) {
    const val = points.possible || 0;
    let arrow = '', cls = '';
    if (points.override != null && points.override !== 100) {
      arrow = points.override > 100 ? '▲' : '▼';
      cls = points.override > 100 ? ' task-card__pts--up' : ' task-card__pts--down';
    }
    ptsItem = `<span class="task-card__meta-item task-card__meta-item--points${cls}">${val}pt${arrow}</span>`;
  }
  const rotItem = (rotationLabel && !isEvent)
    ? `<span class="task-card__meta-item task-card__meta-item--rotation">${esc(rotationLabel)}</span>`
    : '';
  const metaCol = (durItem || ptsItem || rotItem)
    ? `<div class="task-card__meta">${durItem}${ptsItem}${rotItem}</div>`
    : '';

  // Trailing completion circle (X5) — the deliberate complete target. Tapping
  // the rest of the card opens the detail sheet. Events don't complete, so no
  // circle. The ✓ is drawn by CSS (.task-card__check--done::after).
  const checkEl = isEvent ? '' : `<span class="task-card__check${completed ? ' task-card__check--done' : ''}" aria-hidden="true"></span>`;

  return `<article class="card task-card${doneClass}${overdueClass}${eventClass}" data-entry-key="${esc(entryKey)}" data-date-key="${esc(entry.dateKey || '')}" role="button" tabindex="0" aria-pressed="${completed}"${personColorAttr}${eventColorAttr}>
      ${leading}
      <div class="task-card__inner">
        ${slotEl}
        <div class="task-card__body">
          <div class="task-card__name">${taskName}</div>
          ${tagsRow}
        </div>
        ${metaCol}
      </div>
      ${checkEl}
    </article>`;
}

/**
 * Render a time-of-day section header.
 * label: 'Morning', 'Afternoon', 'Anytime'
 */
export function renderTimeHeader(label) {
  return `<div class="time-header">${label}</div>`;
}

/**
 * Render a person section header (used in sections grouping mode).
 * name: person display name, color: hex color string
 */
export function renderPersonHeader(name, color, opts = {}) {
  // D1 P2/P3: the per-person header is sticky and carries a progress ring +
  // done/total, and acts as the collapse toggle (chevron). Falls back to the
  // plain dot when no progress is passed (keeps old call shape working).
  const { personId = '', done = null, total = null, collapsed = false } = opts;
  const colorAttr = color ? ` data-person-color="${esc(color)}"` : '';
  const hasProg = total != null && total > 0;
  const pct = hasProg ? Math.round((done / total) * 100) : 0;
  const lead = hasProg
    ? `<span class="person-section-header__ring">
        <svg viewBox="0 0 36 36" width="22" height="22" aria-hidden="true">
          <circle class="psh-ring__bg" cx="18" cy="18" r="15.5" pathLength="100"></circle>
          <circle class="psh-ring__arc" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="${pct} 100"></circle>
        </svg>
      </span>`
    : `<span class="person-section-header__dot"></span>`;
  const count = hasProg ? `<span class="person-section-header__count">${done}/${total}</span>` : '';
  const chev = `<svg class="person-section-header__chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
  return `<button class="person-section-header" type="button" data-action="toggle-person" data-person-block-id="${esc(personId)}" aria-expanded="${collapsed ? 'false' : 'true'}"${colorAttr}>${lead}<span class="person-section-header__name">${esc(name)}</span>${count}${chev}</button>`;
}

/**
 * Render the overdue summary card.
 * count: number of overdue entries
 */
export function renderOverdueBanner(count) {
  if (count === 0) return '';
  const s = count === 1 ? 'task' : 'tasks';
  return `<button class="overdue-banner" id="overdueToggle" type="button" aria-expanded="false" aria-controls="overdueList">
    <span class="overdue-banner__icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span>
    <span class="overdue-banner__text">${count} overdue ${s}</span>
    <span class="overdue-banner__arrow" id="overdueArrow" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></span>
  </button>`;
}

/**
 * Single-slot banner. Variants: overdue | multiplier | vacation | freeze | info.
 * Called by dashboard.js resolveBanner(); caller is responsible for mounting the
 * returned HTML into #bannerMount and wiring any action button via click delegation.
 * `bodyClickable: true` wraps the body in a button; the page binds clicks
 * via `[data-banner-body]` selector. Used by --overdue per spec §3.2.
 */
export function renderBanner(variant, { title, message, action, bodyClickable = false } = {}) {
  const iconMap = {
    overdue:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>`,
    multiplier: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    vacation:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2L16 11l3.5-3.5C21 6 21 4 19 4c-1 0-2 1-3.5 2.5L9 3 7.2 4.8 13 9 9 13l-2-.5L5 11l-1 1 4 3 3 4 1-1-1.5-2 4-4 4.8 5.8z"/></svg>`,
    freeze:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    info:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    approvals:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  };
  const icon = iconMap[variant] ?? iconMap.info;
  const actionHtml = action
    ? `<button class="banner__action" data-banner-action="1" type="button">${esc(action.label)}</button>`
    : '';
  const msgHtml = message ? `<div class="banner__message">${esc(message)}</div>` : '';
  const bodyTag = bodyClickable ? 'button' : 'div';
  const bodyAttrs = bodyClickable
    ? ' class="banner__body banner__body--clickable" data-banner-body="1" type="button"'
    : ' class="banner__body"';
  return `<div class="banner banner--${esc(variant)}" role="status">
    <div class="banner__icon" aria-hidden="true">${icon}</div>
    <${bodyTag}${bodyAttrs}>
      <div class="banner__title">${esc(title)}</div>
      ${msgHtml}
    </${bodyTag}>
    ${actionHtml}
  </div>`;
}

/**
 * Floating Action Button. Default icon is a plus (24x24 SVG, strokeWidth via CSS).
 * Caller provides id + aria-label; click is bound by the page (dashboard.js) via
 * addEventListener on the returned element after it is mounted.
 */
export function renderFab({ id = 'fabAdd', label = 'Add', icon } = {}) {
  const plus = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  return `<button class="fab" id="${esc(id)}" aria-label="${esc(label)}" type="button">${icon ?? plus}</button>`;
}

/**
 * Section head used by dashboard Events + Today sections. Exposed so Calendar,
 * Scoreboard, Tracker can reuse in their own phases.
 */
export function renderSectionHead(title, meta, options = {}) {
  const { divider = false, trailingHtml = '', metaHtml: rawMetaHtml = '' } = options;
  // metaHtml (raw) takes precedence over meta (escaped text). Caller is responsible
  // for escaping any user-authored content inside metaHtml.
  let metaHtml = '';
  if (rawMetaHtml) {
    metaHtml = `<div class="section__meta">${rawMetaHtml}</div>`;
  } else if (meta) {
    metaHtml = `<div class="section__meta">${esc(meta)}</div>`;
  }
  const trailing = trailingHtml ? `<div class="section__head-trailing">${trailingHtml}</div>` : '';
  const dividerCls = divider ? ' section__head--divider' : '';
  return `<div class="section__head${dividerCls}">
    <div class="section__title">${esc(title)}</div>
    ${metaHtml}
    ${trailing}
  </div>`;
}

/**
 * Scoreboard leaderboard card (.card.card--score).
 * @param {Object} b  - Board entry: { person: {id, name, color}, streak: {current}, trend: 'up'|'down'|null }
 * @param {Object} active - Grade data: { earned, possible, percentage }
 * @param {Object} gd - Grade display: { grade, tier }
 * @param {number} liveBalance - Computed reward balance for this person
 * @param {string} badgeIcons - Concatenated emoji icons for earned achievements (up to 5)
 */
export function renderScoreCard(b, active, gd, liveBalance, badgeIcons, rank, hint, cardShow, isToday = false) {
  const showRankChip    = !cardShow || cardShow.rankChip !== false;
  const showLeaderRing  = !cardShow || cardShow.leaderRing !== false;
  const showBadgeIcons  = !cardShow || cardShow.badgeIcons !== false;
  const showTimeToGrade = !cardShow || cardShow.timeToGrade !== false;
  const streakPart = b.streak.current > 0 ? `${b.streak.current}d streak` : null;
  // SB3: the spendable balance is a different story from this period's standing
  // (rank + grade). Give it its own clearly-labeled chip instead of an unlabeled
  // number in the meta that reads like a score and conflicts with the rank.
  const COIN_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>`;
  const balanceChip = `<span class="card--score__balance">${COIN_SVG}${liveBalance.toLocaleString()} to spend</span>`;

  const badgeRow = (badgeIcons && showBadgeIcons)
    ? `<div class="card--score__badges">${badgeIcons}</div>`
    : '';

  const hintRow = (hint && showTimeToGrade)
    ? `<div class="card--score__hint">${esc(hint)}</div>`
    : '';

  const isEmpty = active.possible === 0;
  // Today is a live score — show a neutral % (no punitive letter grade / red F).
  // Retrospective periods keep the letter grade + tier color.
  const scoreChip = isToday
    ? `<span class="grade-badge grade-badge--neutral">${esc(active.percentage)}%</span>`
    : `<span class="grade-badge grade-badge--${esc(gd.tier)}">${esc(gd.grade)}</span>
         <span class="card--score__pct">${esc(active.percentage)}%</span>`;
  const trailing = isEmpty
    ? `<span class="card--score__empty">No tasks today</span>`
    : `<button class="card--score__badge-btn" type="button" data-action="cycle-period" aria-label="Cycle period">${scoreChip}</button>`;

  const rankChip = (rank && showRankChip)
    ? `<span class="card--score__rank">#${esc(rank)}</span>`
    : '';

  const goldRing = (rank === 1 && showLeaderRing) ? ' card--score--leader' : '';

  return `<div class="card card--score${goldRing}" role="button" tabindex="0" data-person-id="${esc(b.person.id)}" data-action="drilldown" style="--owner-color: ${esc(b.person.color)}">
    <div class="card__leading">
      ${renderPersonAvatar(b.person, { size: 'md' })}
      ${rankChip}
    </div>
    <div class="card__body">
      <div class="card__title">${esc(b.person.name)}</div>
      ${streakPart ? `<div class="card__meta">${esc(streakPart)}</div>` : ''}
      ${balanceChip}
      ${badgeRow}
      ${hintRow}
    </div>
    <div class="card__trailing">
      ${trailing}
    </div>
  </div>`;
}

/**
 * Reward card (.card--reward).
 * Shows reward icon, name, point cost, eligibility criteria, progress bar, and optional "Get it" button.
 * @param {Object} reward - Reward object: { id, name, icon, pointCost, streakRequirement?, maxRedemptions?, expiresAt? }
 * @param {number} balance - Current point balance of the viewer
 * @param {Object} opts - Options: { showGet, streak, redemptionCount }
 *   showGet: whether to show the "Get it" button
 *   streak: current streak (for eligibility check)
 *   redemptionCount: number of times already redeemed (for stock check)
 */
export function renderRewardCard(reward, balance, opts = {}) {
  const {
    showGet = false,
    streak = 0,
    redemptionCount = 0,
    show = {},
    density = 'roomy',
    showWishlist = false,
    wishlisted = false,
  } = opts;
  const showApprovalLabel = show.approvalLabel !== false;
  const showDescription   = show.description !== false;
  const showStockBadge    = show.stockBadge !== false;
  const showStreakBadge   = show.streakBadge !== false;
  const showProgressBar   = show.progressBar !== false;
  const canAfford = balance >= reward.pointCost;
  const meetsStreak = streak >= (reward.streakRequirement || 0);
  const stockOk = !reward.maxRedemptions || redemptionCount < reward.maxRedemptions;
  const notExpired = !reward.expiresAt || Date.now() <= reward.expiresAt;
  const canGet = canAfford && meetsStreak && stockOk && notExpired;
  const progress = Math.min(100, Math.round((balance / Math.max(reward.pointCost, 1)) * 100));

  let badges = '';
  // Instant vs approval-needed tag (Pass 3) — appears first in the badges row.
  // Gated on showGet so the admin/bank reuses of renderRewardCard don't see it.
  const isFunctional = reward.rewardType === 'task-skip' || reward.rewardType === 'penalty-removal';
  const isInstant = isFunctional || reward.approvalRequired === false;
  if (showGet && showApprovalLabel) {
    badges += isInstant
      ? `<span class="chip chip--instant">Instant</span>`
      : `<span class="chip chip--approval">Approval needed</span>`;
  }
  if (reward.streakRequirement && showStreakBadge) {
    if (meetsStreak) {
      badges += `<span class="chip chip--muted">${reward.streakRequirement}-day streak ✓</span>`;
    } else {
      badges += `<span class="chip chip--lock">Unlocks at ${reward.streakRequirement}-day streak (you're at ${streak})</span>`;
    }
  }
  if (reward.maxRedemptions && stockOk && showStockBadge) {
    badges += `<span class="chip chip--muted">${reward.maxRedemptions - redemptionCount} left</span>`;
  }
  if (!stockOk && showStockBadge) {
    badges += `<span class="chip chip--muted">Out of stock</span>`;
  }
  if (reward.expiresAt && notExpired) {
    const daysLeft = Math.ceil((reward.expiresAt - Date.now()) / 86400000);
    if (daysLeft <= 7) badges += `<span class="chip chip--warning">Expires in ${daysLeft}d</span>`;
  }

  const costChipClass = canAfford ? 'chip--success' : 'chip--muted';
  const dimClass = canGet || !showGet ? '' : ' card--dim';
  const densityClass = density === 'compact' ? ' card--reward--compact' : '';
  const iconBg = reward.iconColor ? ` data-bg-color="${esc(reward.iconColor)}"` : '';
  // Reward icons are emoji everywhere (shop, kid store, admin) for consistency —
  // the prior system-reward SVGs (RW3) read as out of place amid the colorful
  // user-chosen emoji and didn't match admin's emoji rendering.
  return `<div class="card card--reward${dimClass}${densityClass}" data-reward-id="${esc(reward.id)}">
    <div class="card__leading">
      <span class="icon-tile"${iconBg}>${esc(reward.icon || '🎁')}</span>
    </div>
    <div class="card__body">
      <div class="card__title">${esc(reward.name)}</div>
      ${reward.description && showDescription ? `<div class="card--reward__desc">${esc(reward.description)}</div>` : ''}
      ${badges ? `<div class="card__badges">${badges}</div>` : ''}
      ${showProgressBar && !canAfford ? `<div class="reward-progress"><div class="reward-progress__bar" data-progress="${progress}"></div></div>` : ''}
      ${!canAfford && showGet ? `<div class="card__hint">Need ${(reward.pointCost - balance).toLocaleString()} more pts</div>` : ''}
    </div>
    ${(showGet || showWishlist) ? `<div class="card__trailing card__trailing--reward">
      ${showWishlist ? `<button class="wishlist-btn${wishlisted ? ' wishlist-btn--active' : ''}" data-wishlist-reward-id="${esc(reward.id)}" type="button" aria-pressed="${wishlisted}" aria-label="${wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}"><svg viewBox="0 0 24 24" width="20" height="20" fill="${wishlisted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg></button>` : ''}
      ${showGet ? `<span class="chip ${costChipClass}">${(reward.pointCost || 0).toLocaleString()} pts</span>
      ${canGet ? `<button class="chip reward-get-btn" data-reward-id="${esc(reward.id)}" type="button">Get it</button>` : ''}` : ''}
    </div>` : ''}
  </div>`;
}

/**
 * Render a bank token (saved reward) card.
 * @param {string} tokenId      - Token ID from bank
 * @param {Object} token        - Token record { rewardType, rewardName?, rewardIcon?, acquiredAt, used?, ... }
 * @param {Object} opts         - { showUse, isAdult, approvalRequired }
 */
export function renderBankToken(tokenId, token, opts = {}) {
  const { showUse = true, isAdult = false, approvalRequired = true, description = '' } = opts;
  const isFunctional = token.rewardType === 'task-skip' || token.rewardType === 'penalty-removal';
  const canUseInstant = isAdult || isFunctional || !approvalRequired;
  // Raw label — escaped once at each interpolation site below (it was
  // pre-escaped here AND re-escaped in the attribute, double-encoding & and ").
  const typeLabel = token.rewardType === 'task-skip' ? 'Task Skip'
    : token.rewardType === 'penalty-removal' ? 'Penalty Removal'
    : (token.rewardName || 'Reward');
  const acquired = new Date(token.acquiredAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return `<div class="card card--reward" data-token-id="${esc(tokenId)}" data-reward-type="${esc(token.rewardType || 'custom')}">
    <div class="card__leading">
      <span class="icon-tile">${esc(token.rewardIcon || '🎁')}</span>
    </div>
    <div class="card__body">
      <div class="card__title">${esc(typeLabel)}</div>
      <div class="card__meta">Saved ${acquired}</div>
      ${description ? `<div class="card--reward__desc">${esc(description)}</div>` : ''}
    </div>
    ${showUse ? `<div class="card__trailing">
      <button class="btn btn--sm btn--primary bank-use-btn"
        data-token-id="${esc(tokenId)}"
        data-reward-type="${esc(token.rewardType || 'custom')}"
        data-token-name="${esc(typeLabel)}"
        data-reward-id="${esc(token.rewardId || '')}"
        data-reward-icon="${esc(token.rewardIcon || '🎁')}"
        data-can-instant="${canUseInstant}"
        type="button">Use</button>
    </div>` : ''}
  </div>`;
}

/**
 * Return an SVG icon string for a history/message type.
 * Replaces the previous emoji-keyed map (CLAUDE.md rule — no emoji in chrome).
 */
export function historyTypeIcon(type) {
  const icons = {
    'redemption-request':  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>',
    'redemption-approved': '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    'redemption-denied':   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    'reward-used':         '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/></svg>',
    'bonus':               '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    'deduction':           '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/></svg>',
    'fyi':                 '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    'earned':              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/></svg>',
  };
  // Aliases — use-* variants share visuals with redemption-* counterparts
  icons['use-request']  = icons['redemption-request'];
  icons['use-approved'] = icons['redemption-approved'];
  icons['use-denied']   = icons['redemption-denied'];
  icons['task-skip-used'] = icons['reward-used'];
  icons['penalty-removed'] = icons['reward-used'];
  return icons[type] || '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>';
}

/**
 * Render a history row (balance message entry).
 * @param {Object} entry  - Message record { title?, type, amount?, createdAt }
 * @param {string} tz     - Timezone for date formatting
 */
export function renderHistoryRow(entry, tz, opts = {}) {
  const { tappable = true } = opts;
  const isPositive = (entry.amount || 0) > 0;
  const isNegative = (entry.amount || 0) < 0;
  const amountStr = entry.amount
    ? `${isPositive ? '+' : ''}${Math.round(entry.amount).toLocaleString()} pts`
    : '';
  const amountClass = isPositive ? 'history-row__amount--pos' : isNegative ? 'history-row__amount--neg' : '';
  const date = entry.createdAt
    ? new Date(entry.createdAt).toLocaleDateString('en-US', { timeZone: tz, month: 'short', day: 'numeric' })
    : '';

  const icon = historyTypeIcon(entry.type);
  const tag = tappable ? 'button' : 'div';
  const tappableClass = tappable ? ' history-row--tappable' : '';
  const tappableAttrs = tappable
    ? ` type="button" data-msg-id="${esc(entry.id || '')}" data-person-id="${esc(entry.personId || '')}" data-msg-type="${esc(entry.type)}"`
    : '';

  return `<${tag} class="history-row${tappableClass}"${tappableAttrs}>
    <span class="history-row__icon">${icon}</span>
    <span class="history-row__label">${esc(entry.title || entry.type)}</span>
    <span class="history-row__amount ${amountClass}">${amountStr}</span>
    <span class="history-row__date">${date}</span>
  </${tag}>`;
}

/**
 * Render the detail sheet for a history entry.
 * @param {Object} entry  - Full message: id, personId, type, title, body, amount, createdAt, rewardId?
 * @param {Object|null} reward - The reward record if applicable
 * @param {string} tz
 */
export function renderHistoryDetailSheet(entry, reward, tz) {
  const isPositive = (entry.amount || 0) > 0;
  const amountStr = entry.amount
    ? `${isPositive ? '+' : ''}${Math.round(entry.amount).toLocaleString()} pts`
    : '';
  const amountClass = isPositive ? 'history-detail__amount--pos' : (entry.amount < 0 ? 'history-detail__amount--neg' : '');
  const date = entry.createdAt
    ? new Date(entry.createdAt).toLocaleString('en-US', { timeZone: tz, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';
  const icon = historyTypeIcon(entry.type);

  return renderBottomSheet(`
    <div class="history-detail">
      <div class="history-detail__header">
        <span class="history-detail__icon">${icon}</span>
        <div class="history-detail__title">${esc(entry.title || entry.type)}</div>
      </div>
      ${amountStr ? `<div class="history-detail__amount ${amountClass}">${amountStr}</div>` : ''}
      ${entry.body ? `<div class="history-detail__body">${esc(entry.body)}</div>` : ''}
      ${reward ? `<div class="history-detail__reward">
        <span class="history-detail__reward-label">Reward:</span>
        <span>${esc(reward.icon || '🎁')} ${esc(reward.name || 'Reward')}</span>
      </div>` : ''}
      <div class="history-detail__date">${date}</div>
      <button class="btn btn--secondary" id="historyDetailClose" type="button">Close</button>
    </div>
  `);
}

/**
 * Render an approval row (pending redemption/use request).
 * @param {string} msgId    - Message ID
 * @param {Object} msg      - Message record { amount, rewardId?, intent?, ... }
 * @param {Object} person   - Person object { id, name, color }
 * @param {Object} reward   - Reward object { pointCost, name, icon }
 */
export function renderApprovalRow(msgId, msg, person, reward) {
  const intent = msg.intent || 'save';
  const intentLabel = intent === 'use-now' ? 'Use Now' : 'Save for Later';
  const intentClass = intent === 'use-now' ? 'chip--accent' : 'chip--muted';
  const cost = Math.abs(msg.amount || reward?.pointCost || 0);

  return `<div class="approval-row card--approval-pending" data-msg-id="${esc(msgId)}" data-person-id="${esc(person?.id || '')}" data-reward-id="${esc(msg.rewardId || '')}" data-intent="${esc(intent)}" style="--owner-color: ${esc(person?.color || 'var(--accent)')}">
    <div class="approval-row__header">
      <div class="approval-row__who">
        ${renderPersonAvatar(person, { size: 'sm' })}
        <span class="approval-row__name">${esc(person?.name || '?')}</span>
      </div>
      <div class="approval-row__cost">${cost.toLocaleString()} pts</div>
    </div>
    <div class="approval-row__reward">
      <span class="approval-row__reward-icon">${esc(reward?.icon || '🎁')}</span>
      <span class="approval-row__reward-name">${esc(reward?.name || msg.title || 'Reward')}</span>
      <span class="chip ${intentClass}">${intentLabel}</span>
    </div>
    <div class="approval-row__actions">
      <button class="btn btn--primary approval-approve-btn" data-msg-id="${esc(msgId)}" type="button">Approve</button>
      <button class="btn btn--ghost approval-deny-btn" data-msg-id="${esc(msgId)}" type="button">Deny</button>
    </div>
  </div>`;
}

/**
 * Bottom sheet body for the tracker filter chip.
 * Renders category chip group + status chip group + Clear/Apply actions.
 * Mount inside renderBottomSheet(); bind #filterClear and #filterApply after mount.
 * @param {Object} cats          - Categories object from Firebase { [key]: { name|label, icon? } }
 * @param {string|null} activeCategory  - Currently selected category key, or null for All
 * @param {string|null} activeStatus    - Currently selected status value, or null for All
 */
export function renderTrackerFilterSheet(cats, activeCategory, activeStatus) {
  const catEntries = Object.entries(cats || {});
  const statusOptions = [
    { value: 'done',     label: 'Done' },
    { value: 'late',     label: 'Done Late' },
    { value: 'overdue',  label: 'Overdue' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'cooldown', label: 'Cooldown' },
    { value: 'skipped',  label: 'Skipped' },
  ];

  const catChips = [
    `<button class="chip chip--selectable${!activeCategory ? ' chip--active' : ''}" data-filter-cat="" type="button">All</button>`,
    ...catEntries.map(([key, cat]) => {
      const label = (cat.label || cat.name || key).trim();
      return `<button class="chip chip--selectable${activeCategory === key ? ' chip--active' : ''}" data-filter-cat="${esc(key)}" type="button">${renderCategoryIcon(cat, { size: 14 })} ${esc(label)}</button>`;
    }),
  ].join('');

  const statusChips = [
    `<button class="chip chip--selectable${!activeStatus ? ' chip--active' : ''}" data-filter-status="" type="button">All</button>`,
    ...statusOptions.map(opt =>
      `<button class="chip chip--selectable${activeStatus === opt.value ? ' chip--active' : ''}" data-filter-status="${esc(opt.value)}" type="button">${esc(opt.label)}</button>`
    ),
  ].join('');

  return `<div class="sheet-body">
    <div class="sheet-label sheet-label--spaced">Category</div>
    <div class="chip-group">${catChips}</div>
    <div class="sheet-label sheet-label--spaced">Status</div>
    <div class="chip-group">${statusChips}</div>
    <div class="sheet-actions">
      <button class="btn btn--ghost" id="filterClear" type="button">Clear all</button>
      <button class="btn btn--primary" id="filterApply" type="button">Apply</button>
    </div>
  </div>`;
}

/**
 * Items: Array<{ id, label, icon?: string (HTML/SVG), variant?: 'default'|'danger' }>.
 * Rendered inside a bottom sheet (the page calls renderBottomSheet(renderOverflowMenu(items))).
 * The page binds clicks via delegation: data-item-id attribute identifies the chosen row.
 */
export function renderOverflowMenu(items) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const rows = items.map(it => {
    const iconHtml = it.icon ? `<span class="overflow-menu__icon" aria-hidden="true">${it.icon}</span>` : '';
    const variantCls = it.variant === 'danger' ? ' overflow-menu__item--danger' : '';
    return `<button class="overflow-menu__item${variantCls}" data-item-id="${esc(it.id)}" type="button">
      ${iconHtml}
      <span class="overflow-menu__label">${esc(it.label)}</span>
    </button>`;
  }).join('');
  return `<div class="overflow-menu" role="menu">${rows}</div>`;
}

/**
 * Filter chip.
 * - When `activePersonName` is falsy: renders `Filter` (verb), no dot.
 * - When `activePersonName` is a name: renders `<dot> Name`, dot colored
 *   via data-person-color (applyDataColors propagates it to --person-color).
 * The chip always opens the filter sheet on click.
 */
export function renderFilterChip({ id = 'openFilterSheet', activePersonName = '', activePersonColor = '' } = {}) {
  const caret = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
  const isActive = !!activePersonName;
  const dot = isActive
    ? `<span class="filter-chip__dot" data-person-color="${esc(activePersonColor)}" aria-hidden="true"></span>`
    : '';
  const label = isActive ? activePersonName : 'Filter';
  const activeCls = isActive ? ' filter-chip--active' : '';
  return `<button class="filter-chip${activeCls}" id="${esc(id)}" type="button" aria-haspopup="dialog">
    ${dot}
    <span class="filter-chip__label">${esc(label)}</span>
    <span class="filter-chip__caret" aria-hidden="true">${caret}</span>
  </button>`;
}

/**
 * List-group sheet body: All row + one per person, with the active row checked.
 * Rendered inside renderBottomSheet by the page. Rows carry data-person-id
 * (empty string = All). Page binds click delegation.
 */
export function renderPersonFilterSheet(people, activePersonId) {
  const rows = [
    { id: '', name: 'All', active: !activePersonId },
    ...people.map(p => ({ id: p.id, name: p.name, active: p.id === activePersonId }))
  ];
  const check = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const body = rows.map(r => `
    <button class="list-row${r.active ? ' is-active' : ''}" data-person-id="${esc(r.id)}" type="button">
      <span class="list-row__label">${esc(r.name)}</span>
      <span class="list-row__trailing" aria-hidden="true">${r.active ? check : ''}</span>
    </button>
  `).join('');
  return `<div class="list-group" role="menu">${body}</div>`;
}

/**
 * Render a grade badge.
 * grade: letter string (e.g., 'A+', 'B-'), tier: 'a'|'b'|'c'|'d'|'f'
 */
export function renderGradeBadge(grade, tier) {
  if (!grade || grade === '--') return `<span class="grade-badge grade-badge--none" aria-label="No grade">--</span>`;
  return `<span class="grade-badge grade-badge--${tier}" aria-label="Grade: ${grade}">${grade}</span>`;
}

/**
 * Render a single achievement badge tile (unlocked or locked).
 * Locked tiles are dimmed and show a progress hint underneath.
 *
 * @param {object} def - Achievement definition { icon, label, description, ... }
 * @param {object} state - { unlocked: boolean, unlockedAt?: number, hint?: string }
 * @returns {string} HTML
 */
export function renderAchievementBadge(def, state) {
  const lockedClass = state.unlocked ? '' : ' achievement-badge--locked';
  const subline = state.unlocked
    ? (state.unlockedAt ? new Date(state.unlockedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '')
    : (state.hint || '');
  return `<div class="achievement-badge${lockedClass}" title="${esc(def.description || def.label || '')}">
    <span class="achievement-badge__icon">${esc(def.icon || '🏆')}</span>
    <span class="achievement-badge__label">${esc(def.label || '')}</span>
    ${subline ? `<span class="achievement-badge__sub">${esc(subline)}</span>` : ''}
  </div>`;
}

/**
 * Render a GitHub-contributions-style heatmap for a person's daily grades.
 * 13 columns (weeks) × 7 rows (days). Each cell colored by grade tier.
 *
 * @param {object} snapshots - { dateKey: { personId: snapshot } }
 * @param {string} personId
 * @param {string} todayKey - YYYY-MM-DD today in family tz
 * @param {object} todayLive - Live today score { earned, possible, percentage, grade } from todayScore()
 * @param {function} addDaysFn
 * @param {function} weekStartForDayFn - util.weekStartForDay (passed 1 = Monday/app week start)
 * @param {function} gradeTierFn - scoring.gradeTier
 * @param {function} [letterGradeFn] - scoring.letterGrade; when provided, the
 *   cell tooltip recomputes its letter from the stored percentage so historical
 *   days reflect the current (softened, SB4) curve instead of a stale stored grade.
 * @returns {string} HTML
 */
export function renderHeatmap(snapshots, personId, todayKey, todayLive, addDaysFn, weekStartForDayFn, gradeTierFn, letterGradeFn) {
  const WEEKS = 13;
  const todayMon = weekStartForDayFn(todayKey, 1); // Monday of this week — app-wide week start
  const startMon = addDaysFn(todayMon, -7 * (WEEKS - 1));

  let html = '<div class="sb-heatmap" role="img" aria-label="90-day grade heatmap">';
  // Column-major iteration: col 0 days first (Mon→Sun), then col 1, etc.
  // CSS uses grid-auto-flow: column so source order matches visual layout.
  for (let col = 0; col < WEEKS; col++) {
    for (let row = 0; row < 7; row++) {
      const date = addDaysFn(startMon, col * 7 + row);
      const isFuture = date > todayKey;
      let tier, title;
      if (isFuture) {
        tier = 'future';
        title = '';
      } else if (date === todayKey) {
        const pct = todayLive.possible > 0 ? todayLive.percentage : null;
        tier = pct !== null ? gradeTierFn(pct) : 'empty';
        const todayG = pct !== null ? (letterGradeFn ? letterGradeFn(pct) : todayLive.grade) : null;
        title = pct !== null ? `${date}: ${todayG} (${pct}%)` : `${date}: no tasks`;
      } else {
        const snap = snapshots[date]?.[personId];
        if (snap?.percentage !== undefined && snap.possible > 0) {
          tier = gradeTierFn(snap.percentage);
          const g = letterGradeFn ? letterGradeFn(snap.percentage) : snap.grade;
          title = `${date}: ${g} (${snap.percentage}%)`;
        } else {
          tier = 'empty';
          title = `${date}: no tasks`;
        }
      }
      html += `<span class="sb-heatmap-cell sb-heatmap-cell--${tier}" title="${title}"></span>`;
    }
  }
  html += '</div>';
  return html;
}

// ── Calendar event helpers (private) ──────────────────────────

/** Format "HH:MM" 24h to "3:30pm" */
function formatTime12(time24) {
  if (!time24) return '';
  const [h, m] = time24.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, '0')}${suffix}`;
}

/** Format time range "3:30pm – 4:30pm" or just "3:30pm" if no end */
function formatTimeRange(start, end) {
  const s = formatTime12(start);
  if (!end) return s;
  return `${s} – ${formatTime12(end)}`;
}

// ── Calendar event components ─────────────────────────────────

/**
 * Render an event pill for week/month views.
 * event: { name, startTime, allDay, color, people[] }
 * people: array of { id, name, color }
 */
/**
 * Build multi-person event styling.
 * Single person: solid color. Multiple people: horizontal gradient blend (all-day)
 * or segmented left border (timed).
 */
function eventPersonColors(event, people) {
  const assignedPeople = (event.people || []).map(pid => people.find(p => p.id === pid)).filter(Boolean);
  return assignedPeople.map(p => p.color);
}

function eventAllDayBg(event, people) {
  const colors = eventPersonColors(event, people);
  const eventColor = event.color || '#5b7fd6';
  if (colors.length <= 1) return eventColor;
  // Soft horizontal gradient blending person colors
  return `linear-gradient(90deg, ${colors.join(', ')})`;
}

function eventTimedBorderGradient(colors) {
  // Vertical segmented border: each person's color stacked evenly
  const pct = 100 / colors.length;
  const stops = colors.map((c, i) => `${c} ${i * pct}%, ${c} ${(i + 1) * pct}%`);
  return `linear-gradient(180deg, ${stops.join(', ')})`;
}

/**
 * @caller Must call `applyDataColors(container)` after inserting this HTML
 * (propagates --event-bg, border-image, and bg gradients).
 */
export function renderEventPill(event, people = []) {
  const isTimed = !event.allDay && event.startTime;
  const colors = eventPersonColors(event, people);
  const isMulti = colors.length > 1;

  // Person color dots for multi-person events
  const dotsHtml = isMulti
    ? `<span class="event-pill__people">${colors.map(c => `<span class="event-pill__dot" data-bg-color="${esc(c)}"></span>`).join('')}</span>`
    : '';

  if (isTimed) {
    const timeStr = formatTimeRange(event.startTime, event.endTime);
    const barColor = event.color || '#5b7fd6';
    const isShort = !event.endTime;
    const cls = `event-pill event-pill--timed${isShort ? ' event-pill--short' : ''}${isMulti ? ' event-pill--multi' : ''}`;
    // Multi-person timed: segmented left border via gradient
    const borderImgAttr = isMulti
      ? ` data-event-border-image="${esc(eventTimedBorderGradient(colors))}"`
      : '';
    return `<div class="${cls}" data-event-bg="${esc(barColor)}"${borderImgAttr}>
      <span class="event-pill__time">${esc(timeStr)}</span>
      <span class="event-pill__text">${esc(event.name)}</span>
      ${dotsHtml}
    </div>`;
  }

  // All-day: solid or gradient blend (vivid) / soft tint (non-vivid)
  // Multi-person bg is a CSS gradient — needs inline style via data-bg-color.
  // Single-person bg is just a hex — let CSS color-mix handle it via --event-bg
  // (set by data-event-bg) so we can blend with the surface for tonal control.
  const bg = eventAllDayBg(event, people);
  const barColor = event.color || '#5b7fd6';
  const bgAttr = isMulti ? ` data-bg-color="${esc(bg)}"` : '';
  return `<div class="event-pill${isMulti ? ' event-pill--multi' : ''}"${bgAttr} data-event-bg="${esc(barColor)}">
    <span class="event-pill__text">${esc(event.name)}</span>
    ${dotsHtml}
  </div>`;
}

/**
 * Render an event bubble for day view (larger, more detail than pill).
 * @caller Must call `applyDataColors(container)` after inserting this HTML (propagates --event-color and dot bgs).
 */
export function renderEventBubble(eventId, event, people = []) {
  const bg = event.color || '#5b7fd6';
  const timeStr = event.allDay ? 'All Day' : formatTimeRange(event.startTime, event.endTime);
  const assignedPeople = (event.people || []).map(pid => people.find(p => p.id === pid)).filter(Boolean);
  const peopleDots = assignedPeople.map(p =>
    `<span class="event-bubble__dot" data-bg-color="${esc(p.color)}" title="${esc(p.name)}"></span>`
  ).join('');
  const locationHtml = event.location ? `<span class="event-bubble__location">${esc(event.location)}</span>` : '';

  return `<button class="event-bubble" data-event-id="${eventId}" data-event-color="${esc(bg)}" type="button">
    <div class="event-bubble__time">${esc(timeStr)}</div>
    <div class="event-bubble__name">${esc(event.name)}</div>
    ${locationHtml}
    <div class="event-bubble__people">${peopleDots}</div>
  </button>`;
}

/**
 * Render the universal "+" add menu.
 * options: array of { key, label, icon }
 */
export function renderAddMenu(options) {
  const items = options.map(o =>
    `<button class="add-menu__item" data-action="${o.key}" type="button">
      <span class="add-menu__icon">${o.icon}</span>
      <span class="add-menu__label">${esc(o.label)}</span>
    </button>`
  ).join('');
  return `<div class="add-menu">${items}</div>`;
}

/**
 * Render the view switcher button for the calendar header.
 * currentView: 'week' | 'month'
 */
export function renderViewSwitcher(currentView) {
  const icon = currentView === 'week'
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>';
  const label = currentView === 'week' ? 'Month' : 'Week';
  return `<button class="view-switcher" id="viewSwitcher" type="button" title="Switch to ${label} view">${icon}</button>`;
}

function ef2fmt12(t) {
  if (!t) return '';
  const [h, min] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return min === 0 ? `${h12} ${ampm}` : `${h12}:${String(min).padStart(2, '0')} ${ampm}`;
}

function ef2TimeDisplay(start, end) {
  if (!start) return 'Set time';
  if (!end) return ef2fmt12(start);
  return `${ef2fmt12(start)} → ${ef2fmt12(end)}`;
}

function ef2ParseTime(hhmm) {
  if (!hhmm) return { hour: 9, min: 0, ampm: 'AM' };
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return { hour, min: m, ampm };
}

function ef2TimeToText(hhmm) {
  if (!hhmm) return '';
  const { hour, min } = ef2ParseTime(hhmm);
  return `${hour}:${String(min).padStart(2, '0')}`;
}

function ef2RepeatLabel(rule) {
  if (!rule || !rule.type || rule.type === 'none') return '+ Repeat';
  if (rule.type === 'daily') return 'Daily';
  if (rule.type === 'weekly') {
    const days = (rule.days || []).join(' · ');
    return `Weekly${days ? ' · ' + days : ''}`;
  }
  if (rule.type === 'monthly') return 'Monthly';
  if (rule.type === 'yearly') return 'Yearly';
  if (rule.type === 'custom') return `Every ${rule.every || 1} ${rule.unit || 'weeks'}`;
  return '+ Repeat';
}

/**
 * Render the new event creation/edit form (v2).
 * options: { event?, eventId?, people, dateKey, mode: 'create'|'edit' }
 * @caller After mounting, call: taskSheetMount.querySelectorAll('.ef2-person-chip[data-person-color]').forEach(c => c.style.setProperty('--chip-color', c.dataset.personColor));
 */
export function renderEventForm({ event = {}, eventId = null, people = [], dateKey = '', mode = 'create' }) {
  const isEdit = mode === 'edit';
  const saveLabel = isEdit ? 'Save Changes' : 'Add Event';
  const dateVal = event.date || dateKey;
  const dateDisplay = dateVal ? formatDateShort(dateVal) : 'Set date';
  const startTime = event.startTime || '09:00';
  const endTime = event.endTime || '10:00';
  const timeDisplay = event.allDay ? 'All day' : ef2TimeDisplay(event.startTime, event.endTime);

  const primaryId = (event.people || [])[0] || null;
  const attendingIds = new Set((event.people || []).slice(1));

  const personChipsHtml = people.map(p => {
    const state = p.id === primaryId ? 'primary' : (attendingIds.has(p.id) ? 'attending' : '');
    return `<button class="ef2-person-chip" data-person-id="${esc(p.id)}" data-person-color="${esc(p.color)}"${state ? ` data-state="${state}"` : ''} type="button">${esc(p.name)}</button>`;
  }).join('');

  const WAND_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8L19 13"/><path d="M15 9h.01"/><path d="M17.8 6.2L19 5"/><path d="m3 21 9-9"/><path d="M12.2 6.2L11 5"/></svg>`;
  const CLOSE_SVG  = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
  const SAVE_SVG   = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const DELETE_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>`;

  // C12/X7: the three cryptic title-row icons (AI parse / photo / calendar URL)
  // collapse into one sparkle that opens a labeled chooser (openEventQuickAddSheet).
  // The hidden file inputs stay here — the photo source sheet triggers them.
  const importIcons = isEdit ? '' : `
    <button class="ef2-icon-btn" id="ef2_quickAdd" type="button" aria-label="Add faster — AI, photo, or calendar link" title="Add faster">${WAND_SVG}</button>
    <input type="file" accept="image/*" capture="environment" id="ef2_photoCamera" hidden>
    <input type="file" accept="image/*" id="ef2_photoGallery" hidden>
    <input type="file" accept=".jpg,.jpeg,.png,.heic,.heif,.webp,.gif" id="ef2_photoFiles" hidden>`;

  const titleEmpty = !event.name;
  const headerSaveDisabledAttr = titleEmpty ? ' disabled' : '';

  const notesOpen = (event.notes || event.notesOpen) ? ' is-open' : '';
  const locOpen = (event.location || event.locOpen) ? ' is-open' : '';
  const urlOpen = (event.url || event.urlOpen) ? ' is-open' : '';
  const repeatLabel = ef2RepeatLabel(event.repeat);
  const repeatActive = (event.repeat && event.repeat.type && event.repeat.type !== 'none') ? ' is-active' : '';

  // The end-date chip is context-aware (see calendar.html ef2_endDateChip):
  //   • non-repeating → "Ends …" = a multi-day SPAN (event.endDate)
  //   • repeating     → "Until …" = the recurrence-until (event.repeat.end.date)
  // so its label/state must mirror the right field, not always event.endDate.
  const _efRepeating = !!repeatActive;
  const _efRepeatUntil = (_efRepeating && event.repeat.end?.type === 'on' && event.repeat.end.date)
    ? event.repeat.end.date : null;
  const _efEndActive = _efRepeating ? !!_efRepeatUntil : !!event.endDate;
  const _efEndLabel = _efRepeating
    ? (_efRepeatUntil ? '✓ Until ' + esc(formatDateShort(_efRepeatUntil)) : '+ Repeat end')
    : (event.endDate ? '✓ Ends ' + esc(formatDateShort(event.endDate)) : '+ End date');

  return `<div class="ef2-form">
  <div class="sheet__header">
    <h2 class="sheet__title">${isEdit ? 'Edit Event' : 'New Event'}</h2>
    <div class="rf-header-actions">
      ${isEdit ? `<button class="ef2-icon-btn rf-delete-btn" id="ef2_delete" type="button" aria-label="Delete event" title="Delete event">${DELETE_SVG}</button>` : ''}
      <button class="ef2-icon-btn" id="ef2_close" type="button" aria-label="Close">${CLOSE_SVG}</button>
    </div>
  </div>

  <div class="ef2-title-row">
    <input class="ef2-title-input" id="ef2_name" type="text" placeholder="What's happening?" value="${esc(event.name || '')}" autocomplete="off">
    ${importIcons}
  </div>

  <div class="ef2-import-feedback">
    <div class="ef2-import-loading" id="ef2_importLoading">
      <div class="spinner spinner--sm"></div>
      <span id="ef2_importMsg">Reading…</span>
    </div>
    <div class="ef2-import-error" id="ef2_importError"></div>
  </div>

  <div class="ef2-divider"></div>

  <div class="ef2-datetime-section">
    <div class="tf-details-row">
      <div class="fs-date-wrap">
        <button class="tf-detail-chip" id="ef2_dateBtn" type="button">
          <span id="ef2_dateDisplay">${esc(dateDisplay)}</span>
        </button>
        <input type="date" id="ef2_date" class="fs-date-hidden" value="${esc(dateVal)}">
      </div>
      <button class="tf-detail-chip${event.allDay ? ' ef2-hidden' : ''}" id="ef2_timeBtn" type="button">
        <span id="ef2_timeDisplay">${esc(timeDisplay)}</span>
      </button>
    </div>
    <div class="ef2-picker-wrap${event.allDay ? ' ef2-hidden' : ''}" id="ef2_timePicker">
      ${renderTimeInput({ idPrefix: 'ef2', startTime, endTime })}
    </div>
  </div>

  <div class="ef2-divider"></div>

  <div class="ef2-for-section" id="ef2_people">
    <span class="ef2-section-label">For</span>
    <div class="ef2-person-chips">${personChipsHtml}</div>
  </div>

  <div class="ef2-divider"></div>

  <div class="ef2-secondary-row">
    <button class="ef2-add-chip${event.allDay ? ' is-active' : ''}" id="ef2_allDay" type="button">All day</button>
    <button class="ef2-add-chip${_efEndActive ? ' is-active' : ''}" id="ef2_endDateChip" type="button">${_efEndLabel}</button>
    <button class="ef2-add-chip${notesOpen ? ' is-active' : ''}" id="ef2_notesChip" type="button">+ Notes</button>
    <button class="ef2-add-chip${locOpen ? ' is-active' : ''}" id="ef2_locChip" type="button">+ Location</button>
    <button class="ef2-add-chip${urlOpen ? ' is-active' : ''}" id="ef2_urlChip" type="button">+ Link</button>
    <button class="ef2-add-chip${repeatActive}" id="ef2_repeatChip" type="button">${esc(repeatLabel)}</button>
  </div>

  <div class="ef2-field-reveal${notesOpen}" id="ef2_notesReveal">
    <div class="ef2-field-reveal-inner">
      <textarea id="ef2_notes" rows="3" placeholder="Notes…">${esc(event.notes || '')}</textarea>
      <button class="ef2-field-close" id="ef2_notesClose" type="button" aria-label="Close notes">${CLOSE_SVG}</button>
    </div>
  </div>

  <div class="ef2-field-reveal${locOpen}" id="ef2_locReveal">
    <div class="ef2-field-reveal-inner">
      <input type="text" id="ef2_location" placeholder="Location" value="${esc(event.location || '')}">
      <button class="ef2-field-close" id="ef2_locClose" type="button" aria-label="Close location">${CLOSE_SVG}</button>
    </div>
  </div>

  <div class="ef2-field-reveal${urlOpen}" id="ef2_urlReveal">
    <div class="ef2-field-reveal-inner">
      <input type="url" id="ef2_url" placeholder="https://… (Zoom, school, etc.)" value="${esc(event.url || '')}" autocomplete="off">
      <button class="ef2-field-close" id="ef2_urlClose" type="button" aria-label="Close link">${CLOSE_SVG}</button>
    </div>
  </div>

  ${renderFormFooter({ saveLabel, cancelId: 'ef2_cancel', saveId: 'ef2_footerSave', disabled: titleEmpty })}
</div>`;
}

/**
 * Render event detail sheet (shown on tap in day view).
 * @caller Must call `applyDataColors(container)` after inserting this HTML (propagates --person-color chips + color bar).
 */
export function renderEventDetailSheet(eventId, event, people = []) {
  const timeStr = event.allDay ? 'All Day' : formatTimeRange(event.startTime, event.endTime);
  const assignedPeople = (event.people || []).map(pid => people.find(p => p.id === pid)).filter(Boolean);
  // C10: empty people = whole family — say so rather than showing nothing.
  const peopleHtml = assignedPeople.length
    ? assignedPeople.map(p => `<span class="chip" data-person-color="${esc(p.color)}">${esc(p.name)}</span>`).join(' ')
    : `<span class="chip chip--muted">Everyone</span>`;
  // C10: surface the recurrence rule (+ end date) — was previously omitted.
  let repeatLabel = '';
  if (event.repeat && event.repeat.type && event.repeat.type !== 'none') {
    repeatLabel = ef2RepeatLabel(event.repeat);
    if (event.repeat.end?.type === 'on' && event.repeat.end.date) {
      repeatLabel += ' until ' + formatDateShort(event.repeat.end.date);
    }
  }

  return `<div class="task-detail-sheet">
    <div class="event-detail__color-bar" data-bg-color="${esc(event.color || '#5b7fd6')}"></div>
    <h3 class="event-detail__name">${esc(event.name)}</h3>
    <div class="event-detail__time">${esc(timeStr)}</div>
    <div class="event-detail__date">${formatDateShort(event.date)}</div>
    ${repeatLabel ? `<div class="event-detail__row"><strong>Repeats:</strong> ${esc(repeatLabel)}</div>` : ''}
    <div class="event-detail__people">${peopleHtml}</div>
    ${event.location ? `<div class="event-detail__row"><strong>Location:</strong> <a class="event-detail__map-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}" target="_blank" rel="noopener">${esc(event.location)}</a></div>` : ''}
    ${event.notes ? `<div class="event-detail__row"><strong>Notes:</strong> ${esc(event.notes)}</div>` : ''}
    ${event.url ? `<div class="event-detail__row"><a href="${safeHref(event.url)}" target="_blank" rel="noopener">Open Link</a></div>` : ''}
    <div class="ef2-footer">
      <button class="btn btn--secondary" id="eventEdit" data-event-id="${eventId}" type="button">Edit</button>
      <button class="btn btn--danger btn--sm" id="eventDelete" data-event-id="${eventId}" type="button">Delete</button>
    </div>
  </div>`;
}

/**
 * Render a task detail bottom sheet (long-press actions).
 * options: { entryKey, entry, task, person, category, completed, points, sliderMin, sliderMax, currentOverride, gradePreview }
 * @caller Must call `applyDataColors(container)` after inserting this HTML (propagates --owner-color / --person-color).
 */
export function renderTaskDetailSheet(options) {
  const {
    entryKey, entry, task, person, category, completed, points,
    sliderMin, sliderMax, currentOverride, gradePreview,
    people, showDelegate, showMove, showEdit, dateKey,
    isEvent = false, readOnly = false, isPastDate = false
  } = options;

  const DS_CLOSE    = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
  const DS_CHEVRON  = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`;
  const DS_EDIT     = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
  const DS_MOVE     = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
  const DS_SKIP     = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>`;
  const DS_DELEGATE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
  const DS_CAL_SM   = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;

  const catIcon    = renderCategoryIcon(category, { size: 17 });
  const ownerColor = person?.color || 'var(--text-faint)';
  const diffLabel  = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }[task.difficulty] || 'Medium';
  const rotLabel   = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', once: 'One-Time' }[entry.rotationType] || '';
  const todLabel   = { am: 'Morning', pm: 'Afternoon', anytime: 'Anytime' }[entry.timeOfDay] || '';
  const sliderVal  = currentOverride ?? 100;
  const hasActions = showDelegate || showMove || showEdit;

  let html = `<div class="task-detail-sheet">`;

  // ── Header ───────────────────────────────────────────────
  html += `<div class="sheet__header">
    <h2 class="sheet__title" data-owner-color="${esc(ownerColor)}">${esc(task.name)}${catIcon ? ' ' + catIcon : ''}</h2>
    <button class="ef2-icon-btn" id="dsClose" type="button" aria-label="Close">${DS_CLOSE}</button>
  </div>`;

  // ── Meta chips ───────────────────────────────────────────
  html += `<div class="task-detail__chips">`;
  if (person) html += `<span class="chip" data-person-color="${esc(person.color)}">${esc(person.name)}</span>`;
  if (rotLabel) html += `<span class="chip">${rotLabel}</span>`;
  html += `<span class="chip">${diffLabel}</span>`;
  if (todLabel) html += `<span class="chip">${todLabel}</span>`;
  if (task.eventTime) html += `<span class="chip">${formatEventTime(task.eventTime)}</span>`;
  if (task.estMin) html += `<span class="chip">${task.estMin}m</span>`;
  html += `</div>`;

  // ── Source info ──────────────────────────────────────────
  if (entry.delegatedFromName || entry.movedFromDate) {
    html += `<div class="task-detail__source-row">`;
    if (entry.delegatedFromName) html += `<span class="task-detail__source-item">↪ Delegated from <strong>${esc(entry.delegatedFromName)}</strong></span>`;
    if (entry.movedFromDate) html += `<span class="task-detail__source-item">${DS_CAL_SM} Moved from <strong>${formatMovedDate(entry.movedFromDate).replace('from ', '')}</strong></span>`;
    html += `</div>`;
  }

  html += `<div class="ef2-divider"></div>`;

  // ── Event notes ──────────────────────────────────────────
  if (isEvent) {
    const noteText = entry.notes || '';
    if (readOnly) {
      if (noteText) {
        html += `<div class="task-detail__notes">
          <span class="ef2-section-label">Notes</span>
          <div class="task-detail__notes-text">${esc(noteText)}</div>
        </div>`;
      }
    } else {
      html += `<div class="task-detail__notes">
        <span class="ef2-section-label">Notes</span>
        <div class="task-detail__notes-display${noteText ? '' : ' is-hidden'}" id="notesDisplay">
          <div class="task-detail__notes-text" id="notesText">${esc(noteText)}</div>
          <button class="btn btn--ghost btn--sm" id="notesEditBtn" type="button">Edit</button>
        </div>
        <button class="btn btn--ghost btn--sm${noteText ? ' is-hidden' : ''}" id="notesAddBtn" type="button">+ Add Note</button>
        <div class="task-detail__notes-editor is-hidden" id="notesEditor">
          <textarea class="task-detail__notes-input" id="notesInput" rows="3" placeholder="Add notes for this event...">${esc(noteText)}</textarea>
          <div class="task-detail__notes-actions">
            <button class="btn btn--secondary btn--sm" id="notesCancelBtn" type="button">Cancel</button>
            <button class="btn btn--primary btn--sm" id="notesSaveBtn" data-entry-key="${entryKey}" data-date-key="${entry.dateKey || ''}" type="button">Save</button>
          </div>
        </div>
      </div>`;
    }
  }

  // ── Action list (complete + edit/move/skip/delegate) ─────
  const DS_CHECK  = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const DS_UNDO   = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>`;
  const isLateEligible = isPastDate && !completed && !isEvent && !task.exempt;
  if (hasActions) {
    html += `<div class="ef2-divider"></div><div class="task-detail__action-list">`;
    if (showEdit)     html += `<button class="task-detail__action-row" id="sheetEdit" data-task-id="${entry.taskId}" type="button">${DS_EDIT}<span>Edit task</span>${DS_CHEVRON}</button>`;
    if (showMove)     html += `<button class="task-detail__action-row" id="sheetMove" type="button">${DS_MOVE}<span>Move to date</span>${DS_CHEVRON}</button>`;
    if (showMove)     html += `<button class="task-detail__action-row task-detail__action-row--muted" id="moveSkip" type="button">${DS_SKIP}<span>Skip</span>${DS_CHEVRON}</button>`;
    if (showDelegate) html += `<button class="task-detail__action-row" id="sheetDelegate" type="button">${DS_DELEGATE}<span>Delegate</span>${DS_CHEVRON}</button>`;
    html += `</div>`;
  }

  // ── Delegate panel ───────────────────────────────────────
  if (showDelegate && people) {
    const otherPeople = people.filter(p => p.id !== entry.ownerId);
    html += `<div class="task-detail__delegate-panel is-hidden" id="delegatePanel">
      <div class="ef2-divider"></div>
      <div class="task-detail__delegate-header">
        <span class="ef2-section-label">Reassign to</span>
        ${showMove ? `<button class="task-detail__move-pill" id="delegateMoveToggle" type="button">Move too</button>` : ''}
      </div>
      <div class="ef2-person-chips">
        ${otherPeople.map(p => `<button class="ef2-person-chip" data-person-id="${p.id}" data-person-color="${esc(p.color)}" type="button">${esc(p.name)}</button>`).join('')}
      </div>
      <input type="date" id="delegateMoveDatePicker" class="task-detail__date-input task-detail__date-input--hidden">
    </div>`;
  }

  if (showMove) {
    html += `<input type="date" id="moveDatePicker" class="task-detail__date-input task-detail__date-input--hidden">`;
  }

  // ── Points slider ────────────────────────────────────────
  if (points) {
    const min = sliderMin ?? 0;
    const max = sliderMax ?? 150;
    const earnedPts = Math.round(points.possible * (sliderVal / 100));
    html += `<div class="task-detail__slider">
      <div class="ef2-divider"></div>
      <div class="task-detail__slider-header">
        <span class="ef2-section-label">Points Override</span>
        <span class="task-detail__slider-value task-detail__slider-value--numeric" id="sliderValueLabel">${sliderVal}% (${earnedPts}pt)</span>
      </div>
      <div class="task-detail__slider-row">
        <input type="range" class="slider" id="pointsSlider" min="${min}" max="${max}" value="${sliderVal}" step="5" data-entry-key="${entryKey}" data-base-pts="${points.possible}">
        ${sliderVal !== 100 ? `<button class="btn btn--secondary btn--sm" id="sliderReset" type="button">Reset</button>` : ''}
      </div>
    </div>`;
  }

  // ── Complete footer ──────────────────────────────────────
  // Exempt tasks don't score — so they skip the late-penalty variant but
  // still need a plain Mark complete / Mark incomplete button.
  if (!readOnly && !isEvent) {
    if (isLateEligible) {
      html += `<div class="task-detail__complete-footer">
        <button class="task-detail__complete-btn task-detail__complete-btn--warning" id="sheetToggleComplete" type="button">${DS_CHECK} Complete (late)</button>
        <button class="task-detail__complete-btn task-detail__complete-btn--muted" id="sheetCompleteNoPenalty" type="button">${DS_CHECK} Complete (full credit)</button>
      </div>`;
    } else if (completed) {
      html += `<div class="task-detail__complete-footer">
        <button class="task-detail__complete-btn task-detail__complete-btn--muted" id="sheetToggleComplete" type="button">${DS_UNDO} Mark incomplete</button>
      </div>`;
    } else {
      html += `<div class="task-detail__complete-footer">
        <button class="task-detail__complete-btn task-detail__complete-btn--success" id="sheetToggleComplete" type="button">${DS_CHECK} Mark complete</button>
      </div>`;
    }
  }

  html += `</div>`;
  return html;
}

/**
 * Render the day-complete celebration overlay.
 * @caller Must call `applyDataColors(container)` after inserting this HTML (propagates confetti positions/colors).
 */
export function renderCelebration() {
  const colors = ['#ff6b6b','#ffd93d','#6bcb77','#4d96ff','#ff922b','#cc5de8','#20c997','#ff6b6b'];
  let confetti = '';
  for (let i = 0; i < 15; i++) {
    const color = colors[i % colors.length];
    const left = 5 + Math.round((i * 6.5) % 90);
    const delay = (i * 0.12).toFixed(2);
    const size = 8 + (i % 3) * 4;
    confetti += `<span class="celebration__confetti" data-confetti="${left}|${esc(color)}|${delay}|${size}"></span>`;
  }
  return `<div class="celebration" id="celebration">
    ${confetti}
    <div class="celebration__content">
      <span class="celebration__icon">🎉</span>
      <h3 class="celebration__title">All Done!</h3>
      <p class="celebration__subtitle">Great job finishing today's tasks!</p>
    </div>
  </div>`;
}

const CLOSE_SVG_TF  = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
const SAVE_SVG_TF   = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
const DELETE_SVG_TF = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>`;

export function renderTaskForm({ task = {}, taskId = null, mode = 'create', categories = [], people = [] }) {
  const isEdit = mode === 'edit';
  const rotation = task.rotation || 'daily';
  const difficulty = task.difficulty || 'medium';
  const estMin = task.estMin ?? 10;
  const timeOfDay = task.timeOfDay || 'anytime';
  const defaultCat = categories.find(c => c.isDefault);
  const catKey = task.category || defaultCat?.key || '';
  const catObj = categories.find(c => c.key === catKey);
  const selectedOwners = task.owners || [];
  const assignMode = task.ownerAssignmentMode || 'rotate';

  const DIFF_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  const TOD_LABELS  = { am: 'Morning', pm: 'Afternoon', anytime: 'Anytime', both: 'Both' };
  const diffLabel = DIFF_LABELS[difficulty] || 'Medium';
  const todLabel  = TOD_LABELS[timeOfDay] || 'Anytime';
  const durLabel  = `${estMin} min`;
  const catLabel  = catObj ? `${catObj.icon || ''} ${catObj.label}`.trim() : 'Category';

  const showAssign = selectedOwners.length >= 2;
  const showCooldown = rotation === 'weekly' || rotation === 'monthly';
  const cdDefault = rotation === 'weekly' ? 3 : rotation === 'monthly' ? 7 : 0;
  const cooldownVal = task.cooldownDays ?? '';
  const exempt = !!task.exempt;
  const notesOpen = task.notesOpen ? ' is-open' : '';
  const optionsOpen = task.optionsOpen ? ' is-open' : '';
  const optChipLabel = '+ Options';
  const optChipActive = (task.optionsOpen || task.cooldownDays || task.exempt) ? ' is-active' : '';
  const notesChipActive = (task.notesOpen || task.notes) ? ' is-active' : '';

  const personChipsHtml = people.map(p => {
    const state = selectedOwners.includes(p.id) ? 'primary' : '';
    return `<button class="ef2-person-chip" data-person-id="${esc(p.id)}" data-person-color="${esc(p.color)}"${state ? ` data-state="${state}"` : ''} type="button">${esc(p.name)}</button>`;
  }).join('');

  const dayOptions = [['', 'Any day'], ['1','Mon'], ['2','Tue'], ['3','Wed'], ['4','Thu'], ['5','Fri'], ['6','Sat'], ['0','Sun']]
    .map(([val, label]) => {
      const sel = val === '' ? task.dedicatedDay == null : task.dedicatedDay === parseInt(val, 10);
      return `<option value="${val}"${sel ? ' selected' : ''}>${label}</option>`;
    }).join('');

  const titleEmpty = !task.name;
  const headerSaveDisabledAttr = titleEmpty ? ' disabled' : '';
  const saveLabel = isEdit ? 'Save Changes' : 'Add Task';

  return `<div class="tf-form">
  <div class="sheet__header">
    <h2 class="sheet__title">${isEdit ? 'Edit Task' : 'New Task'}</h2>
    <div class="rf-header-actions">
      ${isEdit ? `<button class="ef2-icon-btn rf-delete-btn" id="tf_delete" type="button" aria-label="Delete task" title="Delete task">${DELETE_SVG_TF}</button>` : ''}
      <button class="ef2-icon-btn" id="tf_close" type="button" aria-label="Close">${CLOSE_SVG_TF}</button>
    </div>
  </div>

  <div class="tf-title-row">
    <input class="tf-title-input" id="tf_name" type="text" placeholder="What's the task?" value="${esc(task.name || '')}" autocomplete="off">
  </div>

  <div class="ef2-divider"></div>

  <div class="ef2-for-section" id="tf_people">
    <span class="ef2-section-label">For</span>
    <div class="ef2-person-chips">${personChipsHtml}</div>
    <div class="tf-assign-row${showAssign ? '' : ' is-hidden'}" id="tf_assignRow">
      <button class="tf-assign-pill${assignMode === 'rotate' ? ' tf-assign-pill--active' : ''}" data-mode="rotate" type="button">Rotate</button>
      <button class="tf-assign-pill${(assignMode === 'everyone' || assignMode === 'duplicate') ? ' tf-assign-pill--active' : ''}" data-mode="everyone" type="button">Everyone</button>
    </div>
  </div>

  <div class="ef2-divider"></div>

  <div class="tf-rotation-section">
    <div class="tf-rotation-pills" id="tf_rotation">
      <button class="tf-rot-pill${rotation === 'daily'   ? ' tf-rot-pill--active' : ''}" data-rot="daily"   type="button">Daily</button>
      <button class="tf-rot-pill${rotation === 'weekly'  ? ' tf-rot-pill--active' : ''}" data-rot="weekly"  type="button">Weekly</button>
      <button class="tf-rot-pill${rotation === 'monthly' ? ' tf-rot-pill--active' : ''}" data-rot="monthly" type="button">Monthly</button>
      <button class="tf-rot-pill${rotation === 'once'    ? ' tf-rot-pill--active' : ''}" data-rot="once"    type="button">One-Time</button>
    </div>
    <div class="tf-rot-reveal${rotation !== 'once' ? ' is-open' : ''}" id="tf_weeklyReveal">
      <select id="tf_daySelect">${dayOptions}</select>
    </div>
    <div class="tf-rot-reveal${rotation === 'once' ? ' is-open' : ''}" id="tf_onceReveal">
      <div class="fs-date-wrap">
        <button class="tf-detail-chip" id="tf_onceBtn" type="button">
          <span id="tf_onceDateLabel">${task.dedicatedDate ? esc(formatDateShort(task.dedicatedDate)) : 'Set date'}</span>
        </button>
        <input type="date" id="tf_onceDate" class="fs-date-hidden" value="${esc(task.dedicatedDate || '')}">
      </div>
    </div>
  </div>

  <div class="ef2-divider"></div>

  <div class="tf-details-row">
    <button class="tf-detail-chip" id="tf_diffChip"  data-field="diff" data-val="${esc(difficulty)}"  type="button">${esc(diffLabel)}</button>
    <button class="tf-detail-chip" id="tf_durChip"   data-field="dur"  data-val="${esc(estMin)}"      type="button">${esc(durLabel)}</button>
    <button class="tf-detail-chip" id="tf_todChip"   data-field="tod"  data-val="${esc(timeOfDay)}"   type="button">${esc(todLabel)}</button>
    <button class="tf-detail-chip" id="tf_catChip"   data-field="cat"  data-val="${esc(catKey)}"      type="button">${esc(catLabel)}</button>
  </div>

  <div class="ef2-divider"></div>

  <div class="ef2-secondary-row">
    <button class="ef2-add-chip${notesChipActive}"   id="tf_notesChip"   type="button">+ Notes</button>
    <button class="ef2-add-chip${optChipActive}"     id="tf_optionsChip" data-show-cd="${showCooldown ? '1' : ''}" type="button">${optChipLabel}</button>
  </div>

  <div class="ef2-field-reveal${notesOpen}" id="tf_notesReveal">
    <div class="ef2-field-reveal-inner">
      <textarea id="tf_notes" rows="3" placeholder="Notes…">${esc(task.notes || '')}</textarea>
      <button class="ef2-field-close" id="tf_notesClose" type="button" aria-label="Close notes">${CLOSE_SVG_TF}</button>
    </div>
  </div>

  <div class="ef2-field-reveal${optionsOpen}" id="tf_optionsReveal">
    <div class="tf-options-inner">
      <div class="tf-options-row${showCooldown ? '' : ' is-hidden'}" id="tf_cooldownRow">
        <span class="tf-options-label">Cooldown</span>
        <input class="tf-cooldown-input" type="number" id="tf_cooldown" inputmode="numeric" min="0" max="60" value="${esc(cooldownVal)}" placeholder="${cdDefault || ''}">
        <span class="tf-options-unit">days</span>
      </div>
      <div class="tf-options-row">
        <span class="tf-options-label">Exempt from scoring</span>
        <button class="tf-exempt-chip${exempt ? ' is-active' : ''}" id="tf_exempt" type="button">${exempt ? 'On' : 'Off'}</button>
      </div>
    </div>
  </div>

  ${renderFormFooter({ saveLabel, cancelId: 'tf_cancel', saveId: 'tf_footerSave', disabled: titleEmpty })}
</div>`;
}

export function renderOfflineBanner(message) {
  return `<div class="offline-banner" role="status" aria-live="polite">
    <span class="offline-banner__dot"></span>
    <span class="offline-banner__text">${esc(message)}</span>
  </div>`;
}

// ── Calendar Customize section (C14) ──────────────────────────────────────
// Device-local prefs, shared with calendar.html's `dr-cal-prefs` localStorage.
// Shown when currentPage === 'calendar'. Bind via bindCalendarCustomizeSection.
function readCalPrefsLS() {
  try { return JSON.parse(localStorage.getItem('dr-cal-prefs') || '{}'); } catch { return {}; }
}
function writeCalPrefsLS(patch) {
  try { localStorage.setItem('dr-cal-prefs', JSON.stringify({ ...readCalPrefsLS(), ...patch })); } catch { /* blocked */ }
}
function renderCalendarCustomizeSection() {
  const prefs = readCalPrefsLS();
  const showTasks = prefs.showTasks !== false; // default on
  const defView = prefs.defaultView || '';
  const views = [['', 'Last used'], ['agenda', 'Agenda'], ['week', 'Week'], ['month', 'Month'], ['day', 'Day']];
  return `<div class="dt-section dt-section--page">
    <label class="form-label">Calendar</label>
    <p class="form-hint mt-xs">Settings that only apply to this page (this device).</p>
    <div class="form-group mt-sm">
      <label class="form-label form-label--sub">Default view</label>
      <div class="dt-themes" id="dt_calDefaultView">
        ${views.map(([v, l]) => `<button class="dt-theme-btn${defView === v ? ' dt-theme-btn--active' : ''}" data-cal-view="${esc(v)}" type="button">${esc(l)}</button>`).join('')}
      </div>
    </div>
    <div class="dt-toggle-row mt-md">
      <span class="dt-toggle-row__label">Show tasks on calendar</span>
      <label class="form-toggle"><input type="checkbox" id="dt_calShowTasks"${showTasks ? ' checked' : ''}><span class="form-toggle__track"></span></label>
    </div>
    <p class="form-hint mt-xs">Off makes it a pure event calendar — tasks still live on the Dashboard.</p>
  </div>`;
}
function bindCalendarCustomizeSection(mountEl, onApply) {
  const refire = () => onApply?.();
  mountEl.querySelector('#dt_calDefaultView')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.dt-theme-btn');
    if (!btn) return;
    mountEl.querySelectorAll('#dt_calDefaultView .dt-theme-btn').forEach(b => b.classList.toggle('dt-theme-btn--active', b === btn));
    writeCalPrefsLS({ defaultView: btn.dataset.calView || '' });
    refire();
  });
  mountEl.querySelector('#dt_calShowTasks')?.addEventListener('change', (e) => {
    writeCalPrefsLS({ showTasks: e.target.checked });
    refire();
  });
}

// initOwnerChips / getSelectedOwners moved to ./dom-helpers.js
// (components.js stays pure — no DOM access)

/**
 * Open the display settings bottom sheet.
 * Three modes, governed by which opts object is passed:
 *   - personOpts:   "My Settings"  — saves to person.theme / person.color / person.prefs
 *   - familyOpts:   "App Defaults" — saves to settings.theme / settings.{textSize,avatarStyle,...}
 *   - neither:      "Device Theme" — legacy device-only theme localStorage override
 *
 * mountEl: DOM element to render into
 * familyTheme: the Firebase settings.theme (used as preset baseline + family-mode current value)
 * onApply: optional callback after settings change (e.g. to re-render page)
 * personOpts: { person, writePerson, displayDefaults }
 * familyOpts: { settings, writeSettings, displayDefaults }
 */
export function openDeviceThemeSheet(mountEl, familyTheme, onApply, personOpts, familyOpts, opts = {}) {
  const currentPage = opts.currentPage || null;
  const presets = getPresets();
  const colorPalette = getColorPalette();
  const richMode = !!personOpts || !!familyOpts;
  // Kid mode: rich-mode shell (header color button) but only Theme is exposed —
  // no text size, avatar style, grouping, or toggles. Kids shouldn't have to
  // discover settings to fix obvious noise; keep the surface tiny.
  const kidMode = !!personOpts?.kidMode;
  const richExtras = richMode && !kidMode;
  const current = loadDeviceTheme();
  // Preset selection: person.theme > family settings.theme > device override > none
  const currentPreset = personOpts
    ? (personOpts.person?.theme?.preset || '')
    : familyOpts
      ? (familyOpts.settings?.theme?.preset || '')
      : (current?.preset || '');
  const currentAccent = personOpts
    ? (personOpts.person.color || '#5b7fd6')
    : familyOpts
      ? (familyOpts.settings?.theme?.accentColor || familyTheme?.accentColor || '#5b7fd6')
      : (current?.accentColor || familyTheme?.accentColor || '#5b7fd6');

  // Resolve display pref values: person.prefs > familyOpts.settings > displayDefaults
  const dispDef = personOpts?.displayDefaults || familyOpts?.displayDefaults || {};
  const dispPref = personOpts?.person?.prefs || familyOpts?.settings || {};
  const resolveDisp = (key, defaultOn) => {
    if (dispPref[key] !== undefined && dispPref[key] !== null) return !!dispPref[key];
    if (key in dispDef) return defaultOn ? dispDef[key] !== false : !!dispDef[key];
    return defaultOn;
  };

  const personTextSize = dispPref.textSize || dispDef.textSize || 'default';
  const currentAvatarStyle = dispPref.avatarStyle || dispDef.avatarStyle || 'tab';
  const currentTaskGrouping = normalizeTaskGrouping(dispPref.taskGrouping || dispDef.taskGrouping);
  // Nudge applies to any grouped layout (Grouped or Focus) — both put owner color
  // adjacent to a person header, where bold avatar styles get redundant.
  const sectionsNudgeVisible = (currentTaskGrouping === 'grouped' || currentTaskGrouping === 'focus') && (currentAvatarStyle === 'tab' || currentAvatarStyle === 'circle');
  const avatarStyleLabels = { tab: 'Tab', circle: 'Circle', edge: 'Edge', 'edge-initial': 'Edge+I', hidden: 'Hidden' };
  const avatarPreviewHtml = (style) => {
    const inner = {
      tab:            `<div class="av-pre-tab">J</div><div class="av-pre-line"></div>`,
      circle:         `<div class="av-pre-circle">J</div><div class="av-pre-line"></div>`,
      edge:           `<div class="av-pre-edge"></div><div class="av-pre-line"></div>`,
      'edge-initial': `<div class="av-pre-edge"></div><span class="av-pre-edge-i">J</span><div class="av-pre-line"></div>`,
      hidden:         `<div class="av-pre-line av-pre-line--wide"></div>`,
    };
    return `<div class="av-preview">${inner[style] || inner.tab}</div>`;
  };

  const sheetTitle = familyOpts ? 'App Defaults' : 'Customize';
  // In person mode, the header shows the live avatar (tap to edit). In family/device modes
  // it stays a flat color picker since there's no person to embody.
  const headerHtml = personOpts
    ? `<div class="dt-sheet-header"><h3 class="admin-form__title">${esc(sheetTitle)}</h3>
        <button class="dt-avatar-trigger" id="dt_avatarBtn" type="button" title="Edit avatar">
          <span id="dt_avatarPreview">${renderPersonAvatar({ name: personOpts.person?.name, color: currentAccent, initials: personOpts.person?.initials, avatarUrl: personOpts.person?.avatarUrl }, { size: 'md' })}</span>
        </button></div>`
    : richMode
      ? `<div class="dt-sheet-header"><h3 class="admin-form__title">${esc(sheetTitle)}</h3>${renderColorButton(currentAccent, 'dt_accentPicker')}</div>`
      : `<h3 class="admin-form__title">${esc(sheetTitle)}</h3>`;
  const html = renderBottomSheet(`<div class="task-detail-sheet">
    ${headerHtml}
    <div class="dt-section">
      <label class="form-label">Theme</label>
      <div class="dt-themes">
        <button class="dt-theme-btn dt-theme-btn--sw${!currentPreset ? ' dt-theme-btn--active' : ''}" data-preset="" type="button">
          <span class="dt-theme-sw dt-theme-sw--auto"><span class="dt-theme-sw__dot" style="background:${esc(currentAccent)}"></span></span>
          <span class="dt-theme-btn__lbl">Family Default</span>
        </button>
        ${presets.map(p => {
          const sw = p.swatch;
          // Vivid themes tint the task rows with the accent — show that in the preview (D2/D12).
          const row = p.coloredCells ? `color-mix(in srgb, ${currentAccent} 32%, ${sw.surface})` : sw.surface2;
          return `<button class="dt-theme-btn dt-theme-btn--sw${currentPreset === p.key ? ' dt-theme-btn--active' : ''}" data-preset="${esc(p.key)}" type="button">
          <span class="dt-theme-sw" style="background:${esc(sw.bg)};border-color:${esc(sw.border)}">
            <span class="dt-theme-sw__card" style="background:${esc(sw.surface)};border-color:${esc(sw.border)}">
              <span class="dt-theme-sw__row" style="background:${row}"><span class="dt-theme-sw__dot" style="background:${esc(currentAccent)}"></span></span>
              <span class="dt-theme-sw__row" style="background:${row}"></span>
            </span>
          </span>
          <span class="dt-theme-btn__lbl">${esc(p.label)}</span>
        </button>`;
        }).join('')}
      </div>
      ${!richMode ? `
      <div class="form-group mt-sm">
        <label class="form-label">Accent Color</label>
        ${renderColorButton(currentAccent, 'dt_accentPicker')}
      </div>` : ''}
      ${richExtras ? `
      <div class="form-group mt-sm">
        <label class="form-label">Text Size</label>
        <div class="segmented-control" id="dt_textSize">
          <button type="button" class="segmented-btn${personTextSize === 'small'   ? ' segmented-btn--active' : ''}" data-size="small">Small</button>
          <button type="button" class="segmented-btn${personTextSize === 'default' ? ' segmented-btn--active' : ''}" data-size="default">Default</button>
          <button type="button" class="segmented-btn${personTextSize === 'large'   ? ' segmented-btn--active' : ''}" data-size="large">Large</button>
        </div>
      </div>` : ''}
    </div>
    ${richExtras && currentPage === 'home' ? `
    <div class="dt-section dt-section--page">
      <label class="form-label">Home</label>
      <p class="form-hint mt-xs">Settings that only apply to this page.</p>

      <details class="dt-collapsible dt-collapsible--nested" open>
        <summary class="dt-collapsible__summary">
          <span class="form-label form-label--sub">Task cards</span>
          <svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </summary>
        <div class="av-picker" id="dt_avatarStyle">
          ${['tab','circle','edge','edge-initial','hidden'].map(style => `<button type="button" class="av-card${currentAvatarStyle === style ? ' av-card--active' : ''}" data-style="${style}">${avatarPreviewHtml(style)}<span class="av-label">${avatarStyleLabels[style]}</span></button>`).join('')}
        </div>
        <p class="form-hint mt-xs" id="dt_sectionsNudge"${sectionsNudgeVisible ? '' : ' style="display:none"'}>Tip: Edge or Hidden works great with Grouped/Focus modes.</p>
      </details>

      <details class="dt-collapsible dt-collapsible--nested" open>
        <summary class="dt-collapsible__summary">
          <span class="form-label form-label--sub">Grouping</span>
          <svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </summary>
        <div class="segmented-control" id="dt_taskGrouping">
          <button type="button" class="segmented-btn${currentTaskGrouping === 'minimal' ? ' segmented-btn--active' : ''}" data-grouping="minimal">Minimal</button>
          <button type="button" class="segmented-btn${currentTaskGrouping === 'grouped' ? ' segmented-btn--active' : ''}" data-grouping="grouped">Grouped</button>
          <button type="button" class="segmented-btn${currentTaskGrouping === 'focus'   ? ' segmented-btn--active' : ''}" data-grouping="focus">Focus</button>
        </div>
        <p class="form-hint mt-xs">Grouped = per-person, with each person's Completed at the end. Focus = per-person, with one shared Completed at the bottom.</p>
      </details>

      <details class="dt-collapsible dt-collapsible--nested" open>
        <summary class="dt-collapsible__summary">
          <span class="form-label form-label--sub">Show on task cards</span>
          <svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </summary>
        <div class="dt-toggle-row">
          <span class="dt-toggle-row__label">AM/PM icons</span>
          <label class="form-toggle"><input type="checkbox" id="dt_showTodIcons"${resolveDisp('showTodIcons', true) ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
        <div class="dt-toggle-row">
          <span class="dt-toggle-row__label">Estimated duration</span>
          <label class="form-toggle"><input type="checkbox" id="dt_showDuration"${resolveDisp('showDuration', true) ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
        <div class="dt-toggle-row">
          <span class="dt-toggle-row__label">Point value</span>
          <label class="form-toggle"><input type="checkbox" id="dt_showPoints"${resolveDisp('showPoints', false) ? ' checked' : ''}><span class="form-toggle__track"></span></label>
        </div>
      </details>
    </div>` : ''}
    ${!familyOpts && currentPage === 'kitchen' ? renderKitchenCustomizeSection(personOpts) : ''}
    ${!familyOpts && currentPage === 'rewards' ? renderRewardsCustomizeSection(personOpts) : ''}
    ${!familyOpts && currentPage === 'scoreboard' ? renderScoreboardCustomizeSection(personOpts) : ''}
    ${!familyOpts && currentPage === 'calendar' ? renderCalendarCustomizeSection() : ''}
    ${richExtras && personOpts ? `
      <details class="dt-section dt-collapsible">
        <summary class="dt-collapsible__summary">
          <span class="form-label">Notifications</span>
          <svg class="dt-collapsible__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </summary>
        <div id="notifMount" data-person-id="${personOpts.person.id}"></div>
      </details>
    ` : ''}
    ${!familyOpts ? renderNavTabsSection(personOpts) : ''}
    <div class="admin-form__actions mt-md">
      <button class="btn btn--secondary" id="dtClose" type="button">Done</button>
    </div>
  </div>`);

  mountEl.innerHTML = html;
  applyDataColors(mountEl);

  // Universal nav-buttons editor + page-specific section bindings.
  bindNavTabsSection(mountEl, personOpts, onApply, currentPage);
  if (currentPage === 'kitchen') bindKitchenCustomizeSection(mountEl, personOpts, onApply);
  if (currentPage === 'rewards') bindRewardsCustomizeSection(mountEl, personOpts, onApply);
  if (currentPage === 'scoreboard') bindScoreboardCustomizeSection(mountEl, personOpts, onApply);
  if (currentPage === 'calendar') bindCalendarCustomizeSection(mountEl, onApply);

  requestAnimationFrame(() => {
    const overlay = document.getElementById('bottomSheet');
    if (overlay) overlay.classList.add('active');
  });

  let activePreset = currentPreset;
  let activeAccent = currentAccent;

  function applyAndSave() {
    const themeConfig = activePreset
      ? (() => {
          // Stale stored preset key (renamed/removed preset) must not crash
          // every theme tap — fall back to the first available preset.
          const info = presets.find(p => p.key === activePreset) || presets[0] || { mode: 'light', key: 'light-warm' };
          return { mode: info.mode, preset: info.key === activePreset ? activePreset : info.key, accentColor: activeAccent };
        })()
      : null;

    // Mutate the in-memory target + apply theme synchronously (instant visual feedback);
    // persist to Firebase in the background so the click feels snappy.
    let persistPromise = Promise.resolve();
    if (personOpts) {
      personOpts.person.theme = themeConfig;
      const { id, ...data } = personOpts.person;
      persistPromise = personOpts.writePerson(id, data);
      applyTheme(themeConfig || familyTheme || defaultThemeConfig());
    } else if (familyOpts) {
      familyOpts.settings.theme = themeConfig;
      persistPromise = familyOpts.writeSettings(familyOpts.settings);
      applyTheme(themeConfig || defaultThemeConfig());
    } else {
      saveDeviceTheme(themeConfig);
      applyTheme(themeConfig || familyTheme || defaultThemeConfig());
    }
    if (onApply) onApply();
    persistOrLog(persistPromise);
  }

  // Theme buttons
  mountEl.querySelectorAll('.dt-theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      mountEl.querySelectorAll('.dt-theme-btn').forEach(b => b.classList.remove('dt-theme-btn--active'));
      btn.classList.add('dt-theme-btn--active');
      activePreset = btn.dataset.preset;
      applyAndSave();
    });
  });

  // Accent color button — family/device modes only. In person mode, the avatar
  // trigger replaces it (color is one of three things the avatar owns now).
  initColorButton(mountEl.querySelector('#dt_accentPicker')?.closest('.cpick-wrap'), async (color) => {
    activeAccent = color;
    if (personOpts) personOpts.person.color = color;
    applyAndSave();
  });

  // Person mode: avatar trigger → openAvatarEditor → mirror changes onto the
  // person record and trigger applyAndSave on each tweak (live).
  if (personOpts) {
    const refreshDtAvatar = () => {
      const slot = mountEl.querySelector('#dt_avatarPreview');
      if (!slot) return;
      slot.innerHTML = renderPersonAvatar({
        name: personOpts.person.name,
        color: activeAccent,
        initials: personOpts.person.initials,
        avatarUrl: personOpts.person.avatarUrl,
      }, { size: 'md' });
      applyDataColors(slot);
    };
    mountEl.querySelector('#dt_avatarBtn')?.addEventListener('click', () => {
      openAvatarEditor({
        initialColor: activeAccent,
        initialInitials: personOpts.person.initials || '',
        initialAvatarUrl: personOpts.person.avatarUrl || '',
        name: personOpts.person.name || '',
        onChange: ({ color, initials, photo }) => {
          if (color !== undefined) {
            activeAccent = color;
            personOpts.person.color = color;
          }
          if (initials !== undefined) personOpts.person.initials = initials || null;
          if (photo !== undefined) personOpts.person.avatarUrl = photo || null;
          refreshDtAvatar();
          applyAndSave();
        },
      });
    });
  }

  // Apply a pref change in two phases so the UI can re-render instantly:
  //   1. Mutate the in-memory object (synchronous) — the dashboard's `settings`
  //      / `linkedPerson` references the same object, so the next render() sees
  //      the new value immediately.
  //   2. Persist to Firebase (async) — runs in background, errors logged.
  function savePref(key, value) {
    if (personOpts) {
      if (!personOpts.person.prefs) personOpts.person.prefs = {};
      personOpts.person.prefs[key] = value;
      const { id, ...data } = personOpts.person;
      return personOpts.writePerson(id, data);
    } else if (familyOpts) {
      familyOpts.settings[key] = value;
      return familyOpts.writeSettings(familyOpts.settings);
    }
    return Promise.resolve();
  }
  const persistOrLog = (p) => p?.catch?.(err => console.error('Save failed', err));

  // Re-apply task display prefs after a toggle change
  function reapplyDisplayPrefs() {
    if (personOpts) {
      applyTaskDisplayPrefs(personOpts.displayDefaults, personOpts.person.prefs);
    } else if (familyOpts) {
      applyTaskDisplayPrefs(familyOpts.settings);
    }
  }

  // Text size segmented control (rich mode, hidden in kidMode)
  if (richExtras) {
    mountEl.querySelector('#dt_textSize')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.segmented-btn');
      if (!btn) return;
      const size = btn.dataset.size;
      mountEl.querySelectorAll('#dt_textSize .segmented-btn').forEach(b => b.classList.toggle('segmented-btn--active', b === btn));
      persistOrLog(savePref('textSize', size));
      applyTextSize(size);
      if (onApply) onApply();
    });
  }

  // Display pref toggles + selectors (rich mode, hidden in kidMode)
  if (richExtras) {
    const updateSectionsNudge = () => {
      const nudge = mountEl.querySelector('#dt_sectionsNudge');
      if (!nudge) return;
      const style    = mountEl.querySelector('#dt_avatarStyle .av-card--active')?.dataset.style || 'tab';
      const grouping = mountEl.querySelector('#dt_taskGrouping .segmented-btn--active')?.dataset.grouping || 'grouped';
      nudge.style.display = ((grouping === 'grouped' || grouping === 'focus') && (style === 'tab' || style === 'circle')) ? '' : 'none';
    };

    // Avatar style picker
    mountEl.querySelector('#dt_avatarStyle')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.av-card');
      if (!btn) return;
      mountEl.querySelectorAll('#dt_avatarStyle .av-card').forEach(b => b.classList.toggle('av-card--active', b === btn));
      persistOrLog(savePref('avatarStyle', btn.dataset.style));
      updateSectionsNudge();
      if (onApply) onApply();
    });

    // Task grouping segmented control
    mountEl.querySelector('#dt_taskGrouping')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.segmented-btn');
      if (!btn) return;
      mountEl.querySelectorAll('#dt_taskGrouping .segmented-btn').forEach(b => b.classList.toggle('segmented-btn--active', b === btn));
      persistOrLog(savePref('taskGrouping', btn.dataset.grouping));
      updateSectionsNudge();
      if (onApply) onApply();
    });

    // Boolean display pref toggles
    const dispKeys = [
      ['dt_showTodIcons',  'showTodIcons'],
      ['dt_showDuration',  'showDuration'],
      ['dt_showPoints',    'showPoints'],
    ];
    for (const [elId, key] of dispKeys) {
      mountEl.querySelector(`#${elId}`)?.addEventListener('change', (e) => {
        persistOrLog(savePref(key, e.target.checked));
        reapplyDisplayPrefs();
        if (onApply) onApply();
      });
    }
  }

  // Notifications section — async init (no-op if not in person mode)
  const notifMount = mountEl.querySelector('#notifMount');
  if (notifMount && personOpts?.person?.id) {
    import('./push-ui.js').then(m => m.mountNotificationsSection(notifMount, personOpts));
  }

  // Close
  function closeSheet() {
    const overlay = document.getElementById('bottomSheet');
    if (overlay) {
      overlay.classList.remove('active');
      setTimeout(() => { mountEl.innerHTML = ''; }, 300);
    } else {
      mountEl.innerHTML = '';
    }
  }

  const overlay = document.getElementById('bottomSheet');
  overlay?.addEventListener('click', (e) => { if (e.target === overlay) closeSheet(); });
  document.getElementById('dtClose')?.addEventListener('click', closeSheet);
}

/**
 * Generic loading skeleton dispatcher.
 * variant: 'dashboard' | 'list' | 'card-grid'
 * Falls back to 'dashboard' for unknown variants.
 */
export function renderSkeleton(variant = 'dashboard') {
  if (variant === 'list') {
    const row = `<div class="skeleton-list-row">
      <div class="skeleton skeleton-list-row__icon"></div>
      <div class="skeleton-list-row__bars">
        <div class="skeleton skeleton-list-row__bar skeleton-list-row__bar--title"></div>
        <div class="skeleton skeleton-list-row__bar skeleton-list-row__bar--meta"></div>
      </div>
      <div class="skeleton skeleton-list-row__action"></div>
    </div>`;
    return `<div>${row}${row}${row}${row}${row}</div>`;
  }
  if (variant === 'card-grid') {
    const card = `<div class="skeleton-card-block">
      <div class="skeleton skeleton-card-block__icon"></div>
      <div class="skeleton skeleton-card-block__bar skeleton-card-block__bar--title"></div>
      <div class="skeleton skeleton-card-block__bar skeleton-card-block__bar--sub"></div>
      <div class="skeleton skeleton-card-block__btn"></div>
    </div>`;
    return `<div>${card}${card}${card}</div>`;
  }
  return renderDashboardSkeleton();
}

/**
 * Dashboard loading skeleton — card-shaped placeholders matching the
 * populated layout. Used during first paint before Firebase resolves
 * (typically <500ms in cached + fresh cases). Replaces the inline
 * spinner per spec 2026-04-25 §3.7 + §5.18.
 */
export function renderDashboardSkeleton() {
  const row = `<div class="skeleton-card-row">
    <div class="skeleton skeleton-card-row__avatar"></div>
    <div class="skeleton-card-row__bars">
      <div class="skeleton skeleton-card-row__bar skeleton-card-row__bar--title"></div>
      <div class="skeleton skeleton-card-row__bar skeleton-card-row__bar--meta"></div>
    </div>
    <div class="skeleton skeleton-card-row__check"></div>
  </div>`;
  return `<section class="section">
    <div class="skeleton-section-head">
      <div class="skeleton skeleton-section-head__title"></div>
      <div class="skeleton skeleton-section-head__chip"></div>
    </div>
    ${row}${row}${row}${row}
  </section>`;
}

/**
 * Initialize the offline/online banner and connection dot.
 * Creates a mount element, subscribes to connection changes, and auto-hides banners.
 *
 * @param {Function} onConnectionChange - Firebase connection listener function
 * @param {object} options - { showConnectionDot: boolean } — dot updates the header
 * @returns {Function} unsubscribe function
 */
export function initOfflineBanner(onConnectionChange, options = {}) {
  const { showConnectionDot = true } = options;
  const mount = document.createElement('div');
  mount.id = 'offlineBannerMount';
  document.body.appendChild(mount);

  let timer = null;

  return onConnectionChange((connected) => {
    if (showConnectionDot) {
      const existing = document.querySelector('.connection-dot');
      const dotHtml = renderConnectionStatus(connected);
      if (existing) existing.outerHTML = dotHtml;
      else document.querySelector('.app-header__actions')?.insertAdjacentHTML('afterbegin', dotHtml);
    }

    if (timer) clearTimeout(timer);
    if (!connected) {
      mount.innerHTML = renderOfflineBanner('Working offline — changes will sync');
      timer = setTimeout(() => { mount.innerHTML = ''; }, 3000);
    } else {
      mount.innerHTML = '';
    }
  });
}

/**
 * Render the notification bell dropdown content for parents.
 */
export function renderBellDropdown({ pendingRequests = [], recentActivity = [], rewards = {}, people = [], kidBankSummary = [] }) {
  const personName = (id) => {
    const p = people.find(p => p.id === id);
    return p ? esc(p.name) : 'Unknown';
  };

  const hasItems = pendingRequests.length > 0 || recentActivity.length > 0;
  let html = `<div class="bell-dropdown">
    <div class="bell-dropdown__header">
      <span class="bell-dropdown__title">Notifications</span>
      <div class="bell-dropdown__actions">
        <button class="btn btn--xs btn--ghost" id="bellSendMessage" type="button">Message</button>
        <button class="btn btn--xs btn--ghost" id="bellBonusDay" type="button">Bonus</button>
        ${hasItems ? `<button class="btn btn--xs btn--ghost bell-clear-btn" id="bellClearAll" type="button">Clear</button>` : ''}
      </div>
    </div>`;

  if (pendingRequests.length === 0 && recentActivity.length === 0) {
    html += `<div class="bell-dropdown__empty">No notifications</div>`;
  }

  for (const req of pendingRequests) {
    const reward = rewards[req.rewardId] || {};
    const archived = reward.status === 'archived' ? ' (Archived)' : '';
    const isUseRequest = req.type === 'use-request';
    const label = isUseRequest
      ? `${personName(req.personId)} wants to use ${esc(req.rewardName || reward.name || 'a reward')}`
      : `${personName(req.personId)} wants ${esc(reward.name || 'a reward')}${archived}`;
    const subtitle = isUseRequest
      ? 'From their saved rewards'
      : `${Math.abs(req.amount)} pts${req.balance == null ? '' : ` &middot; Has ${req.balance.toLocaleString()} pts`}`;
    const approveClass = isUseRequest ? 'bell-approve-use' : 'bell-approve';
    const denyClass = isUseRequest ? 'bell-deny-use' : 'bell-deny';
    html += `<div class="bell-dropdown__item bell-dropdown__item--pending" data-msg-id="${esc(req.id)}" data-person-id="${esc(req.personId)}">
      <span class="bell-dropdown__icon">${esc(isUseRequest ? (req.rewardIcon || reward.icon || '🎁') : (reward.icon || '🎁'))}</span>
      <div class="bell-dropdown__body">
        <div class="bell-dropdown__item-title">${label}</div>
        <div class="bell-dropdown__item-subtitle">${subtitle}</div>
        <div class="bell-dropdown__item-actions">
          <button class="btn btn--sm btn--primary ${approveClass}" data-msg-id="${esc(req.id)}" data-person-id="${esc(req.personId)}" type="button">Approve</button>
          <button class="btn btn--sm btn--ghost ${denyClass}" data-msg-id="${esc(req.id)}" data-person-id="${esc(req.personId)}" type="button">Deny</button>
        </div>
      </div>
    </div>`;
  }

  for (const item of recentActivity.slice(0, 20)) {
    // SVG icons via historyTypeIcon — it was converted to SVG for exactly
    // this "no emoji in chrome" rule; the bell list had kept its emoji copy.
    const icon = historyTypeIcon(item.type);
    const canRevoke = item.type === 'fyi' && item.bankTokenId;
    html += `<div class="bell-dropdown__item">
      <span class="bell-dropdown__icon">${icon}</span>
      <div class="bell-dropdown__body">
        <div class="bell-dropdown__item-title">${esc(item.title)}</div>
        <div class="bell-dropdown__item-subtitle">${personName(item.personId)} &middot; ${item.amount > 0 ? '+' : ''}${item.amount} pts</div>
        ${canRevoke ? `<div class="bell-dropdown__item-actions">
          <button class="btn btn--sm btn--ghost bell-revoke" data-msg-id="${esc(item.id)}" data-person-id="${esc(item.personId)}" type="button">Revoke</button>
        </div>` : ''}
      </div>
    </div>`;
  }

  // Kids' bank summary — shows active saved tokens per child
  if (kidBankSummary.length > 0) {
    html += `<div class="bell-dropdown__section-head">Kids' Banks</div>`;
    for (const kid of kidBankSummary) {
      if (kid.activeCount === 0) continue;
      const names = kid.tokens.map(t => esc(t.rewardName || 'Reward')).join(', ');
      html += `<div class="bell-dropdown__item bell-dropdown__item--bank">
        <span class="bell-dropdown__icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/></svg></span>
        <div class="bell-dropdown__body">
          <div class="bell-dropdown__item-title">${esc(kid.name)} &middot; ${kid.activeCount} saved</div>
          <div class="bell-dropdown__item-subtitle">${names}</div>
        </div>
      </div>`;
    }
  }

  html += `</div>`;
  return html;
}

const POSITIVE_TEMPLATES = [
  'Awesome Job!', 'Super Star', 'Great Teamwork', 'Above & Beyond',
  'So Proud of You', 'Way to Go!', 'Amazing Effort', 'Kindness Award',
  'Helping Hand', 'You Crushed It!', 'Keep It Up!', 'Big Improvement'
];

const NEGATIVE_TEMPLATES = [
  'Room Check', 'Reminder Needed', "Let's Do Better", 'Responsibility Check',
  'Try Again Tomorrow', 'Needs Attention', 'Not Your Best', 'We Talked About This'
];

/**
 * Render the send message bottom sheet.
 * @param {Array} people - people array
 * @param {string|null} preselectedPersonId
 * @param {object} rewards - rewards object (optional, for reward send)
 */
export function renderSendMessageSheet(people, preselectedPersonId = null, rewards = {}) {
  const positiveOpts = POSITIVE_TEMPLATES.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  const negativeOpts = NEGATIVE_TEMPLATES.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  const activeRewards = Object.entries(rewards)
    .filter(([, r]) => r.status !== 'archived')
    .sort((a, b) => (a[1].name || '').localeCompare(b[1].name || ''));
  const rewardOpts = activeRewards.map(([id, r]) =>
    `<option value="${esc(id)}">${esc(r.icon || '🎁')} ${esc(r.name)} (${r.pointCost ?? 0} pts)</option>`
  ).join('');

  return renderBottomSheet(`
    <h3 class="sheet-section-title">Send Message</h3>

    <label class="form-label">To</label>
    <div class="chip-group" id="msg_people">
      ${people.map(p => {
        const selected = p.id === preselectedPersonId;
        return `<button class="chip chip--selectable${selected ? ' chip--active' : ''}" data-person-id="${p.id}" data-person-color="${p.color}" type="button">${esc(p.name)}</button>`;
      }).join('')}
    </div>

    <label class="form-label sheet-label--spaced">Type</label>
    <div class="segmented-control msg-type-toggle">
      <button class="segmented-btn msg-type-btn msg-type-btn--active" data-type="bonus" type="button">+ Bonus</button>
      <button class="segmented-btn msg-type-btn" data-type="deduction" type="button">− Deduction</button>
    </div>

    <label class="form-label sheet-label--spaced">Title</label>
    <input type="text" id="msg_customTitle" class="form-input" placeholder="Enter message title" autocomplete="off">
    <select class="form-input mt-xs" id="msg_templateSelect">
      <option value="">— Or pick a template —</option>
      ${positiveOpts}
    </select>

    <label class="form-label sheet-label--spaced">Personal note (optional)</label>
    <textarea id="msg_body" class="form-input" rows="2" placeholder="Great job helping your sister!"></textarea>

    <label class="form-label sheet-label--spaced">Points</label>
    <input type="number" id="msg_points" class="form-input input--narrow" value="25" min="0">

    ${activeRewards.length > 0 ? `
    <label class="form-label sheet-label--spaced">Reward (optional)</label>
    <select class="form-input" id="msg_rewardSelect">
      <option value="">None</option>
      ${rewardOpts}
    </select>` : ''}

    <div class="ef2-footer">
      <button class="btn btn--secondary" id="msg_cancel" type="button">Cancel</button>
      <button class="btn btn--primary" id="msg_send" type="button" disabled>Send</button>
    </div>
  `);
}

/**
 * Bind event listeners for the send message sheet.
 */
export function bindSendMessageSheet(mount, writeMessageFn, approverName, writeBankTokenFn, getRewardsFn) {
  const approver = approverName || 'Parent';
  const sheet = mount.querySelector('.bottom-sheet');
  if (!sheet) return;

  let msgType = 'bonus';

  // Person chips
  for (const chip of sheet.querySelectorAll('#msg_people .chip--selectable')) {
    chip.addEventListener('click', () => chip.classList.toggle('chip--active'));
  }

  // Type toggle — swap template options and default points
  for (const btn of sheet.querySelectorAll('.msg-type-btn')) {
    btn.addEventListener('click', () => {
      sheet.querySelectorAll('.msg-type-btn').forEach(b => b.classList.remove('msg-type-btn--active'));
      btn.classList.add('msg-type-btn--active');
      msgType = btn.dataset.type;
      const sel = sheet.querySelector('#msg_templateSelect');
      if (sel) {
        const templates = msgType === 'bonus' ? POSITIVE_TEMPLATES : NEGATIVE_TEMPLATES;
        sel.innerHTML = `<option value="">— Or pick a template —</option>` +
          templates.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
        sel.value = '';
      }
      sheet.querySelector('#msg_points').value = msgType === 'bonus' ? 25 : 15;
    });
  }

  // Title input → enable/disable Send button.
  const sendBtn = sheet.querySelector('#msg_send');
  sheet.querySelector('#msg_customTitle')?.addEventListener('input', (e) => {
    if (sendBtn) sendBtn.disabled = !e.target.value.trim();
  });

  // Template select → populate title input + sync Send disabled state.
  sheet.querySelector('#msg_templateSelect')?.addEventListener('change', (e) => {
    if (e.target.value) {
      const titleInput = sheet.querySelector('#msg_customTitle');
      if (titleInput) { titleInput.value = e.target.value; titleInput.focus(); }
      if (sendBtn) sendBtn.disabled = false;
    }
  });

  // Cancel / overlay dismiss
  sheet.querySelector('#msg_cancel')?.addEventListener('click', () => { mount.innerHTML = ''; });
  const overlay = mount.querySelector('.bottom-sheet-overlay');
  overlay?.addEventListener('click', (e) => { if (e.target === overlay) mount.innerHTML = ''; });

  // Send
  sheet.querySelector('#msg_send')?.addEventListener('click', async function () {
    // Double-tap guard — the per-person write loop below is slow enough that
    // a second tap used to duplicate every message and bank token.
    if (this.disabled) return;
    const sendBtn = this;
    sendBtn.disabled = true;
    const reenable = () => { sendBtn.disabled = false; };

    const personIds = [...sheet.querySelectorAll('#msg_people .chip--active')].map(c => c.dataset.personId);
    if (personIds.length === 0) { sheet.querySelector('#msg_people .chip--selectable')?.focus(); reenable(); return; }

    const title = sheet.querySelector('#msg_customTitle')?.value.trim();
    if (!title) { sheet.querySelector('#msg_customTitle')?.focus(); reenable(); return; }

    const points = parseInt(sheet.querySelector('#msg_points')?.value || '0', 10);
    const body = sheet.querySelector('#msg_body')?.value.trim() || null;
    const amount = msgType === 'deduction' ? -(points || 0) : (points || 0);
    const rewardId = sheet.querySelector('#msg_rewardSelect')?.value || null;
    const rewards = getRewardsFn ? getRewardsFn() : {};
    const reward = rewardId ? rewards[rewardId] : null;

    if (amount === 0 && !reward) {
      showToast('Add points or a reward to send.');
      reenable();
      return;
    }

    for (const pid of personIds) {
      if (amount !== 0) {
        await writeMessageFn(pid, {
          type: msgType,
          title,
          body,
          amount,
          rewardId: null,
          entryKey: null,
          seen: false,
          createdAt: firebase.database.ServerValue.TIMESTAMP,
          createdBy: approver
        });
      }
      if (reward && writeBankTokenFn) {
        await writeBankTokenFn(pid, {
          rewardType: reward.rewardType || 'custom',
          rewardId,
          rewardName: reward.name || 'Reward',
          rewardIcon: reward.icon || '🎁',
          acquiredAt: Date.now(),
          used: false,
          usedAt: null,
          targetEntryKey: null
        });
        await writeMessageFn(pid, {
          type: 'redemption-approved',
          title: `${reward.icon || '🎁'} ${reward.name || 'Reward'} sent!`,
          body: null,
          amount: 0,
          rewardId,
          entryKey: null,
          seen: false,
          createdAt: firebase.database.ServerValue.TIMESTAMP,
          createdBy: approver
        });
      }
    }

    mount.innerHTML = '';
    showToast('Message sent!');
  });
}

export function renderBonusDaySheet(people, todayDate) {
  const today = todayDate || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  return renderBottomSheet(`
    <h3 class="sheet-section-title">Bonus Day</h3>

    <label class="form-label">Who</label>
    <div class="chip-group" id="bd_people">
      <button class="chip chip--selectable chip--active" data-person-id="everyone" type="button">Everyone</button>
      ${people.map(p =>
        `<button class="chip chip--selectable" data-person-id="${p.id}" data-person-color="${p.color}" type="button">${esc(p.name)}</button>`
      ).join('')}
    </div>

    <label class="form-label sheet-label--spaced">Date</label>
    <div class="fs-date-wrap">
      <button type="button" class="fs-date-btn" id="bd_dateBtn">
        <span id="bd_dateLabel">${esc(formatDateShort(today))}</span>
      </button>
      <input type="date" id="bd_date" class="fs-date-hidden" value="${today}">
    </div>

    <label class="form-label sheet-label--spaced">Multiplier</label>
    <div class="segmented-control" id="bd_mult">
      <button type="button" class="segmented-btn segmented-btn--active" data-value="2">2x</button>
      <button type="button" class="segmented-btn" data-value="3">3x</button>
    </div>

    <label class="form-label sheet-label--spaced">Note (optional)</label>
    <input type="text" id="bd_note" class="form-input" placeholder="Happy Birthday!">

    <div class="ef2-footer">
      <button class="btn btn--secondary" id="bd_cancel" type="button">Cancel</button>
      <button class="btn btn--primary" id="bd_save" type="button">Set Bonus Day</button>
    </div>
  `);
}

/**
 * Show a polished in-app confirmation/alert modal. Replaces browser confirm()/alert().
 * Returns a Promise<boolean> — true if confirmed, false if cancelled.
 */
export function showConfirm({ title, message = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, alert: isAlert = false, inputPlaceholder = '' } = {}) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `<div class="confirm-modal__card">
      <div class="confirm-modal__title" id="confirmModalTitle">${escapeHtml(title)}</div>
      ${message ? `<div class="confirm-modal__message">${escapeHtml(message)}</div>` : ''}
      ${inputPlaceholder ? `<textarea class="confirm-modal__input" placeholder="${escapeHtml(inputPlaceholder)}" rows="2"></textarea>` : ''}
      <div class="confirm-modal__actions">
        ${!isAlert ? `<button class="btn btn--secondary confirm-modal__cancel" type="button">${escapeHtml(cancelLabel)}</button>` : ''}
        <button class="btn ${danger ? 'btn--danger' : 'btn--primary'} confirm-modal__ok" type="button">${escapeHtml(confirmLabel)}</button>
      </div>
    </div>`;
    overlay.setAttribute('aria-labelledby', 'confirmModalTitle');

    const okBtn = overlay.querySelector('.confirm-modal__ok');
    const cancelBtn = overlay.querySelector('.confirm-modal__cancel');
    const inputEl = overlay.querySelector('.confirm-modal__input');

    function close(confirmed) {
      document.removeEventListener('keydown', keyHandler);
      overlay.classList.remove('confirm-modal--active');
      const result = !confirmed ? false : inputPlaceholder ? { confirmed: true, value: inputEl?.value.trim() || '' } : true;
      setTimeout(() => { overlay.remove(); resolve(result); }, 200);
    }

    okBtn.addEventListener('click', () => close(true));
    cancelBtn?.addEventListener('click', () => close(false));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(isAlert ? true : false); });

    // Focus trap: Tab cycles between cancel and ok (or stays on ok for alerts)
    function keyHandler(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(isAlert ? true : false); }
      // Enter confirms — unless the user has tabbed to Cancel (Enter must
      // activate the focused button, not force-confirm) or is typing.
      else if (e.key === 'Enter' && document.activeElement !== inputEl && document.activeElement !== cancelBtn) { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') {
        const focusable = [cancelBtn, inputEl, okBtn].filter(Boolean);
        if (focusable.length <= 1) { e.preventDefault(); return; }
        const idx = focusable.indexOf(document.activeElement);
        e.preventDefault();
        focusable[(idx + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length].focus();
      }
    }
    document.addEventListener('keydown', keyHandler);

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.classList.add('confirm-modal--active');
      // Always focus the OK button — focusing the optional reason textarea
      // pops the phone keyboard before the user has chosen to type (§12
      // no-auto-focus rule). The textarea stays one Tab/tap away.
      okBtn.focus();
    });
  });
}

/**
 * Show a brief toast notification at the bottom of the screen.
 */
export function showToast(message, duration = 3000) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

/**
 * Ambient strip — 2-up chip row: Weather + Dinner. Both chips are
 * tappable. Empty-state nudges shown when data is absent (chip still
 * renders, with prompt copy). Caller passes data; component is pure.
 *
 * weather: { tempLabel: '72°', conditionLabel: 'Sunny', glyph: 'sun'|'cloud'|'rain'|'snow'|'fog', isPast?: bool, isFuture?: bool } | null
 * dinner:  { name: 'Spaghetti', source?: 'manual'|'school' } | null
 *
 * Per spec 2026-04-25 §3.3: chip leading icons are SVG glyphs (no emoji
 * in chrome). Meal names may include emoji as user-authored text.
 */
/**
 * Expose a single weather glyph SVG by key. Shared between renderAmbientStrip
 * and dashboard.js tile rendering.
 */
export function getWeatherGlyph(key) {
  return WEATHER_GLYPHS[key] || WEATHER_GLYPHS.cloud;
}

/**
 * Dashboard info tile (Weather, Dinner). Generic card: icon circle + label + value.
 * action: string — data-tile-action value. Makes tile tappable.
 * iconColor: CSS color string applied to --tile-icon-color.
 * empty: bool — dims the value text.
 */
export function renderDashboardTile({ label = '', value = '', sub = '', icon = '', iconColor = '', action = '', empty = false } = {}) {
  const actionAttrs = action ? ` data-tile-action="${esc(action)}"` : '';
  const emptyClass = empty ? ' dashboard-tile--empty' : '';
  const iconStyle = iconColor ? ` style="--tile-icon-color: ${esc(iconColor)}"` : '';
  return `<div class="dashboard-tile${emptyClass}"${actionAttrs}>
    <div class="dashboard-tile__icon"${iconStyle}>${icon}</div>
    <div class="dashboard-tile__content">
      <div class="dashboard-tile__label">${esc(label)}</div>
      <div class="dashboard-tile__value">${value}</div>
      ${sub ? `<div class="dashboard-tile__sub">${sub}</div>` : ''}
    </div>
  </div>`;
}

/**
 * Family progress strip — a row of per-person progress rings for the all-family
 * dashboard glance. Each chip is tappable (filters the dashboard to that person).
 * items: [{ id, name, color, done, total }]
 */
export function renderFamilyProgressStrip(items = [], activePersonId = null) {
  if (!items.length) return '';
  const filtering = !!activePersonId;
  const chips = items.map(it => {
    const pct = it.total > 0 ? Math.round((it.done / it.total) * 100) : 0;
    const initial = (it.name || '?').charAt(0).toUpperCase();
    const isActive = it.id === activePersonId;
    const cls = `fps-chip${isActive ? ' fps-chip--active' : ''}${filtering && !isActive ? ' fps-chip--dim' : ''}`;
    return `<button class="${cls}" type="button" data-fps-person="${esc(it.id)}" aria-pressed="${isActive ? 'true' : 'false'}" style="--person-color: ${esc(it.color || 'var(--accent)')}" aria-label="${esc(it.name)}: ${it.done} of ${it.total} done${isActive ? ' — filtering, tap to show all' : ''}">
      <span class="fps-chip__ring-wrap">
        <svg class="fps-chip__ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle class="fps-chip__track" cx="18" cy="18" r="15.5" pathLength="100"></circle>
          <circle class="fps-chip__arc" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="${pct} 100"></circle>
        </svg>
        <span class="fps-chip__initial">${esc(initial)}</span>
      </span>
      <span class="fps-chip__count">${it.done}/${it.total}</span>
      <span class="fps-chip__name">${esc(it.name)}</span>
    </button>`;
  }).join('');
  return `<div class="family-strip" role="group" aria-label="Family progress">${chips}</div>`;
}

/**
 * Section header — label + optional right-aligned meta + optional action chip.
 * Lighter than renderSectionHead; no divider, no metaHtml raw slot.
 */
export function renderSectionHeader({ label = '', meta = '', action = null } = {}) {
  const actionHtml = action
    ? `<button class="section-header__action" type="button" data-section-action="${esc(action.id || '')}">
        ${esc(action.label)}${action.chevron ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><polyline points="6 9 12 15 18 9"/></svg>` : ''}
      </button>`
    : '';
  return `<div class="section-header">
    <div class="section-header__label">${esc(label)}</div>
    ${meta ? `<div class="section-header__meta">${esc(meta)}</div>` : ''}
    ${actionHtml}
  </div>`;
}

export function renderAmbientStrip({ weather = null, dinner = null } = {}) {
  // Use module-level glyph map (shared with renderWeatherSheet).
  const weatherGlyphs = WEATHER_GLYPHS;
  const utensilsGlyph = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7a3 3 0 0 0 6 0V2M6 9v13M14 2v20M18 2c-2 2-3 4-3 7s1 4 3 4v9"/></svg>';

  // Weather chip
  let weatherValue = '—° · Set location';
  let weatherGlyph = weatherGlyphs.cloud;
  if (weather) {
    if (weather.isPast) weatherValue = 'Past day';
    else if (weather.isFuture) weatherValue = '—° · No forecast yet';
    else {
      weatherValue = `${esc(weather.conditionLabel)} · ${esc(weather.tempLabel)}`;
      weatherGlyph = weatherGlyphs[weather.glyph] || weatherGlyphs.cloud;
    }
  }

  // Dinner chip
  let dinnerValue = 'Not planned';
  if (dinner) dinnerValue = esc(dinner.name);

  return `<div class="ambient-row">
    <button class="ambient-chip" data-chip="weather" type="button">
      <span class="ambient-chip__icon" aria-hidden="true">${weatherGlyph}</span>
      <span class="ambient-chip__body">
        <span class="ambient-chip__label">Weather</span>
        <span class="ambient-chip__value">${weatherValue}</span>
      </span>
    </button>
    <button class="ambient-chip" data-chip="dinner" type="button">
      <span class="ambient-chip__icon" aria-hidden="true">${utensilsGlyph}</span>
      <span class="ambient-chip__body">
        <span class="ambient-chip__label">Dinner</span>
        <span class="ambient-chip__value">${dinnerValue}</span>
      </span>
    </button>
  </div>`;
}

function _glyphToIconCode(glyph) {
  const m = { sun: 'clear', cloud: 'cloudy', rain: 'rain', snow: 'snow', fog: 'fog' };
  return m[glyph] || 'cloudy';
}

function _glyphToLabel(glyph) {
  const m = { sun: 'Clear', cloud: 'Cloudy', rain: 'Rain', snow: 'Snow', fog: 'Foggy' };
  return m[glyph] || 'Cloudy';
}

function _rainDrop(pop, uid) {
  if (!pop || pop <= 0) return '';
  const pct = Math.min(pop, 100) / 100;
  // Raindrop path: viewBox 0 0 12 18, occupies y=1–17 (16 units tall)
  const clipY = (17 - pct * 16).toFixed(1);
  const id = `wfrd-${uid}`;
  const col = 'var(--wf-rain,#42a5f5)';
  const path = 'M6 1 C5 4 1 8 1 12 a5 5 0 0 0 10 0 C11 8 7 4 6 1z';
  const fill = pct > 0
    ? `<path d="${path}" fill="${col}" clip-path="url(#${id})"/>`
    : '';
  const label = pop >= 10 ? `<span class="wf-drop-pct">${pop}%</span>` : '';
  return `<div class="wf-drop-wrap"><svg class="wf-drop-svg" viewBox="0 0 12 18" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="${clipY}" width="12" height="${(pct * 16).toFixed(1)}"/></clipPath></defs><path d="${path}" stroke="${col}" stroke-width="1.2" fill="none" stroke-linejoin="round"/>${fill}</svg>${label}</div>`;
}

/**
 * 5-day weather forecast bottom sheet.
 * days: Array<{ dateKey, high, low, pop?, morningIconCode?, morningLabel?,
 *               afternoonIconCode?, afternoonLabel?, glyph?, sunrise?, sunset? }>
 */
export function renderWeatherSheet(days, today, tomorrow) {
  function dayLabel(dk) {
    if (dk === today) return 'Today';
    return new Date(dk + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
  }
  function shortDate(dk) {
    return new Date(dk + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  if (!days || days.length === 0) {
    return renderBottomSheet(`
      <h3 class="sheet-section-title">Weather</h3>
      <div class="wf-empty">Could not load forecast. Check your connection.</div>
      <div class="sheet-actions">
        <button class="btn btn--ghost btn--sm" id="weatherSheetClose" type="button">Done</button>
      </div>
    `);
  }

  const rowsHtml = days.map(day => {
    if (!day) return '';
    const isToday = day.dateKey === today;
    const uid = day.dateKey.replace(/-/g, '');

    const amCode = day.morningIconCode || _glyphToIconCode(day.morningGlyph || day.glyph);
    const amLabel = day.morningLabel || _glyphToLabel(day.morningGlyph || day.glyph);
    const pmCode = day.afternoonIconCode || _glyphToIconCode(day.afternoonGlyph || day.glyph);
    const pmLabel = day.afternoonLabel || _glyphToLabel(day.afternoonGlyph || day.glyph);

    const sunriseHtml = day.sunrise
      ? `<div class="wf-sun-item wf-sun-item--rise">${WEATHER_ICONS.sunrise}<span class="wf-sun-time">${esc(day.sunrise)}</span></div>` : '';
    const sunsetHtml = day.sunset
      ? `<div class="wf-sun-item wf-sun-item--set">${WEATHER_ICONS.sunset}<span class="wf-sun-time">${esc(day.sunset)}</span></div>` : '';

    return `<div class="wf-row${isToday ? ' wf-row--today' : ''}">
      <div class="wf-col--day">
        <span class="wf-day-name">${esc(dayLabel(day.dateKey))}</span>
        <span class="wf-day-date">${esc(shortDate(day.dateKey))}</span>
      </div>
      <div class="wf-col--precip">${_rainDrop(day.pop ?? 0, uid)}</div>
      <div class="wf-col--conditions">
        <div class="wf-period">
          <span class="wf-period-icon wf-icon--${amCode}" aria-hidden="true">${WEATHER_ICONS[amCode] || WEATHER_ICONS.cloudy}</span>
          <span class="wf-period-label">AM · ${esc(amLabel)}</span>
        </div>
        <div class="wf-period">
          <span class="wf-period-icon wf-icon--${pmCode}" aria-hidden="true">${WEATHER_ICONS[pmCode] || WEATHER_ICONS.cloudy}</span>
          <span class="wf-period-label">PM · ${esc(pmLabel)}</span>
        </div>
      </div>
      <div class="wf-col--temp">
        <span class="wf-temp-current">${esc(day.tempLabel)}</span>
        <div class="wf-temp-range">
          <span class="wf-temp-high">${esc(day.high)}</span>
          <span class="wf-temp-low">${esc(day.low)}</span>
        </div>
      </div>
      <div class="wf-col--sun">
        ${sunriseHtml}${sunsetHtml}
        ${!sunriseHtml && !sunsetHtml ? '<span class="wf-sun-na">—</span>' : ''}
      </div>
    </div>`;
  }).join('');

  return renderBottomSheet(`
    <h3 class="sheet-section-title">Weather</h3>
    <div class="wf-rows">${rowsHtml}</div>
    <div class="sheet-actions">
      <button class="btn btn--ghost btn--sm" id="weatherSheetClose" type="button">Done</button>
    </div>
  `);
}

/**
 * Coming up rail — 7-day forward look. Collapsed by default; expanded
 * shows day-blocks for the next 7 days starting today+1 (today excluded).
 * Days with zero events render zero rows. Spec 2026-04-25 §3.4.
 *
 * Args:
 *   days: Array<{ dateKey, dayLabel: { dow, monthDay }, events: Array<[eventId, event]> }>
 *     Sorted ascending; only days with events.
 *   isExpanded: boolean — current expand state.
 *   summary: string — pre-built summary line ("3 events this week" /
 *     "clear week" / "2 events for Noah this week" / etc.).
 *   filterPersonName: string — used by empty-state copy ("for Noah").
 */
export function renderComingUp({ items = [], expanded = false, summary = '', filterPersonName = '' } = {}) {
  const chevSvg = `<svg class="coming-up__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20"><polyline points="6 9 12 15 18 9"/></svg>`;
  const expandedCls = expanded ? ' is-expanded' : '';

  let bodyHtml = '';
  if (items.length > 0) {
    bodyHtml = items.map(item => `<button class="coming-up__item" data-event-id="${esc(item.eventId || '')}" type="button">
      <div class="coming-up__item-date">${esc(item.dateLabel)}</div>
      <div class="coming-up__item-title">${esc(item.title)}</div>
    </button>`).join('');
  }

  return `<section class="coming-up${expandedCls}">
    <button class="coming-up__header" id="comingUpToggle" data-coming-up-toggle aria-expanded="${expanded ? 'true' : 'false'}" type="button">
      <div class="coming-up__header-text">
        <div class="coming-up__label">Coming up</div>
        <div class="coming-up__summary">${esc(summary)}</div>
      </div>
      ${chevSvg}
    </button>
    <div class="coming-up__body">
      ${bodyHtml}
    </div>
  </section>`;
}

// Internal helper — 24h "07:00" -> "7:00 AM".
function _formatEventTime12h(t24) {
  if (!t24) return '';
  const [hStr, mStr] = t24.split(':');
  const h = parseInt(hStr, 10);
  const m = mStr || '00';
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${period}`;
}

/**
 * Cross-page banner queue mount. Caller passes data getters; helper
 * mounts/refreshes the banner on demand. Pages: scoreboard, tracker
 * (dashboard + calendar already manage their own queues with richer
 * data; those keep their inline implementations).
 *
 * Priority: vacation > freeze > running-activity > offline.
 * Overdue and multiplier are dashboard-scoped data and are deliberately
 * excluded here.
 */
export function initBanner({ getIsOffline = () => false } = {}) {
  const mount = document.getElementById('bannerMount');
  if (!mount) return null;
  const refresh = () => {
    let banner = null;
    if (window.__activeVacation) {
      const v = window.__activeVacation;
      banner = { variant: 'vacation', title: `${v.personName} is away until ${v.endDate}` };
    } else if (window.__scheduleFrozen) {
      banner = { variant: 'freeze', title: 'Schedule frozen' };
    } else if (window.__activeActivitySession) {
      const s = window.__activeActivitySession;
      banner = {
        variant: 'info',
        title: `${s.name} · ${s.elapsed}`,
        action: { label: 'Stop', onClick: () => window.__stopActivitySession?.() }
      };
    } else if (getIsOffline()) {
      banner = { variant: 'info', title: 'Offline', message: 'Changes will sync when you reconnect.' };
    }
    if (!banner) { mount.innerHTML = ''; return; }
    mount.innerHTML = renderBanner(banner.variant, {
      title: banner.title,
      message: banner.message,
      action: banner.action ? { label: banner.action.label } : undefined
    });
    if (banner.action) {
      mount.querySelector('[data-banner-action]')?.addEventListener('click', banner.action.onClick);
    }
  };
  refresh();
  return { refresh };
}

/**
 * Initialize the notification bell on any page.
 * Sets up real-time listener and dropdown toggle.
 */
export function initBell(getPeople, getRewards, onAllMessagesFn, { writeMessageFn, markMessageSeenFn, removeMessageFn, writeBankTokenFn, markBankTokenUsedFn, removeBankTokenFn, readBankFn, writeMultiplierFn, getTodayFn, approverName } = {}) {
  const approver = approverName || 'Parent';
  let bellMessages = {};

  function closeBellDropdown() {
    document.querySelector('.bell-overlay')?.remove();
    document.querySelector('.bell-dropdown')?.remove();
  }

  onAllMessagesFn((allMsgs) => {
    bellMessages = allMsgs || {};
    let count = 0;
    for (const [pid, msgs] of Object.entries(bellMessages)) {
      if (!msgs) continue;
      for (const msg of Object.values(msgs)) {
        if ((msg.type === 'redemption-request' || msg.type === 'use-request' || msg.type === 'fyi') && !msg.seen) count++;
      }
    }
    // v2 header uses a single dot (no count); legacy header keeps the numeric badge.
    const dot = document.getElementById('headerBellDot');
    if (dot) {
      dot.classList.toggle('is-hidden', count === 0);
      if (count > 0) {
        dot.textContent = count > 99 ? '99+' : String(count);
        dot.classList.add('btn-icon__dot--count');
      } else {
        dot.textContent = '';
        dot.classList.remove('btn-icon__dot--count');
      }
      return;
    }
    const bell = document.getElementById('headerBell');
    if (!bell) return;
    const badge = bell.querySelector('.bell__badge');
    if (count > 0) {
      if (badge) { badge.textContent = count > 99 ? '99+' : count; }
      else { bell.insertAdjacentHTML('beforeend', `<span class="bell__badge">${count > 99 ? '99+' : count}</span>`); }
    } else if (badge) {
      badge.remove();
    }
  });

  document.addEventListener('click', async (e) => {
    const bellBtn = e.target.closest('#headerBell');
    if (bellBtn) {
      e.stopPropagation();
      const existing = document.querySelector('.bell-overlay');
      if (existing) {
        closeBellDropdown();
        return;
      }

      const people = getPeople();
      const pendingRequests = [];
      const recentActivity = [];

      for (const [pid, msgs] of Object.entries(bellMessages)) {
        if (!msgs) continue;
        for (const [msgId, msg] of Object.entries(msgs)) {
          if ((msg.type === 'redemption-request' || msg.type === 'use-request') && !msg.seen) {
            pendingRequests.push({ ...msg, id: msgId, personId: pid, balance: null });
          } else if (msg.type !== 'redemption-request' && msg.type !== 'use-request') {
            recentActivity.push({ ...msg, id: msgId, personId: pid });
          }
        }
      }
      recentActivity.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      // What each kid had before asking: open requests are already taken off
      // their balance, so add them back. If the read fails, just leave it out.
      // (Loaded here, not imported at the top, so a device still holding an
      // older firebase.js loses this number instead of the whole page.)
      const buyRequests = pendingRequests.filter(r => r.type === 'redemption-request');
      if (buyRequests.length > 0) {
        try {
          const { readBalance } = await import('./firebase.js');
          await Promise.all([...new Set(buyRequests.map(r => r.personId))].map(async (pid) => {
            const own = buyRequests.filter(r => r.personId === pid);
            const held = own.reduce((sum, r) => sum + Math.abs(r.amount || 0), 0);
            const balance = await readBalance(pid) + held;
            own.forEach(r => { r.balance = balance; });
          }));
        } catch (err) { console.warn('[bell] balance unavailable:', err); }
      }

      // Read all kids' banks in parallel for the summary section
      const kids = people.filter(p => p.role === 'child');
      let kidBankSummary = [];
      if (readBankFn && kids.length > 0) {
        const banks = await Promise.all(kids.map(k => readBankFn(k.id).then(b => ({ id: k.id, name: k.name, bank: b || {} }))));
        kidBankSummary = banks.map(({ id, name, bank }) => ({
          id, name,
          activeCount: Object.values(bank).filter(t => !t.used).length,
          tokens: Object.entries(bank).filter(([, t]) => !t.used).map(([, t]) => t)
        }));
      }

      const bellEl = document.getElementById('headerBell');
      if (!bellEl) return;

      const overlay = document.createElement('div');
      overlay.className = 'bell-overlay';
      overlay.addEventListener('click', closeBellDropdown);
      document.body.appendChild(overlay);

      // Append dropdown to body so it shares the same stacking context as the overlay
      const dropdownContainer = document.createElement('div');
      dropdownContainer.innerHTML = renderBellDropdown({
        pendingRequests,
        recentActivity,
        rewards: getRewards(),
        people,
        kidBankSummary
      });
      const dropdown = dropdownContainer.firstElementChild;
      // Position below the header, centered on mobile
      const header = document.querySelector('.app-header');
      const headerBottom = header ? header.getBoundingClientRect().bottom : 56;
      dropdown.style.position = 'fixed';
      dropdown.style.top = `${headerBottom + 4}px`;
      dropdown.style.left = '16px';
      dropdown.style.right = '16px';
      dropdown.style.width = 'auto';
      document.body.appendChild(dropdown);

      // Wire "Send Message" button
      document.getElementById('bellSendMessage')?.addEventListener('click', () => {
        closeBellDropdown();
        const mount = document.getElementById('taskSheetMount') || document.getElementById('drilldownMount');
        if (!mount) return;
        mount.innerHTML = renderSendMessageSheet(getPeople(), null, getRewards());
        requestAnimationFrame(() => { document.getElementById('bottomSheet')?.classList.add('active'); });
        bindSendMessageSheet(mount, writeMessageFn, approver, writeBankTokenFn, getRewards);
      });

      // Wire "Clear All" button — deletes all messages except unseen FYIs with revoke options
      document.getElementById('bellClearAll')?.addEventListener('click', async () => {
        if (!await showConfirm({ title: 'Clear all notification history?', danger: true })) return;
        const people = getPeople();
        for (const p of people) {
          const msgs = bellMessages[p.id];
          if (!msgs) continue;
          for (const [msgId, msg] of Object.entries(msgs)) {
            // Keep unseen FYIs that have a bank token — parent may still want to revoke
            if (msg.type === 'fyi' && !msg.seen && msg.bankTokenId) continue;
            if (removeMessageFn) await removeMessageFn(p.id, msgId);
            else await markMessageSeenFn(p.id, msgId);
          }
        }
        closeBellDropdown();
      });

      // Wire "Bonus Day" button
      document.getElementById('bellBonusDay')?.addEventListener('click', () => {
        closeBellDropdown();
        const mount = document.getElementById('taskSheetMount') || document.getElementById('drilldownMount');
        if (!mount) return;
        mount.innerHTML = renderBonusDaySheet(getPeople(), getTodayFn?.());
        requestAnimationFrame(() => { document.getElementById('bottomSheet')?.classList.add('active'); });

        // Person chip toggle (exclusive with "Everyone")
        for (const chip of mount.querySelectorAll('#bd_people .chip--selectable')) {
          chip.addEventListener('click', () => {
            if (chip.dataset.personId === 'everyone') {
              mount.querySelectorAll('#bd_people .chip--selectable').forEach(c => c.classList.remove('chip--active'));
              chip.classList.add('chip--active');
            } else {
              mount.querySelector('[data-person-id="everyone"]')?.classList.remove('chip--active');
              chip.classList.toggle('chip--active');
            }
          });
        }

        // Date pill — tap opens custom Monday-first picker; change updates label.
        mount.querySelector('#bd_dateBtn')?.addEventListener('click', () => {
          const input = mount.querySelector('#bd_date');
          if (!input) return;
          openDatePicker({ value: input.value || '', min: input.min || '', onPick: (iso) => { input.value = iso; input.dispatchEvent(new Event('change', { bubbles: true })); } });
        });
        mount.querySelector('#bd_date')?.addEventListener('change', (e) => {
          const label = mount.querySelector('#bd_dateLabel');
          if (label) label.textContent = e.target.value ? formatDateShort(e.target.value) : 'Set date';
        });

        // Multiplier toggle
        for (const btn of mount.querySelectorAll('#bd_mult .segmented-btn')) {
          btn.addEventListener('click', () => {
            mount.querySelectorAll('#bd_mult .segmented-btn').forEach(b => b.classList.remove('segmented-btn--active'));
            btn.classList.add('segmented-btn--active');
          });
        }

        // Save
        mount.querySelector('#bd_save')?.addEventListener('click', async () => {
          const dateKey = mount.querySelector('#bd_date').value;
          const mult = parseInt(mount.querySelector('#bd_mult .segmented-btn--active')?.dataset?.value) || 2;
          const note = mount.querySelector('#bd_note').value.trim() || null;
          const isEveryone = mount.querySelector('[data-person-id="everyone"]')?.classList.contains('chip--active');
          const selectedIds = isEveryone
            ? getPeople().map(p => p.id)
            : [...mount.querySelectorAll('#bd_people .chip--active')].map(c => c.dataset.personId).filter(id => id !== 'everyone');

          if (writeMultiplierFn) {
            for (const pid of selectedIds) {
              await writeMultiplierFn(dateKey, pid, { multiplier: mult, note, createdBy: approver });
            }
          }
          mount.innerHTML = '';
        });

        mount.querySelector('#bd_cancel')?.addEventListener('click', () => { mount.innerHTML = ''; });
        mount.querySelector('.bottom-sheet-overlay')?.addEventListener('click', (e) => {
          if (e.target.classList.contains('bottom-sheet-overlay')) mount.innerHTML = '';
        });
      });

      // Wire approve/deny buttons
      for (const btn of document.querySelectorAll('.bell-approve')) {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          // Double-tap guard: a second tap before the awaits resolve would
          // re-run the whole chain and mint duplicate tokens/messages.
          if (btn.disabled) return;
          btn.disabled = true;
          const personId = btn.dataset.personId;
          const msgId = btn.dataset.msgId;
          const msg = bellMessages[personId]?.[msgId];
          if (!msg) { btn.disabled = false; return; }

          await markMessageSeenFn(personId, msgId);

          const reward = getRewards()[msg.rewardId] || {};
          if (msg.intent === 'use-now') {
            // One approval covers purchase + use — no bank token
            await writeMessageFn(personId, {
              type: 'redemption-approved',
              title: `${reward.name || 'Reward'} approved${approver !== 'Parent' ? ` by ${approver}` : ''}!`,
              body: null,
              amount: 0,
              intent: 'use-now',
              rewardId: msg.rewardId,
              entryKey: null,
              seen: false,
              createdAt: firebase.database.ServerValue.TIMESTAMP,
              createdBy: approver
            });
            await writeMessageFn(personId, {
              type: 'reward-used',
              title: `Used: ${reward.name || 'Reward'}`,
              body: null,
              amount: 0,
              rewardId: msg.rewardId || null,
              entryKey: null,
              seen: true,
              createdAt: firebase.database.ServerValue.TIMESTAMP,
              createdBy: approver
            });
          } else {
            // Legacy save intent — bank the token
            await writeMessageFn(personId, {
              type: 'redemption-approved',
              title: `${reward.name || 'Reward'} approved${approver !== 'Parent' ? ` by ${approver}` : ''}!`,
              body: null,
              amount: 0,
              rewardId: msg.rewardId,
              entryKey: null,
              seen: false,
              createdAt: firebase.database.ServerValue.TIMESTAMP,
              createdBy: approver
            });
            await writeBankTokenFn(personId, {
              rewardType: reward.rewardType || 'custom',
              rewardId: msg.rewardId,
              rewardName: reward.name || 'Reward',
              rewardIcon: reward.icon || '🎁',
              acquiredAt: Date.now(),
              used: false,
              usedAt: null,
              targetEntryKey: null
            });
          }

          closeBellDropdown();
        });
      }

      for (const btn of document.querySelectorAll('.bell-deny')) {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (btn.disabled) return;
          btn.disabled = true;
          closeBellDropdown();
          const personId = btn.dataset.personId;
          const msgId = btn.dataset.msgId;
          const msg = bellMessages[personId]?.[msgId];
          if (!msg) return;

          const reward = getRewards()[msg.rewardId] || {};
          const result = await showConfirm({
            title: `Deny ${reward.name || 'this request'}?`,
            message: msg.intent === 'use-now' ? 'Points will be refunded.' : '',
            confirmLabel: 'Deny',
            cancelLabel: 'Cancel',
            danger: true,
            inputPlaceholder: 'Reason (optional — kid will see this)'
          });
          if (!result) return;
          const reason = typeof result === 'object' ? result.value : '';

          await writeMessageFn(personId, {
            type: 'redemption-denied',
            title: `${reward.name || 'Reward'} denied${approver !== 'Parent' ? ` by ${approver}` : ''}`,
            body: reason || null,
            amount: 0,
            rewardId: msg.rewardId,
            entryKey: null,
            seen: false,
            createdAt: firebase.database.ServerValue.TIMESTAMP,
            createdBy: approver
          });

          // Refund points. Guard missing amount — legacy requests without an
          // amount would otherwise write a NaN bonus and corrupt the balance.
          const refund = Math.abs(msg.amount || 0);
          if (refund > 0) {
            await writeMessageFn(personId, {
              type: 'bonus',
              title: `Refund: ${reward.name || 'Reward'}`,
              body: null,
              amount: refund,
              rewardId: null,
              entryKey: null,
              seen: true,
              createdAt: firebase.database.ServerValue.TIMESTAMP,
              createdBy: 'system'
            });
          }

          // Mark seen last so a network failure on the refund write doesn't lose the request
          await markMessageSeenFn(personId, msgId);
        });
      }

      // Wire use-request approve/deny buttons
      for (const btn of document.querySelectorAll('.bell-approve-use')) {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (btn.disabled) return;
          btn.disabled = true;
          const personId = btn.dataset.personId;
          const msgId = btn.dataset.msgId;
          const msg = bellMessages[personId]?.[msgId];
          if (!msg) { btn.disabled = false; return; }

          await markMessageSeenFn(personId, msgId);

          // Mark the bank token as used
          if (msg.bankTokenId && markBankTokenUsedFn) {
            await markBankTokenUsedFn(personId, msg.bankTokenId, null);
          }

          await writeMessageFn(personId, {
            type: 'use-approved',
            title: `${msg.rewardName || 'Reward'} — approved${approver !== 'Parent' ? ` by ${approver}` : ''}!`,
            body: null,
            amount: 0,
            rewardId: msg.rewardId || null,
            entryKey: null,
            seen: false,
            createdAt: firebase.database.ServerValue.TIMESTAMP,
            createdBy: approver
          });

          closeBellDropdown();
        });
      }

      for (const btn of document.querySelectorAll('.bell-deny-use')) {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (btn.disabled) return;
          btn.disabled = true;
          closeBellDropdown();
          const personId = btn.dataset.personId;
          const msgId = btn.dataset.msgId;
          const msg = bellMessages[personId]?.[msgId];
          if (!msg) return;

          const result = await showConfirm({
            title: `Deny use of ${msg.rewardName || 'this reward'}?`,
            confirmLabel: 'Deny',
            cancelLabel: 'Cancel',
            danger: true,
            inputPlaceholder: 'Reason (optional — kid will see this)'
          });
          if (!result) return;
          const reason = typeof result === 'object' ? result.value : '';

          await writeMessageFn(personId, {
            type: 'use-denied',
            title: `${msg.rewardName || 'Reward'} — not right now (${approver})`,
            body: reason || null,
            amount: 0,
            rewardId: msg.rewardId || null,
            entryKey: null,
            seen: false,
            createdAt: firebase.database.ServerValue.TIMESTAMP,
            createdBy: approver
          });

          await markMessageSeenFn(personId, msgId);
        });
      }

      // Wire FYI revoke buttons
      for (const btn of document.querySelectorAll('.bell-revoke')) {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (btn.disabled) return;
          btn.disabled = true;
          const personId = btn.dataset.personId;
          const msgId = btn.dataset.msgId;
          const msg = bellMessages[personId]?.[msgId];
          if (!msg) { btn.disabled = false; return; }

          await markMessageSeenFn(personId, msgId);

          // Remove the bank token from the kid's bank
          const kidPersonId = msg.createdBy;
          if (msg.bankTokenId && removeBankTokenFn && kidPersonId) {
            await removeBankTokenFn(kidPersonId, msg.bankTokenId);
          }

          // Refund the points
          if (msg.amount && writeMessageFn && kidPersonId) {
            await writeMessageFn(kidPersonId, {
              type: 'bonus',
              title: `Refund: ${getRewards()[msg.rewardId]?.name || 'Reward'}`,
              body: null,
              amount: Math.abs(msg.amount),
              rewardId: msg.rewardId || null,
              entryKey: null,
              seen: true,
              createdAt: firebase.database.ServerValue.TIMESTAMP,
              createdBy: 'system'
            });
          }

          // Notify the kid their reward was revoked
          if (writeMessageFn && kidPersonId) {
            await writeMessageFn(kidPersonId, {
              type: 'redemption-denied',
              title: `${getRewards()[msg.rewardId]?.name || 'Reward'} was revoked`,
              body: null,
              amount: 0,
              rewardId: msg.rewardId || null,
              entryKey: null,
              seen: false,
              createdAt: firebase.database.ServerValue.TIMESTAMP,
              createdBy: approver
            });
          }

          closeBellDropdown();
        });
      }

      return;
    }

    if (!e.target.closest('.bell-dropdown') && !e.target.closest('#headerBell')) {
      closeBellDropdown();
    }
  });
}

/**
 * Render the meal editor sheet body (create or edit a meal library entry).
 * meal: null (create) or { name, ingredients, url, notes, prepTime, isFavorite, tags }
 * mealId: null (create) or existing library key
 * Returns HTML string; mount inside renderBottomSheet() then bind #meForm events in the page.
 *
 * Events the page must bind after mounting:
 *   #meForm submit           → save
 *   #me_addIngredient click  → add ingredient row
 *   .me-ingredient-remove    → remove ingredient row (delegate on #me_ingredients)
 *   #me_tagInput keydown     → Enter/comma adds a tag
 *   .me-tag__remove          → remove tag (delegate on #me_tags)
 *   #meDelete click          → delete (edit mode only)
 */
export function renderMealEditorSheet(meal = null, mealId = null) {
  const isEdit = meal !== null;
  const name     = isEdit ? esc(meal.name || '') : '';
  const prepTime = isEdit ? esc(meal.prepTime || '') : '';
  const url      = isEdit ? esc(meal.url || '') : '';
  const notes    = isEdit ? esc(meal.notes || '') : '';
  const isFav    = isEdit && meal.isFavorite;
  const tags     = isEdit ? (meal.tags || []) : [];
  const ingr     = isEdit ? (meal.ingredients || []) : [];

  const tagChips = tags.map((t, i) =>
    `<span class="me-tag" data-tag-index="${i}">
      ${esc(t)}
      <button class="me-tag__remove" data-tag-index="${i}" type="button" aria-label="Remove tag ${esc(t)}">&times;</button>
    </span>`
  ).join('');

  const ingrRows = ingr.map((item, i) =>
    `<div class="me-ingredient-row" data-ingr-index="${i}">
      <input type="text" value="${esc(item)}" placeholder="e.g. 2 lbs ground beef"
             data-ingr-index="${i}" aria-label="Ingredient ${i + 1}">
      <button class="me-ingredient-remove" data-ingr-index="${i}" type="button" aria-label="Remove">&times;</button>
    </div>`
  ).join('');

  const starSvg = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
  const trashSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>`;
  const checkSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const closeSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  return `<form class="task-detail-sheet" id="meForm" novalidate>
    <div class="sheet__header">
      <h2 class="sheet__title">${isEdit ? 'Edit meal' : 'New meal'}</h2>
      <div class="rf-header-actions">
        <button class="ef2-icon-btn me-fav-btn${isFav ? ' is-active' : ''}" id="me_fav" type="button"
                aria-pressed="${isFav}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}">
          ${starSvg}
        </button>
        ${isEdit ? `<button class="ef2-icon-btn rf-delete-btn" id="meDelete" type="button" aria-label="Delete meal">${trashSvg}</button>` : ''}
        <button class="ef2-icon-btn rf-save-btn" id="me_headerSave" type="submit" aria-label="${isEdit ? 'Save changes' : 'Create meal'}"${name ? '' : ' disabled'}>${checkSvg}</button>
        <button class="ef2-icon-btn" id="me_closeBtn" type="button" aria-label="Close">${closeSvg}</button>
      </div>
    </div>

    <label class="field">
      <span class="field__label">Name <span aria-hidden="true" class="field__required-star">*</span></span>
      <input class="field__input" id="me_name" type="text" value="${name}"
             placeholder="e.g. Taco Tuesday" autocomplete="off" required>
      <span class="field__error" id="me_nameError" role="alert"></span>
    </label>

    <label class="field">
      <span class="field__label">Prep time</span>
      <input class="field__input" id="me_prepTime" type="text" value="${prepTime}"
             placeholder="e.g. 30 min">
    </label>

    <div class="field">
      <span class="field__label">Ingredients</span>
      <div id="me_ingredients">${ingrRows}</div>
      <button class="btn btn--ghost btn--sm me-add-ingredient-btn" id="me_addIngredient" type="button">+ Add ingredient</button>
    </div>

    <div class="field">
      <label class="field__label" for="me_url">Recipe link</label>
      <div class="me-url-row">
        <input class="field__input" id="me_url" type="url" value="${url}"
               placeholder="https://…">
        <a class="me-url-open" id="me_urlOpen" href="${url || '#'}"
           target="_blank" rel="noopener noreferrer" aria-label="Open recipe link"${url ? '' : ' hidden'}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
        </a>
      </div>
    </div>

    <label class="field">
      <span class="field__label">Notes</span>
      <textarea class="field__input" id="me_notes" placeholder="Any notes…" rows="3">${notes}</textarea>
    </label>

    <input type="hidden" id="me_mealId" value="${esc(mealId || '')}">

    ${renderFormFooter({ saveLabel: isEdit ? 'Save Changes' : 'Add Meal', cancelId: 'me_cancel', saveId: 'me_footerSave', disabled: !name })}
  </form>`;
}

/**
 * Render the meal plan sheet body (assign a meal to a day/slot).
 *
 * opts:
 *   date: string 'YYYY-MM-DD' — pre-selected date
 *   slot: 'breakfast'|'lunch'|'dinner'|'snack' — pre-selected slot
 *   library: object { [mealId]: mealObj } — full meal library
 *   currentMealId: string|null — currently assigned meal for this slot (for remove link)
 *
 * Events the page must bind after mounting:
 *   #mpForm submit                    → save selected meal
 *   .mp-slot-tab click                → switch active slot (delegate on #mp_slotTabs)
 *   #mp_search input                  → filter library chips
 *   .meal-chip[data-meal-id] click    → select a meal
 *   #mp_createNew click               → open inline editor (hide results, show #mp_inlineEditor)
 *   #mp_removeLink click              → remove existing assignment
 *   #mp_inlineBack click              → back to picker from inline editor
 */
export function renderMealPlanSheet({ date, slot = 'dinner', library = {}, currentMealId = null } = {}) {
  const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'];
  const SLOT_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

  const slotGrid = SLOTS.map(s =>
    `<button class="mp-slot-tab${s === slot ? ' is-active' : ''}" data-slot="${s}"
             type="button" role="tab" aria-selected="${s === slot}">
      ${SLOT_LABELS[s]}
    </button>`
  ).join('');

  const entries = Object.entries(library).sort(([, a], [, b]) => {
    if (a.isFavorite && !b.isFavorite) return -1;
    if (!a.isFavorite && b.isFavorite) return 1;
    return (b.lastUsed || 0) - (a.lastUsed || 0);
  });

  const checkSvg = `<svg class="meal-option__check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

  const mealRows = entries.map(([id, m]) =>
    `<button class="meal-option${id === currentMealId ? ' is-selected' : ''}"
             data-meal-id="${esc(id)}" type="button">
      <span class="meal-option__name">${esc(m.name)}</span>
      ${checkSvg}
    </button>`
  ).join('');

  const hasEntries = entries.length > 0;
  const hasFavs = entries.some(([, m]) => m.isFavorite);
  const resultsLabel = hasEntries ? (hasFavs ? 'Favorites & Recent' : 'Recent') : '';

  const removeLinkHtml = currentMealId && library[currentMealId]
    ? `<button class="mp-remove-link" id="mp_removeLink" type="button">Remove from this slot</button>`
    : '';

  return `<form class="task-detail-sheet" id="mpForm" novalidate>
    <h3 class="me-editor-title mp-sheet-title">Plan a meal</h3>

    <label class="field">
      <span class="field__label">Date</span>
      <div class="fs-date-wrap">
        <button type="button" class="fs-date-btn" id="mp_dateBtn">
          <span id="mp_dateLabel">${date ? esc(formatDateShort(date)) : 'Set date'}</span>
        </button>
        <input type="date" id="mp_date" class="fs-date-hidden" value="${esc(date || '')}" aria-label="Date">
      </div>
    </label>

    <div class="mp-slot-section">
      <span class="field__label">Slot</span>
      <div class="mp-slot-grid" id="mp_slotTabs" role="tablist" aria-label="Meal slot">
        ${slotGrid}
      </div>
    </div>

    <div class="mp-meal-section">
      <div class="mp-search-row">
        <input class="field__input mp-search-input" id="mp_search" type="search"
               placeholder="Search meals…" autocomplete="off">
        <button class="mp-create-btn" id="mp_createNew" type="button" aria-label="Create new meal">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
      </div>
      ${resultsLabel ? `<span class="mp-results-label">${resultsLabel}</span>` : ''}
      <div class="mp-results" id="mp_results">${mealRows}</div>
      ${removeLinkHtml}
    </div>

    <div class="mp-inline-editor" id="mp_inlineEditor" hidden>
      <div class="mp-inline-header">
        <button class="btn btn--ghost btn--sm" id="mp_inlineBack" type="button">← Back</button>
        <span class="mp-inline-title">New meal</span>
      </div>
      <label class="field">
        <span class="field__label">Name <span class="field__required-star" aria-hidden="true">*</span></span>
        <input class="field__input" id="mp_inlineName" type="text"
               placeholder="e.g. Taco Tuesday" autocomplete="off">
        <span class="field__error" id="mp_inlineNameError" role="alert"></span>
      </label>
      <label class="field">
        <span class="field__label">Prep time</span>
        <input class="field__input" id="mp_inlinePrepTime" type="text" placeholder="e.g. 30 min">
      </label>
      <label class="field">
        <span class="field__label">Recipe link</span>
        <input class="field__input" id="mp_inlineUrl" type="url" placeholder="https://…">
      </label>
      <label class="field">
        <span class="field__label">Notes</span>
        <textarea class="field__input" id="mp_inlineNotes" placeholder="Any notes…" rows="2"></textarea>
      </label>
    </div>

    <input type="hidden" id="mp_selectedMealId" value="${esc(currentMealId || '')}">
    <button class="btn btn--primary btn--full mp-save-btn" type="submit">Save</button>
  </form>`;
}

/**
 * Render the meal detail sheet body (view a planned meal's library entry).
 *
 * meal: meal library object { name, ingredients, url, notes, prepTime, isFavorite, tags }
 * planEntry: { mealId, source } from meals/{date}/{slot}
 * slot: string — slot key for display label
 * readonly: boolean — when true, hides edit/change/remove actions (kid mode / calendar)
 *
 * Events the page must bind after mounting:
 *   #mdClose click     → close sheet
 *   #mdLink click      → open recipe URL (only if meal.url)
 *   #mdAddToList click → add ingredients to shopping list (only if ingredients present)
 *   #mdChange click    → open plan sheet to change meal (only if !readonly && !isSchool)
 *   #mdEdit click      → open meal editor (only if !readonly && !isSchool)
 *   #mdRemove click    → remove this slot from plan (only if !readonly && !isSchool)
 */
/**
 * Open the immersive step-by-step Cook Mode for a recipe. Caller provides
 * the mount element + optional callbacks; this function owns wake-lock,
 * step navigation, ingredients toggle, and final cleanup.
 *
 * @param {object} recipe   Must have at least .name and either .steps[] or
 *                          .notes (the latter falls back to parseSteps()).
 * @param {object} opts
 * @param {HTMLElement} opts.mount       Element to render into.
 * @param {Function}    [opts.onComplete] Fires when user taps Done.
 * @param {Function}    [opts.onExit]     Fires when sheet closes (any reason).
 * @param {(s:string)=>void} [opts.showToast] Optional toast function for the
 *                                            "no steps" / "complete" messages.
 */
export async function openCookMode(recipe, { mount, onComplete, onExit, showToast } = {}) {
  if (!recipe || !mount) return;
  const stepList = (recipe.steps && recipe.steps.length) ? recipe.steps : parseSteps(recipe.notes);
  if (stepList.length === 0) { showToast?.('No steps to cook — add steps in the recipe form'); return; }

  let current = 0;
  let wakeLock = null;
  let ingredientsOpen = false;

  // Request screen wake-lock; silent on denial.
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* silent */ }

  function renderIngredientPanel() {
    if (!ingredientsOpen) return '';
    const rows = (recipe.ingredients || []).map(ing => `
      <div class="cook-ing-row">
        <span class="cook-ing-qty">${esc(ing.qty || '')}</span>
        <span class="cook-ing-name">${esc(ing.name || '')}</span>
      </div>`).join('');
    return `<div class="cook-ing-panel"><div class="cook-ing-panel__title">Ingredients</div>${rows}</div>`;
  }

  function renderDots() {
    return stepList.map((_, i) => {
      const cls = i < current ? 'is-done' : (i === current ? 'is-current' : '');
      return `<span class="cook-dot ${cls}"></span>`;
    }).join('');
  }

  function render() {
    const isLast = current === stepList.length - 1;
    const isFirst = current === 0;
    mount.innerHTML = `
      <div class="cook-mode" id="cookMode">
        <div class="cook-mode__topbar">
          <button class="ef2-icon-btn" id="cook_back" type="button" aria-label="Back">←</button>
          <div class="cook-mode__title">Cook · ${esc(recipe.name || '')}</div>
          <button class="ef2-icon-btn" id="cook_close" type="button" aria-label="Close">✕</button>
        </div>
        <div class="cook-mode__body">
          <div class="cook-mode__main">
            <div class="cook-mode__progress">Step ${current + 1} of ${stepList.length}</div>
            <div class="cook-mode__step">${esc(stepList[current])}</div>
            <button class="btn btn--ghost" id="cook_toggleIng" type="button">${ingredientsOpen ? 'Hide' : 'Show'} ingredients</button>
            ${renderIngredientPanel()}
          </div>
          ${!isLast ? `<div class="cook-mode__next"><span class="cook-mode__next-label">Next step</span><span class="cook-mode__next-text">${esc(stepList[current + 1])}</span></div>` : ''}
        </div>
        <div class="cook-mode__nav">
          <button class="btn btn--secondary" id="cook_prev" type="button"${isFirst ? ' disabled' : ''}>‹ Prev</button>
          <div class="cook-mode__dots">${renderDots()}</div>
          <button class="btn btn--primary" id="cook_next" type="button">${isLast ? 'Done' : 'Next ›'}</button>
        </div>
      </div>`;
    document.getElementById('cook_close')?.addEventListener('click', exit);
    document.getElementById('cook_back')?.addEventListener('click', exit);
    document.getElementById('cook_toggleIng')?.addEventListener('click', () => {
      ingredientsOpen = !ingredientsOpen;
      render();
    });
    document.getElementById('cook_prev')?.addEventListener('click', () => {
      if (current > 0) { current--; render(); }
    });
    document.getElementById('cook_next')?.addEventListener('click', () => {
      if (current < stepList.length - 1) { current++; render(); return; }
      onComplete?.(recipe);
      showToast?.('Recipe complete');
      exit();
    });
  }

  function exit() {
    wakeLock?.release?.().catch(() => { /* silent */ });
    mount.innerHTML = '';
    onExit?.();
  }

  render();
}

// Inline SVG constants used by renderMealDetailSheet's headerActions.
const MD_CLOSE_SVG  = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
const MD_LINK_SVG   = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
const MD_PENCIL_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
const MD_TRASH_SVG  = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;

/**
 * Render the meal detail sheet — used by the Dashboard dinner widget, the
 * Calendar day sheet, and Kid mode. Mirrors the Recipes tab detail layout
 * (hero, times block, stars, chef + family notes, scaled ingredients) plus
 * the slot-aware action buttons (Change meal, Remove from plan).
 *
 * Visual presentation is identical across pages; only the bound actions
 * differ. The caller wires the buttons it cares about — IDs are stable:
 *   mdClose, mdEdit, mdStartCooking, mdAddToList, mdChange, mdRemove,
 *   mdServingsDown, mdServingsUp, mdStars, mdHero (the <img>).
 */
export function renderMealDetailSheet(meal, planEntry, readonly = false, slot = '') {
  // No recipe record? For a custom (typed-not-saved) meal, synthesize a minimal
  // meal from the plan entry's name so the sheet still shows the name + slot
  // actions instead of bailing to "Meal not found."
  if (!meal) {
    const customName = planEntry?.customName || planEntry?.mealName;
    if (!customName) return `<p class="text-muted" style="padding:var(--spacing-md)">Meal not found.</p>`;
    meal = { name: customName };
  }

  const isSchool = planEntry?.source === 'school';
  const hasRecipe = !!planEntry?.recipeId;
  const hasIngredients = (meal.ingredients || []).filter(i => (i?.name || i)?.trim()).length > 0;
  const hasSteps = Array.isArray(meal.steps) && meal.steps.length > 0;

  // Source domain pulled from meal.url for the "from foo.com" sub-row.
  let sourceDomain = '';
  if (meal.url) { try { sourceDomain = new URL(meal.url).hostname.replace(/^www\./, ''); } catch {} }

  // Times block — same layout as the Recipes tab. Computes total minutes
  // from prep + cook and renders only the cells that have data.
  const prepMins = parseRecipeTimeToMinutes(meal.prepTime);
  const cookMins = parseRecipeTimeToMinutes(meal.cookTime);
  const totalMins = (prepMins || 0) + (cookMins || 0);
  const timeCells = [];
  if (meal.prepTime) timeCells.push(`<div class="rd-time-cell"><span class="rd-time-label">Prep</span><span class="rd-time-val">${esc(meal.prepTime)}</span></div>`);
  if (meal.cookTime) timeCells.push(`<div class="rd-time-cell"><span class="rd-time-label">Cook</span><span class="rd-time-val">${esc(meal.cookTime)}</span></div>`);
  if (prepMins && cookMins) timeCells.push(`<div class="rd-time-cell rd-time-cell--total"><span class="rd-time-label">Total</span><span class="rd-time-val">${esc(formatRecipeTime(totalMins))}</span></div>`);
  const timesHtml = timeCells.length ? `<div class="rd-times">${timeCells.join('')}</div>` : '';

  // Servings stepper + ingredient scaling. Use planEntry.servings (set when
  // the user adjusted servings on the recipe-detail sheet before planning)
  // if present, else fall back to the recipe's saved servings.
  const baseServings = meal.servings || null;
  const startServings = (typeof planEntry?.servings === 'number' && planEntry.servings > 0)
    ? planEntry.servings
    : baseServings;
  // Readonly callers (calendar day sheet, kid mode) get a static "Serves N"
  // label instead of an interactive stepper, since they can't persist
  // anything anyway.
  const servingsHtml = baseServings ? (readonly
    ? `<div class="rd-servings-row"><span class="rd-servings-label">Servings</span><span class="rd-stepper-val">${startServings}</span></div>`
    : `<div class="rd-servings-row">
      <span class="rd-servings-label">Servings</span>
      <div class="rd-serves-stepper">
        <button class="rd-stepper-btn" id="mdServingsDown" type="button" aria-label="Fewer servings">−</button>
        <span class="rd-stepper-val" id="mdServingsVal">${startServings}</span>
        <span class="rd-stepper-unit">servings</span>
        <button class="rd-stepper-btn" id="mdServingsUp" type="button" aria-label="More servings">+</button>
      </div>
    </div>`) : '';

  const timesBlock = (timesHtml || servingsHtml) ? `<div class="rd-times-block">${timesHtml}${servingsHtml}</div>` : '';

  // Stars row — read-only display (no inline editing). Tap opens the rating
  // sheet on the dashboard; readonly callers (calendar, kid mode) just see
  // the value with no rating action.
  // viewerPersonId isn't available in this shared layer, so use the
  // recipe.rating fallback as the displayed value when ratings[] is empty.
  const ratings = (meal && meal.ratings && typeof meal.ratings === 'object') ? Object.values(meal.ratings).filter(v => typeof v === 'number' && v > 0) : [];
  const avg = ratings.length ? (ratings.reduce((s, v) => s + v, 0) / ratings.length) : (typeof meal.rating === 'number' && meal.rating > 0 ? meal.rating : null);
  const starsHtml = (() => {
    if (avg == null) {
      if (readonly || !hasRecipe) return '';
      const emptyStars = Array.from({ length: 5 }, () => `<span class="rd-star rd-star--empty">★</span>`).join('');
      return `<button class="rd-stars-btn rd-stars-btn--empty" id="mdStars" type="button" aria-label="Not rated — tap to rate"><span class="rd-stars-visual">${emptyStars}</span></button>`;
    }
    const numText = Number.isInteger(avg) ? `${avg}.0` : avg.toFixed(1);
    const stars = Array.from({ length: 5 }, (_, i) => {
      const slot2 = i + 1;
      const kind = avg >= slot2 ? 'full' : (avg >= slot2 - 0.5 ? 'half' : 'empty');
      return `<span class="rd-star rd-star--${kind}">★</span>`;
    }).join('');
    const tag = readonly ? 'span' : 'button';
    const attrs = readonly ? '' : `id="mdStars" type="button" aria-label="Rating ${numText} of 5 — tap to rate"`;
    return `<${tag} class="rd-stars-btn"${readonly ? '' : ' ' + attrs}><span class="rd-stars-visual">${stars}</span><span class="rd-stars-num">${esc(numText)}</span></${tag}>`;
  })();

  // Render scaled ingredients from a server-side closure (factor at render
  // time). Re-renders happen in JS when the stepper fires.
  const factor = (baseServings && startServings) ? (startServings / baseServings) : 1;
  const ingrRows = (meal.ingredients || []).filter(i => (i?.name || i)?.trim()).map(i =>
    typeof i === 'string'
      ? `<span class="rd-ing-qty"></span><span class="rd-ing-name">${esc(i)}</span>`
      : `<span class="rd-ing-qty">${esc(scaleQty(i.qty || '', factor) || '')}</span><span class="rd-ing-name">${esc(i.name || '')}</span>`
  ).join('');

  // Footer buttons — built dynamically based on capabilities. Order mirrors
  // the Recipes tab (Cook → List → Plan-or-Change) so muscle memory transfers.
  const footerButtons = [];
  if (!readonly && (hasSteps || meal.notes)) {
    footerButtons.push(`<button class="btn btn--primary" id="mdStartCooking" type="button">Start cooking</button>`);
  }
  if (!readonly && hasIngredients) {
    footerButtons.push(`<button class="btn btn--secondary" id="mdAddToList" type="button">Add to list</button>`);
  }
  if (!readonly && !isSchool) {
    footerButtons.push(`<button class="btn btn--secondary" id="mdChange" type="button">Change meal</button>`);
  }

  // Header icons — same set as the Recipes tab, scoped to what makes sense
  // here. The trash icon is "Remove from plan" rather than "Delete recipe"
  // (different scope — explicit aria label keeps that clear). Edit pencil
  // opens the recipe edit form so the user can rename, re-tag, etc.
  const headerActions = [];
  if (meal.url) headerActions.push(`<a class="ef2-icon-btn" id="mdLink" href="${safeHref(meal.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open recipe">${MD_LINK_SVG}</a>`);
  if (!readonly && !isSchool && hasRecipe) {
    headerActions.push(`<button class="ef2-icon-btn" id="mdEdit" type="button" aria-label="Edit recipe">${MD_PENCIL_SVG}</button>`);
  }
  if (!readonly && !isSchool) {
    headerActions.push(`<button class="ef2-icon-btn" id="mdRemove" type="button" aria-label="Remove from plan">${MD_TRASH_SVG}</button>`);
  }
  headerActions.push(`<button class="ef2-icon-btn" id="mdClose" type="button" aria-label="Close">${MD_CLOSE_SVG}</button>`);

  return `
    ${(meal.thumbUrl || meal.imageUrl) ? `<div class="rd-hero"><img id="mdHero" src="${esc(meal.thumbUrl || meal.imageUrl)}" alt="" class="rd-hero__img" loading="lazy" data-rid="${esc(meal.id || '')}" onerror="if(window.__krImgError&&this.dataset.rid)window.__krImgError(this.dataset.rid);this.parentElement.remove()"/></div>` : ''}
    <div class="sheet__header">
      <h2 class="sheet__title">${esc(meal.name)}</h2>
      <div class="rf-header-actions">${headerActions.join('')}</div>
    </div>
    ${timesBlock}
    ${(sourceDomain || starsHtml) ? `<div class="rd-source-row">
      ${sourceDomain ? `<span class="rd-source">from ${esc(sourceDomain)}</span>` : '<span></span>'}
      <div class="rd-stars">${starsHtml}</div>
    </div>` : ''}
    ${meal.notes ? `
      <details class="rd-chef-notes" open>
        <summary class="rd-chef-notes__label">Chef's notes</summary>
        <p class="rd-chef-notes__body">${esc(meal.notes)}</p>
      </details>` : ''}
    ${meal.familyNotes ? `
      <details class="rd-chef-notes rd-chef-notes--family" open>
        <summary class="rd-chef-notes__label">Family notes</summary>
        <p class="rd-chef-notes__body">${esc(meal.familyNotes)}</p>
      </details>` : ''}
    ${hasIngredients ? `
      <div class="me-detail__section">
        ${!baseServings ? '<span class="me-detail__section-label">Ingredients</span>' : ''}
        <div class="rd-ingredients" id="mdIngredients">${ingrRows}</div>
      </div>` : ''}
    ${footerButtons.length ? `<div class="sheet__footer">${footerButtons.join('')}</div>` : ''}`;
}

/**
 * Render the Repeat sub-sheet HTML.
 * rule: null | { type, days?, every?, unit?, end? }
 */
export function renderRepeatSheet(rule) {
  const t = rule?.type || 'none';
  const selectedDays = new Set(rule?.days || []);
  const DAY_KEYS = ['S', 'M', 'T', 'W', 'Th', 'F', 'Sa'];
  const DAY_LABELS = { S: 'S', M: 'M', T: 'T', W: 'W', Th: 'T', F: 'F', Sa: 'S' };

  const CHECK_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

  function opt(key, label) {
    const sel = t === key;
    return `<div class="ef2-repeat-option${sel ? ' is-selected' : ''}" data-type="${key}">
      <span class="ef2-repeat-label">${label}</span>
      <span class="ef2-repeat-check" aria-hidden="true">${CHECK_SVG}</span>
    </div>`;
  }

  const dayChips = DAY_KEYS.map(d =>
    `<button class="ef2-day-chip${selectedDays.has(d) ? ' is-active' : ''}" data-day="${d}" type="button">${DAY_LABELS[d]}</button>`
  ).join('');

  const weeklySubOpen = t === 'weekly' ? ' is-open' : '';
  const customSubOpen = t === 'custom' ? ' is-open' : '';
  const endSectionOpen = (t !== 'none' && t !== '') ? ' is-open' : '';
  const every = rule?.every || 2;
  const unit = rule?.unit || 'weeks';
  const endType = rule?.end?.type || 'never';
  const endDate = rule?.end?.date || '';
  const endCount = rule?.end?.count || 5;

  return `<div class="sheet__header sheet__header--with-back">
    <button class="btn btn--ghost btn--sm" id="rptBack" type="button">← Back</button>
    <h2 class="sheet__title">Repeat</h2>
  </div>
  <div class="sheet__content">
    ${opt('none', 'None')}
    ${opt('daily', 'Daily')}
    ${opt('weekly', 'Weekly')}
    <div class="ef2-repeat-sub${weeklySubOpen}" id="rptWeeklySub">${dayChips}</div>
    ${opt('monthly', 'Monthly')}
    ${opt('yearly', 'Yearly')}
    ${opt('custom', 'Custom')}
    <div class="ef2-repeat-sub${customSubOpen}" id="rptCustomSub">
      <div class="ef2-repeat-custom-row">
        <span class="ef2-repeat-custom-label">Every</span>
        <input id="rptEvery" type="number" min="1" max="99" value="${esc(every)}">
        <select id="rptUnit">
          <option value="days"${unit === 'days' ? ' selected' : ''}>Days</option>
          <option value="weeks"${unit === 'weeks' ? ' selected' : ''}>Weeks</option>
          <option value="months"${unit === 'months' ? ' selected' : ''}>Months</option>
        </select>
      </div>
    </div>

    <div class="ef2-repeat-end${endSectionOpen}" id="rptEndSection">
      <div class="ef2-section-label ef2-repeat-end-label">Ends</div>
      <select class="field__input ef2-repeat-end-select" id="rptEndType">
        <option value="never"${endType === 'never' ? ' selected' : ''}>Never</option>
        <option value="on"${endType === 'on' ? ' selected' : ''}>On date</option>
        <option value="after"${endType === 'after' ? ' selected' : ''}>After</option>
      </select>
      <div id="rptEndDateWrap" class="ef2-repeat-end-date-wrap${endType === 'on' ? '' : ' is-hidden'}">
        <div class="fs-date-wrap">
          <button type="button" class="fs-date-btn" id="rptEndDateBtn">
            <span id="rptEndDateLabel">${endDate ? esc(formatDateShort(endDate)) : 'Set date'}</span>
          </button>
          <input type="date" id="rptEndDate" class="fs-date-hidden" value="${esc(endDate)}">
        </div>
      </div>
      <div id="rptEndCountWrap" class="ef2-repeat-end-count-wrap${endType === 'after' ? '' : ' is-hidden'}">
        <input class="field__input ef2-repeat-end-count-input" id="rptEndCount" type="number" inputmode="numeric" min="1" max="999" value="${esc(endCount)}">
        <span class="ef2-repeat-end-count-unit">occurrences</span>
      </div>
    </div>
  </div>
  <div class="sheet__footer">
    <button class="btn btn--ghost" id="rptCancel" type="button">Cancel</button>
    <button class="btn btn--primary" id="rptDone" type="button">Done</button>
  </div>`;
}

// ---------------------------------------------------------------------------
// openVoteSheet — multi-option meal voting sheet
// ---------------------------------------------------------------------------
// Opens the multi-option voting sheet for a meal slot. Caller supplies all
// state + callbacks since this function has zero side effects of its own.
//
// Args:
//   mount         — DOM element to render into (the sheet host)
//   dk            — date key, 'YYYY-MM-DD'
//   slot          — slot key, 'breakfast' | 'lunch' | 'dinner' | 'snack' | ...
//   slotLabel     — display label for the slot ('Dinner', 'School Lunch', etc.)
//   dayLabel      — display label for the date ('Wed 13')
//   options       — array of slot options (the vote candidates)
//   recipes       — id → recipe lookup
//   people        — array of people (for voter chips)
//   viewerId      — current voter id, or null
//   showToast     — toast fn from caller
//   showConfirm   — confirm fn from caller (for lock-in gate)
//   onWriteOptions(newOptions) — async — caller persists + updates its cache
//   onRemoveSlot()             — async — caller removes the slot entirely
//   onAddAnother()             — caller opens Plan-a-meal in Vote mode pre-filled
//   onClose()                  — caller resets state, re-renders
//
// Returns: nothing.
export function openVoteSheet({
  mount, dk, slot, slotLabel, dayLabel,
  options, recipes, people,
  viewerId,
  showToast, showConfirm,
  onWriteOptions, onRemoveSlot, onAddAnother, onClose,
}) {
  const CLOSE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  function buildCard(opt, i) {
    const name = opt.recipeId
      ? (recipes[opt.recipeId]?.name || 'Unknown')
      : (opt.mealName || opt.customName || '');
    const voteIds = Object.keys(opt.votes || {});
    const voteCount = voteIds.length;
    const voterNames = voteIds
      .map(id => people.find(p => p.id === id)?.name)
      .filter(Boolean);
    const winnerCls = (pickWinner(options) === opt) ? ' vote-card--winner' : '';
    return `
      <div class="vote-card${winnerCls}" data-vote-idx="${i}">
        <div class="vote-card__title">${esc(name)}${winnerCls ? ' <span class="vote-card__crown" aria-label="Leading"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 19h14l1.5-9-4.5 3-4-6-4 6-4.5-3L5 19z"/></svg></span>' : ''}</div>
        <div class="vote-card__row">
          ${voterNames.length
            ? voterNames.map(n => `<span class="vote-chip">${esc(n)}</span>`).join('')
            : '<span class="vote-card__nobody">No votes yet</span>'}
          <button class="btn btn--ghost btn--sm" data-vote-toggle="${i}" type="button" aria-label="Vote for this option"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg> ${voteCount}</button>
        </div>
        <div class="vote-card__actions">
          <button class="btn btn--secondary btn--sm" data-vote-lock="${i}" type="button">Lock in</button>
          <button class="btn btn--ghost btn--sm" data-vote-remove="${i}" type="button">Remove</button>
        </div>
      </div>`;
  }

  mount.innerHTML = renderBottomSheet(`
    <div class="task-detail-sheet">
      <div class="sheet__header">
        <h2 class="sheet__title">Vote &mdash; ${esc(slotLabel)} &middot; ${esc(dayLabel)}</h2>
        <button class="ef2-icon-btn" id="slotClose" type="button" aria-label="Close">${CLOSE_SVG}</button>
      </div>
      <div class="vote-cards">
        ${options.map((opt, i) => buildCard(opt, i)).join('')}
      </div>
      ${options.length < 3 ? `
        <div class="vote-add-another">
          <button class="${options.length === 2 ? 'btn btn--primary btn--block' : 'chip'}" id="addAnotherOption" type="button">+ Add another option</button>
        </div>
      ` : ''}
    </div>`);
  requestAnimationFrame(() => {
    const sheet = document.getElementById('bottomSheet');
    sheet?.classList.add('active');
    sheet?.addEventListener('click', (e) => {
      if (e.target === sheet) onClose();
    });
  });

  document.getElementById('slotClose')?.addEventListener('click', onClose);
  document.getElementById('addAnotherOption')?.addEventListener('click', onAddAnother);

  // One write at a time: rapid taps on two cards each cloned the same stale
  // options array, so the second write clobbered the first vote.
  let voteWriteInFlight = false;
  mount.querySelectorAll('[data-vote-toggle]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!viewerId) return;
      if (voteWriteInFlight) return;
      voteWriteInFlight = true;
      const allVoteBtns = mount.querySelectorAll('[data-vote-toggle]');
      allVoteBtns.forEach(b => { b.disabled = true; });
      try {
        const i = parseInt(btn.dataset.voteToggle, 10);
        const opt = options[i];
        const votes = { ...(opt.votes || {}) };
        if (votes[viewerId]) delete votes[viewerId];
        else votes[viewerId] = 1;
        const next = [...options];
        next[i] = { ...opt, votes };
        await onWriteOptions(next);
      } finally {
        voteWriteInFlight = false;
        allVoteBtns.forEach(b => { b.disabled = false; });
      }
    });
  });

  mount.querySelectorAll('[data-vote-lock]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const i = parseInt(btn.dataset.voteLock, 10);
      const winner = options[i];
      const name = winner.recipeId
        ? (recipes[winner.recipeId]?.name || 'this meal')
        : (winner.mealName || winner.customName || 'this meal');
      const ok = await showConfirm({
        title: `Lock in ${name}?`,
        message: 'Other options will be removed.',
        confirmLabel: 'Lock in',
        cancelLabel: 'Cancel',
      });
      if (!ok) return;
      await onWriteOptions([winner]);
      onClose();
      showToast('Winner locked in');
    });
  });

  mount.querySelectorAll('[data-vote-remove]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const i = parseInt(btn.dataset.voteRemove, 10);
      const remaining = options.filter((_, idx) => idx !== i);
      if (remaining.length === 0) {
        await onRemoveSlot();
        onClose();
        return;
      }
      await onWriteOptions(remaining);
      // Going from voting (2+) down to single-meal (1) — the slot is no longer
      // in a vote state, so the vote sheet has nothing left to show. Close it
      // so the caller's underlying re-render is visible to the user. (For 3 → 2,
      // the caller re-opens openVoteSheet in place, so this close is overridden
      // by the new mount content — harmless either way.)
      if (remaining.length === 1) onClose();
    });
  });
}
