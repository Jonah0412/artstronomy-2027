// ARTStronomy 2026 redesign: Hand tracking station (the radio scanner). Test page lines 1595-1600.
// Decision: the station is built into the page (not an iframe), loaded on first open. Jonah's radio scanner and his pinch code are
// imported from src/radio and src/cosmic unchanged (see hand/radio-station.js). This file owns open and close:
// the #scanM frame, S.modal, Escape, "Back to the ship" (#scanX), and it releases the camera on close.
import { S, API, $ } from '../core.js';

let station = null, loading = null, opener = null, wired = false;

export async function openScan() {
  const m = $('#scanM'), h = $('#scanHost'); if (!m || !h) return;
  API.shipFocus?.('hand');
  if (!m.classList.contains('on')) opener = document.activeElement;
  m.classList.add('on'); S.modal = true;
  $('#scanX')?.focus({ preventScroll: true });
  if (station || loading) return;
  h.innerHTML = '<p style="margin:auto;font:500 12px var(--mono);letter-spacing:.12em;color:var(--m2)">LOADING THE RADIO</p>';
  const mine = loading = import('./radio-station.js').then((mod) => {
    if (loading !== mine || !m.classList.contains('on')) return;   // closed while it was loading
    h.textContent = '';
    station = mod.mountStation(h);
  }).catch((e) => {
    console.warn('Radio station could not load', e);
    if (loading === mine) h.innerHTML = '<p style="margin:auto;padding:24px;text-align:center;color:var(--m2)">The radio could not load here. Press Back to the ship and try again.</p>';
  }).finally(() => { if (loading === mine) loading = null; });
}

export function closeScan() {
  const m = $('#scanM'), h = $('#scanHost'); if (!m || !h) return;
  loading = null;
  station?.destroy(); station = null;   // stops the camera and the tracker, and removes the dial
  h.textContent = '';
  m.classList.remove('on'); S.modal = false;
  opener?.focus?.({ preventScroll: true }); opener = null;
}

export function init() {
  if (wired) return; wired = true;
  API.openScan = openScan; API.closeScan = closeScan;
  $('#stHand')?.addEventListener('click', openScan);
  $('#scanX')?.addEventListener('click', closeScan);
  $('#scanM')?.addEventListener('click', (e) => { if (e.target.id === 'scanM') closeScan(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#scanM')?.classList.contains('on')) closeScan(); });
}
