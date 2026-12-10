// Dev-only helper for placing the room's hotspots against the painting: open with ?room-calibrate.
// Drag a ring to move it, scroll or [ ] to resize,
// C copies the values to paste into data/room.js.
import { PANO, STATIONS } from '../data/room.js';
import { project, unproject, toUV } from './roomLook.js';

const round = (n) => Math.round(n * 1000) / 1000;

export function startCalibration({ root, look }) {
  look.unlimited = true;
  const layer = document.createElement('div');
  layer.className = 'room-cal';
  const readout = document.createElement('pre');
  layer.append(readout);
  root.append(layer);

  let view = look.view();
  let selected = STATIONS[0];
  let dragging = null;
  const pointer = { x: view.width / 2, y: view.height / 2 };

  const rings = STATIONS.map((target) => {
    const ring = document.createElement('div');
    ring.className = 'room-cal__ring';
    ring.textContent = target.id;
    ring.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); dragging = target; selected = target; });
    ring.addEventListener('wheel', (e) => { if (target.r) { e.preventDefault(); selected = target; target.r = round(Math.max(0.02, target.r - Math.sign(e.deltaY) * 0.005)); } }, { passive: false });
    layer.append(ring);
    return { target, ring };
  });

  const onMove = (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (!dragging) return;
    const at = unproject(e.clientX, e.clientY, view);
    dragging.yaw = round(at.yaw); dragging.pitch = round(at.pitch);
  };
  const onUp = () => { dragging = null; };
  const onKey = (e) => {
    if ((e.key === '[' || e.key === ']') && selected.r) selected.r = round(Math.max(0.02, selected.r + (e.key === ']' ? 0.005 : -0.005)));
    if (e.key.toLowerCase() === 'c') {
      const json = JSON.stringify({ STATIONS: STATIONS.map(({ id, yaw, pitch, r }) => ({ id, yaw, pitch, r })) }, null, 2);
      navigator.clipboard?.writeText(json).catch(() => {});
      console.log(json);
    }
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey);

  return {
    update(next) {
      view = next;
      rings.forEach(({ target, ring }) => {
        const r = target.r;
        const c = project(target.yaw, target.pitch, view);
        const d = (Math.tan(r) / Math.tan(view.vfov / 2)) * view.height;
        ring.style.width = ring.style.height = `${d}px`;
        ring.style.transform = c.front ? `translate(${c.x - d / 2}px, ${c.y - d / 2}px)` : 'translate(-9999px, 0)';
        ring.classList.toggle('is-selected', target === selected);
      });
      const at = unproject(pointer.x, pointer.y, view);
      const uv = toUV(at.yaw, at.pitch, PANO);
      readout.textContent = `yaw ${at.yaw.toFixed(3)}  pitch ${at.pitch.toFixed(3)}  u ${uv.u.toFixed(3)}  v ${uv.v.toFixed(3)}\nselected ${selected.id}  r ${selected.r}   [ ] resize · C copy`;
    },
    dispose() {
      look.unlimited = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
      layer.remove();
    },
  };
}
