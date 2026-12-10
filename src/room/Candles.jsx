import { StickerSprite } from '../ui/Sticker.jsx';

// The room's loading note.
export default function Candles() {
  return (
    <div className="room-candles" role="status">
      <StickerSprite size={96} />
      <p className="u-mono">Lighting the candles…</p>
    </div>
  );
}
