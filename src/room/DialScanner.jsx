import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { asset } from '../lib/asset.js';
import { mountRadioScanner } from '../radio/radio-scanner.js';
import { startHandTracking } from '../cosmic/hand-tracking.js';
import '../radio/radio-scanner.css';
import '../radio/radio-dial.css';
import Pill from '../ui/Pill.jsx';

// The radio scanner, inside the wireless's round dial (or as a full-screen brass sheet on
// small screens). The camera is only asked for by "Turn on camera", shows a mirrored preview
// while it runs, and is released when this closes, when the room closes, and when the tab is hidden.
export default function DialScanner({ sheet, dialRef, onClose }) {
  const host = useRef(null);
  const video = useRef(null);
  const scanner = useRef(null);
  const camera = useRef(null); // { cancelled, stream, tracking }
  const [slot, setSlot] = useState(null);
  const [hands, setHands] = useState({ state: 'off', text: '' });

  const stopCamera = useCallback(() => {
    const current = camera.current;
    camera.current = null;
    if (!current) return;
    current.cancelled = true;
    current.tracking?.stop();
    current.stream?.getTracks().forEach((track) => track.stop());
    if (video.current) video.current.srcObject = null;
    scanner.current?.setHand(null);
  }, []);

  useEffect(() => {
    const view = mountRadioScanner(host.current, { variant: sheet ? 'panel' : 'dial', wordmark: asset('assets/artstronomy-wordmark.svg') });
    scanner.current = view;
    setSlot(view.handControlSlot);
    return () => { view.destroy(); scanner.current = null; setSlot(null); };
  }, [sheet]);

  useEffect(() => {
    const onHidden = () => { if (document.hidden) { stopCamera(); setHands({ state: 'off', text: '' }); } };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', stopCamera);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', stopCamera);
      stopCamera();
    };
  }, [stopCamera]);

  async function startCamera() {
    const current = { cancelled: false };
    camera.current = current;
    setHands({ state: 'loading', text: 'Starting camera and hand tracking…' });
    const fail = () => {
      if (current.cancelled) return;
      stopCamera();
      setHands({ state: 'error', text: 'Camera unavailable. You can still tune with the dial.' });
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (current.cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
      current.stream = stream;
      video.current.srcObject = stream;
      video.current.play().catch(() => {});
      const tracking = await startHandTracking({
        video: video.current,
        mirrored: true,
        assetRoot: asset('mediapipe'),
        visionModule: import('@mediapipe/tasks-vision'),
        onHand: (hand) => { if (!current.cancelled) scanner.current?.setHand(hand); },
        onStatus: (text) => { if (!current.cancelled) scanner.current?.setTrackingStatus(text); },
        onState: (next) => { if (!current.cancelled) setHands(next); },
      });
      if (current.cancelled) tracking.stop(); else current.tracking = tracking;
    } catch (err) {
      console.warn('Hand control unavailable', err);
      fail();
    }
  }

  const on = !['off', 'error'].includes(hands.state);
  const label = on ? 'Turn off camera' : hands.state === 'error' ? 'Try camera again' : 'Turn on camera';
  const seeing = hands.state === 'detected' ? 'Hand found' : hands.state === 'ready' ? 'Show your hand' : hands.state === 'waiting' ? 'Camera paused' : 'Starting…';

  return (
    <>
      <div ref={sheet ? undefined : dialRef} className={sheet ? `room-sheet ${on ? 'has-camera' : ''}` : 'room-dial'} role="group" aria-label="Radio scanner">
        <div ref={host} className="room-dial__face" />
      </div>
      <figure className={`room-camera ${on ? 'is-on' : ''} ${sheet ? 'room-camera--sheet' : ''}`} aria-hidden="true">
        <video ref={video} muted playsInline autoPlay tabIndex={-1} />
        <figcaption>{seeing}</figcaption>
      </figure>
      <Pill variant="solid" className={`room__back ${sheet ? 'room__back--sheet' : ''}`} onClick={onClose}>Back to the desk</Pill>
      {slot && createPortal(
        <>
          <button type="button" aria-pressed={on} onClick={() => { if (on) { stopCamera(); setHands({ state: 'off', text: '' }); } else startCamera(); }}>{label}</button>
          <span role="status">{hands.text}</span>
        </>,
        slot,
      )}
    </>
  );
}
