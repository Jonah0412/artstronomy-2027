import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap.js';
import { asset } from '../lib/asset.js';
import { bus, scroller, shared } from '../lib/bus.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { unitPx } from '../lib/useMedia.js';
import { SectionFrame } from '../ui/Crosshair.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import Pill from '../ui/Pill.jsx';
import Star from '../ui/Star.jsx';

export default function Prologue() {
  const root = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const el = root.current;
    const q = (s) => el.querySelectorAll(s);
    const u = unitPx();
    const mark = q('.prologue__mark');
    const fades = q('.prologue__body, .prologue__info');
    const ctas = q('.prologue__cta > *');
    const cue = q('.prologue__cue');
    gsap.set(mark, { clipPath: 'inset(0 100% 0 0)' });
    gsap.set(fades, { autoAlpha: 0, y: 16 * u });
    gsap.set(ctas, { autoAlpha: 0, scale: 0.9 });
    gsap.set(cue, { autoAlpha: 0 });

    const play = () => {
      const tl = gsap.timeline();
      tl.to(mark, { clipPath: 'inset(0 0% 0 0)', duration: 0.8, ease: 'expo.out' }, 0.2)
        .call(() => bus.emit('intro-title'), null, 0.35)
        .to(fades, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08 }, 0.9)
        .to(ctas, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)', stagger: 0.08 }, 1.1)
        .to(cue, { autoAlpha: 1, duration: 0.6 }, 1.3)
        // 1.60 chart crosshairs rotate and the rail ticks draw
        .fromTo('.rail__tick, .rail__minor i', { scaleX: 0, transformOrigin: 'left center' }, { scaleX: 1, duration: 0.6, stagger: 0.02, ease: 'power3.out' }, 1.6)
        .fromTo('.crosshair--chart .crosshair__glyph', { rotation: 0 }, { rotation: 90, duration: 0.6, ease: 'power3.out' }, 1.6);
    };
    const off = bus.on('intro', play);
    if (shared.introDone) play();
    return () => off();
  }, []);

  return (
    <section ref={root} id="prologue" data-chapter="prologue" className="section prologue scrim-left">
      <SectionFrame label="CH.0 — PROLOGUE" />
      <div className="section__inner prologue__inner">
        <div className="prologue__markrow">
          <img className="prologue__mark" src={asset('assets/artstronomy-wordmark.svg')} alt="ARTStronomy 2026" width="1318" height="316" />
          <p className="prologue__eyebrow u-mono">UTAR · FACULTY OF CREATIVE INDUSTRIES · FINAL YEAR PROJECT EXHIBITION</p>
        </div>
        <MisregisterTitle as="h1" className="t-mega prologue__h1" intro scrubOut>
          Many visions,<br /><em>one</em> creative<br />universe.
        </MisregisterTitle>
        <p className="prologue__body body">
          Twenty-two final-year artists and designers from Universiti Tunku Abdul Rahman, Sungai Long, open their worlds for three nights in Kuala Lumpur. Branding, web, publishing, advertising and animation, painted into one sky.
        </p>
        <p className="prologue__info u-mono">
          <span>18—20 DEC 2026</span><i><Star /></i><span>11AM—8PM DAILY</span><i><Star /></i><span>GMBB, LEVEL 5, KL</span><i><Star /></i><span>FREE ENTRANCE</span>
        </p>
        <div className="prologue__cta">
          <Pill variant="solid" size="lg" arrow onClick={() => scroller.scrollTo('#visit')}>RSVP</Pill>
          <Pill size="lg" onClick={() => scroller.scrollTo('#gallery')}>Meet the creators</Pill>
        </div>
      </div>
      <div className="prologue__cue u-mono" aria-hidden="true">
        <span>SCROLL TO PLAY THE FILM</span>
        <span className="prologue__line"><i /></span>
      </div>
    </section>
  );
}
