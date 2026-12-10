import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, SplitText } from '../lib/gsap.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { SectionFrame } from '../ui/Crosshair.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import DotDigits from '../ui/DotDigits.jsx';
import Pill from '../ui/Pill.jsx';
import Star from '../ui/Star.jsx';
import { roomEntryProps } from '../room/entry.js';

// The four reactions, as plain text pills on Hoshi's card.
function CountUp({ to, label }) {
  const ref = useRef(null);
  const [v, setV] = useState(prefersReducedMotion() ? to : 0);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const o = { n: 0 };
    const st = ScrollTrigger.create({ trigger: ref.current, start: 'top 88%', once: true, onEnter: () => gsap.to(o, { n: to, duration: 1.2, ease: 'power2.out', onUpdate: () => setV(Math.round(o.n)) }) });
    return () => st.kill();
  }, [to]);
  return <div ref={ref} className="stat"><DotDigits value={v} height={72} label={`${to} ${label}`} /><span className="u-mono stat__label">{label}</span></div>;
}

const CARD_ROWS = [['CLASS', 'Star painter'], ['ELEMENT', 'Gold leaf & gouache'], ['SPECIAL', 'Ctrl + Z (unlimited)'], ['WEAKNESS', '"DEADLINE SOON!"'], ['LIKES', 'Coffee, kerning, the night shift']];

export default function Atelier() {
  const card = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    let split;
    const st = ScrollTrigger.create({
      trigger: card.current, start: 'top 80%', once: true,
      onEnter: () => {
        split = SplitText.create(card.current.querySelectorAll('.statcard__v'), { type: 'words,chars' });
        gsap.from(split.chars, { autoAlpha: 0, duration: 0.01, stagger: 0.012 });
        gsap.from(card.current, { autoAlpha: 0, y: 20, duration: 0.6, ease: 'power3.out' });
      },
    });
    return () => { st.kill(); split?.revert(); };
  }, []);

  return (
    <section id="atelier" data-chapter="atelier" className="section atelier scrim-right">
      <SectionFrame label="CH.1 — THE ATELIER" />
      <div className="section__inner atelier__grid">
        <div ref={card} className="statcard">
          <div className="statcard__head u-mono"><span><Star /> HOSHI</span><span>NO. 001</span></div>
          {CARD_ROWS.map(([k, v]) => (
            <div className="statcard__row" key={k}><span className="statcard__k u-mono">{k}</span><span className="statcard__v">{v}</span></div>
          ))}
        </div>
        <div className="atelier__text">
          <MisregisterTitle as="h2">Where the <em>night shift</em> becomes a show.</MisregisterTitle>
          <p className="body atelier__body">
            ARTStronomy is the collective final-year exhibition of arts and design students from Universiti Tunku Abdul Rahman, Sungai Long. Eighteen Graphic Design &amp; Multimedia students and four Digital Animation students, one studio's worth of late nights, layers and Ctrl+Z, hung together under a single painted sky.
          </p>
          <div className="stats">
            <CountUp to={22} label="CREATORS" /><CountUp to={5} label="DISCIPLINES" /><CountUp to={3} label="NIGHTS" />
          </div>
          <div>
            <Pill size="lg" arrow {...roomEntryProps}>Step inside the observatory</Pill>
          </div>
        </div>
      </div>
    </section>
  );
}
