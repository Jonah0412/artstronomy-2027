import { useEffect, useRef } from 'react';
import { asset } from '../lib/asset.js';

// Added inside the poster page on small screens, where its start button sat below the fold.
const PHONE_STYLE = `@media (max-width: 760px), (max-height: 600px) {
  #intro .actions { position: fixed; left: 16px; right: 16px; bottom: max(16px, env(safe-area-inset-bottom)); z-index: 20; margin: 0; }
  #intro #start { width: 100%; min-height: 56px; box-shadow: 0 0 0 6px rgba(22,31,48,.92), 0 10px 30px rgba(0,0,0,.6); }
  #intro { padding-bottom: 96px; }
}`;

// The living AR poster, full screen, through the telescope's eyepiece.
export default function PosterView({ onClose }) {
  const frame = useRef(null);
  const observer = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  // Only the same-origin poster frame can ask to be closed.
  useEffect(() => {
    const receive = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'artstronomy:poster-close') close.current();
    };
    window.addEventListener('message', receive);
    return () => { window.removeEventListener('message', receive); observer.current?.disconnect(); };
  }, []);

  // public/ar-poster ships byte for byte, so its old "spaceship" wording is changed from here.
  function relabel() {
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    const style = doc.createElement('style');
    style.textContent = PHONE_STYLE;
    doc.head.append(style);
    const fix = () => {
      for (const selector of ['#back-to-ship', '#close']) {
        const el = doc.querySelector(selector);
        if (el && /spaceship/i.test(el.textContent)) el.textContent = 'Back to the study';
      }
    };
    fix();
    observer.current?.disconnect();
    observer.current = new MutationObserver(fix);
    observer.current.observe(doc.body, { subtree: true, childList: true, characterData: true });
    frame.current.focus({ preventScroll: true });
  }

  return (
    <div className="room-poster">
      <button type="button" className="room-poster__escape pill pill--solid" onClick={onClose}>Back to the study</button>
      <iframe ref={frame} title="ARTStronomy AR Poster scanner" src={asset('ar-poster/index.html?embedded=1')} allow="camera" onLoad={relabel} />
    </div>
  );
}
