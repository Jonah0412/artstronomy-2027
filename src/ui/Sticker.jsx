import { useEffect, useRef, useState } from 'react';
import { asset } from '../lib/asset.js';
import { stickerByN } from '../data/stickers.js';
import { useReducedMotion } from '../lib/useReducedMotion.js';
import { u } from '../lib/useMedia.js';

// A Hoshi sticker. `n` is 1..16. The GIF only plays while it is on screen (its still otherwise,
// and always under reduced motion), and is never drawn larger than 240px.
export function Sticker({ n, size = 96, className = '', style, alt = '', lazy = true }) {
  const rm = useReducedMotion();
  const ref = useRef(null);
  const [onScreen, setOnScreen] = useState(false);
  const s = stickerByN[n];
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <img ref={ref} className={`sticker ${className}`} src={asset(rm || !onScreen ? s.still : s.gif)} alt={alt} aria-hidden={alt ? undefined : true}
      width={480} height={480} loading={lazy ? 'lazy' : 'eager'} decoding="async" draggable="false"
      style={{ width: u(size), height: u(size), ...style }} />
  );
}

// Sticker-08 loop sprite: a 10×10 grid of 256px cells (100 frames) driven at 24 fps. Pauses off-screen / under reduced motion.
export function StickerSprite({ size = 200, fps = 24, className = '' }) {
  const ref = useRef(null);
  const rm = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (rm) return undefined;
    let raf = 0, last = 0, f = 0;
    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 1000 / fps) return;
      last = t; f = (f + 1) % 100;
      el.style.backgroundPosition = `${(f % 10) * 11.111}% ${Math.floor(f / 10) * 11.111}%`;
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(loop);
    });
    io.observe(el);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [rm, fps]);
  const style = rm
    ? { backgroundImage: `url(${asset('stickers/sticker-08.png')})`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }
    : { backgroundImage: `url(${asset('stickers/sticker-08-loop.webp')})`, backgroundSize: '1000% 1000%', backgroundPosition: '0% 0%' };
  return <div ref={ref} className={`sticker-sprite ${className}`} aria-hidden="true" style={{ width: u(size), height: u(size), ...style }} />;
}
