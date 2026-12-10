import { useEffect, useRef, useState } from 'react';
import { asset } from '../lib/asset.js';
import { bus, scroller } from '../lib/bus.js';
import { getExhibitionState, headerLabel } from '../lib/countdown.js';
import Pill from './Pill.jsx';
import Timecode from './Timecode.jsx';
import Star from './Star.jsx';
import { roomEntryProps } from '../room/entry.js';
import { MenuSheet } from './ChapterRail.jsx';
import { useIsDesktop, useIsMobile } from '../lib/useMedia.js';

// `plain` (the 404 page): no countdown, no timecode, and the buttons are links back to the site.
export default function Header({ plain = false }) {
  const ref = useRef(null);
  const [label, setLabel] = useState(() => headerLabel(getExhibitionState()));
  const [menu, setMenu] = useState(false);
  const desktop = useIsDesktop();
  const mobile = useIsMobile();

  useEffect(() => {
    const id = setInterval(() => setLabel(headerLabel(getExhibitionState())), 1000);
    const off = bus.on('scroll', ({ y }) => ref.current?.classList.toggle('is-scrolled', y > 120));
    return () => { clearInterval(id); off(); };
  }, []);

  const wordmark = <img src={asset('assets/artstronomy-wordmark.svg')} alt="ARTStronomy" width="1318" height="316" />;

  return (
    <>
      <header ref={ref} className={`header ${plain ? 'is-scrolled' : ''}`}>
        {plain ? (
          <a className="header__logo" aria-label="ARTStronomy 2026 — home" href={import.meta.env.BASE_URL}>{wordmark}</a>
        ) : (
          <button type="button" className="header__logo" aria-label="ARTStronomy 2026 — back to the top" onClick={() => scroller.scrollTo(0, { duration: 1.6 })}>{wordmark}</button>
        )}
        {desktop && !plain && <Timecode />}
        <div className="header__right">
          {plain ? <Pill variant="solid" arrow href={`${import.meta.env.BASE_URL}#visit`}>RSVP</Pill> : (
            <>
              {!mobile && (
                <Pill className="header__room" aria-label="Step inside the observatory" {...roomEntryProps}>
                  <Star /> <span className="header__roomtext">Hoshi's study</span>
                </Pill>
              )}
              <Pill static className="header__count" aria-live="off">{label}</Pill>
              {mobile
                ? <Pill className="header__menu" aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}>Menu</Pill>
                : <Pill variant="solid" arrow onClick={() => scroller.scrollTo('#visit')}>RSVP</Pill>}
            </>
          )}
        </div>
      </header>
      {mobile && !plain && <MenuSheet open={menu} onClose={() => setMenu(false)} />}
    </>
  );
}
