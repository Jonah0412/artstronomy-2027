import { useEffect, useRef } from 'react';
import { bus, shared } from '../lib/bus.js';
import { liveText } from '../lib/live.js';

const FILM_SECONDS = 4 * 60; // fake film length 00:04:00:00 @ 24 fps
const p2 = (n) => String(n).padStart(2, '0');

// ● REC HH:MM:SS:FF · 18–20.12.2026 — the time is page scroll progress mapped to the fake film length.
export default function Timecode() {
  const timeRef = useRef(null);
  const dotRef = useRef(null);
  useEffect(() => {
    let timer = 0;
    const stop = liveText(timeRef.current, () => {
      const total = shared.scrollProgress * FILM_SECONDS;
      const s = Math.floor(total), f = Math.floor((total - s) * 24);
      return `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}:${p2(f)}`;
    });
    const off = bus.on('scroll', () => {
      dotRef.current?.classList.add('is-solid'); // solid while scrolling, blinks when idle
      clearTimeout(timer);
      timer = setTimeout(() => dotRef.current?.classList.remove('is-solid'), 160);
    });
    return () => { stop(); off(); clearTimeout(timer); };
  }, []);
  return (
    <div className="timecode u-mono" aria-hidden="true">
      <i ref={dotRef} className="timecode__dot" /> REC <span ref={timeRef}>00:00:00:00</span> · 18–20.12.2026
    </div>
  );
}
