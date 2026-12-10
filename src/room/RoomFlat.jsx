import { useEffect, useRef } from 'react';
import { roomPanoUrl } from '../lib/images.js';
import { PANO, STATIONS, PLAQUE } from '../data/room.js';
import { toUV } from './roomLook.js';
import Star from '../ui/Star.jsx';

const place = (yaw, pitch) => {
  const { u, v } = toUV(yaw, pitch, PANO);
  return { left: `${(u * 100).toFixed(2)}%`, top: `${(v * 100).toFixed(2)}%` };
};
const widthOf = (radians) => `${((radians / PANO.theta) * 100).toFixed(2)}%`;

// The room as a flat painting you scroll sideways: used when WebGL is unavailable,
// the painting is slow to arrive, or reduced motion is on.
export default function RoomFlat({ hover, onHover, onSelect }) {
  const scroller = useRef(null);
  useEffect(() => {
    const el = scroller.current;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    el.focus({ preventScroll: true });
  }, []);

  return (
    <div ref={scroller} className="room-flat" tabIndex={0} role="region" aria-label="Painting of the study. Scroll sideways to look around.">
      <div className="room-flat__painting" style={{ '--pano': PANO.aspect }}>
        <img src={roomPanoUrl(2752)} alt="" width="2752" height="1168" />
        <p className="room-plaque" style={place(PLAQUE.yaw, PLAQUE.pitch)}><Star /> Hoshi’s study</p>
        {STATIONS.map((s) => (
          <button key={s.id} type="button" className={`room-hit room-hit--flat ${hover === s.id ? 'is-hover' : ''}`}
            style={{ ...place(s.yaw, s.pitch), width: widthOf(2 * s.r) }} aria-label={s.label}
            onPointerEnter={() => onHover(s.id)} onPointerLeave={() => onHover(null)}
            onFocus={(e) => { onHover(s.id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' }); }}
            onBlur={() => onHover(null)} onClick={() => onSelect(s.id)}>
            <span className="room-hit__name pill pill--static" aria-hidden="true">{s.label} →</span>
          </button>
        ))}
      </div>
    </div>
  );
}
