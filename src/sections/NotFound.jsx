import { useRef, useState } from 'react';
import { stillUrl } from '../lib/images.js';
import { CHAPTERS } from '../data/chapters.js';
import { Sticker } from '../ui/Sticker.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import Pill from '../ui/Pill.jsx';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';

export default function NotFound() {
  const [idx, setIdx] = useState(0);
  const [landed, setLanded] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const timer = useRef(0);

  // slot roulette: 90ms per tick, decelerating over ~1.6s, then lands on a random chapter
  function spin() {
    if (spinning) return;
    const target = Math.floor(Math.random() * CHAPTERS.length);
    setLanded(null);
    if (prefersReducedMotion()) { setIdx(target); setLanded(CHAPTERS[target]); return; }
    setSpinning(true);
    const start = performance.now(); let i = idx;
    const step = () => {
      const t = (performance.now() - start) / 1600;
      if (t >= 1) { setIdx(target); setLanded(CHAPTERS[target]); setSpinning(false); return; }
      i = (i + 1) % CHAPTERS.length; setIdx(i);
      timer.current = setTimeout(step, 90 + t * t * 260);
    };
    step();
  }

  return (
    <main id="main" className="nf">
      {/* The sticker is this screen's one Hoshi, so the painting behind it is the studio, which has none. */}
      <div className="nf__bg" style={{ backgroundImage: `url(${stillUrl('kf1')})` }} aria-hidden="true" />
      <div className="nf__inner">
        <Sticker n={15} size={240} lazy={false} alt="" className="nf__sticker" style={{ width: undefined, height: undefined }} />
        <MisregisterTitle as="h1" className="nf__h">This star hasn't been <em>painted</em> yet.</MisregisterTitle>
        <p className="body nf__body">The page you're looking for drifted out of orbit.</p>
        <div className="roulette">
          <div className="roulette__window" aria-hidden="true">
            <img src={stillUrl(CHAPTERS[idx].still)} alt="" width="1600" height="900" />
          </div>
          <div className="roulette__actions">
            <Pill variant="solid" size="lg" onClick={spin} disabled={spinning}>Spin the sky ↻</Pill>
            {landed && <Pill size="lg" arrow href={`${import.meta.env.BASE_URL}#${landed.id}`}>Take me to {landed.label}</Pill>}
            <a className="nf__home u-mono" href={import.meta.env.BASE_URL}>Go home</a>
          </div>
          <p className="visually-hidden" role="status">{landed ? `Landed on ${landed.label}` : ''}</p>
        </div>
      </div>
    </main>
  );
}
