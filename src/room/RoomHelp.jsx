import { useEffect, useRef, useState } from 'react';
import { isHandheld } from '../immersive/device-look.js';
import Pill from '../ui/Pill.jsx';

// A short "how to look around" note. It fades by itself, and the ? button brings it back.
export default function RoomHelp({ motion, onMotion }) {
  const handheld = isHandheld();
  const [open, setOpen] = useState(true);
  const box = useRef(null);
  useEffect(() => {
    if (!open || motion === 'permission') return undefined; // stays while it is asking for motion access
    const timer = setTimeout(() => { if (!box.current?.contains(document.activeElement)) setOpen(false); }, 6000);
    return () => clearTimeout(timer);
  }, [open, motion]);

  const text = handheld
    ? `${motion === 'active' ? 'Turn your device to look around.' : 'Drag to look around.'} Tap an object to open it.`
    : 'Drag or use the arrow keys to look around. Click an object to open it.';

  return (
    <div ref={box} className="room-help">
      {open && (
        <div className="room-help__bubble">
          <p role="status">{text}</p>
          {handheld && ['permission', 'denied', 'off'].includes(motion) && <Pill variant="solid" onClick={() => onMotion(true)}>Enable motion look</Pill>}
          {motion === 'active' && <Pill onClick={() => onMotion(false)}>Use touch look</Pill>}
          {motion === 'denied' && <p>Motion access wasn’t granted. Dragging still works.</p>}
        </div>
      )}
      <button type="button" className="room-help__toggle" aria-label="How to look around" aria-expanded={open} onClick={() => setOpen(!open)}>?</button>
    </div>
  );
}
