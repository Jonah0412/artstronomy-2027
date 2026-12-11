// Plan your visit: the sheet with the poster, the dates, the venue and the three nights.
// Ported from the test page v12, lines 1496-1504. Copy is unchanged.
import { gsap } from 'gsap';
import { S, $, RM, API, asset } from '../core.js';
import { DAYS } from '../data/nights.js';

function sheetHTML() {
  return `<div class="mx-auto max-w-6xl px-5 md:px-10 pt-[max(18px,env(safe-area-inset-top))] pb-16">
  <div class="flex items-center justify-between mb-8 md:mb-12"><b class="font-plex text-[12px] tracking-[.2em] text-gold font-medium">PLAN YOUR VISIT</b><button class="mx" id="visitX" aria-label="Close"><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>
  <div class="grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 md:gap-16 items-start">
    <figure class="vposter m-0 rounded-[28px] bg-moon p-2.5 shadow-[0_30px_80px_rgba(0,0,0,.55)] -rotate-2 max-w-[440px] mx-auto w-full"><img src="${asset('poster.webp')}" alt="ARTStronomy 2026 poster" class="block w-full rounded-[20px]"></figure>
    <div>
      <h2 class="vh font-disp font-normal m-0 leading-[.92] text-[clamp(56px,9vw,124px)] tracking-[-.02em]" data-rb="split">18–20 <em class="text-gold">December</em></h2>
      <p class="mt-5 mb-0 text-[17px] leading-relaxed text-moon/70 max-w-[44ch]">Three days of student work, talks and stickers at GMBB in Kuala Lumpur. Come any day; the talks are on the afternoons below.</p>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8">
        <div class="vcard rounded-2xl border border-moon/15 bg-moon/[.04] p-4"><span class="font-plex text-[11px] tracking-[.16em] text-moon/50">HOURS</span><b class="block mt-2 font-disp font-normal text-[24px] leading-tight">11 AM to 8 PM</b><small class="text-moon/55 text-[13px]">Every day</small></div>
        <div class="vcard rounded-2xl border border-moon/15 bg-moon/[.04] p-4"><span class="font-plex text-[11px] tracking-[.16em] text-moon/50">VENUE</span><b class="block mt-2 font-disp font-normal text-[24px] leading-tight">GMBB, Level 5</b><small class="text-moon/55 text-[13px]">Kuala Lumpur</small></div>
        <div class="vcard rounded-2xl border border-moon/15 bg-moon/[.04] p-4"><span class="font-plex text-[11px] tracking-[.16em] text-moon/50">ADDRESS</span><b class="block mt-2 font-body font-medium text-[15px] leading-snug">2 Jalan Robertson, 50150 Kuala Lumpur</b></div>
      </div>
    </div>
  </div>
  <h3 class="font-plex text-[12px] tracking-[.2em] text-gold font-medium mt-14 mb-4">THE THREE NIGHTS</h3>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">${DAYS.map((d, i) => `<article class="vcard relative overflow-hidden rounded-[22px] bg-moon text-night p-5 md:p-6 min-h-[220px] flex flex-col">
    <span class="font-plex text-[11px] tracking-[.16em] text-night/60">${d.label.toUpperCase()}</span><b class="font-disp font-normal text-[40px] leading-none mt-2">${d.h}</b>
    <ul class="list-none p-0 mt-auto mb-0 pt-6 grid gap-2">${d.items.filter((t) => t[2]).map((t) => `<li class="border-t border-night/15 pt-2"><span class="font-plex text-[11px] text-night/55">${t[0]}</span><span class="block font-semibold text-[15px] leading-snug">${t[1]}</span>${t[3] ? `<span class="block text-[13px] text-night/65">${t[3]}</span>` : ''}</li>`).join('')}</ul>
    <span class="absolute right-4 top-3 font-disp text-[64px] leading-none text-gold/90" aria-hidden="true">0${i + 1}</span></article>`).join('')}</div>
  <div class="flex flex-wrap gap-3 mt-10"><button class="vback h-12 px-6 rounded-full bg-gold text-night font-semibold" id="visitBack">Back to the journey</button></div>
</div>`;
}

export function openVisit() {
  API.closeAll?.();
  const m = $('#visitM');
  m.classList.add('on');
  S.modal = true;
  $('#visitBody').scrollTop = 0;
  if (!RM) {
    gsap.fromTo('#visitM', { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out', clearProps: 'opacity' });
    gsap.fromTo('#visitM .vposter', { y: 70, rotate: -9, opacity: 0 }, { y: 0, rotate: -2, opacity: 1, duration: 1.1, ease: 'power3.out' });
    gsap.fromTo('#visitM .vcard', { y: 36, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.07, delay: 0.25, duration: 0.8, ease: 'power3.out' });
  }
  setTimeout(() => $('#visitX').focus({ preventScroll: true }), 60);
}

export function init() {
  $('#visitBody').innerHTML = sheetHTML();
  // close control and the back button both close every modal (Escape is handled in scroll.js, which calls closeAll)
  $('#visitBody').addEventListener('click', (e) => {
    if (e.target.closest('#visitX, #visitBack')) API.closeAll?.();
  });
  API.openVisit = openVisit;
}
