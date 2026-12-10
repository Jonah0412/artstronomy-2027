import { PROGRAMME } from './programme.js';

// FAQ #3 is generated from PROGRAMME so it can never drift from the schedule.
const fixSpelling = (s) => s.replace('Astrophotohraphy', 'Astrophotography'); // display-only fix of a known source typo
const clock = (t) => t.replace(/\s?([AP])\.M\./, ' $1M').replace(/^(\d+):00/, '$1:00');

function talksAnswer() {
  const parts = PROGRAMME.map((day) => {
    const talks = day.items.filter((it) => it[2]?.talk);
    if (!talks.length) return null;
    const list = talks.map((it) => `${it[1].replace('Talk Session by ', '')} at ${clock(it[0])} (${fixSpelling(it[2].talk)})`);
    return `${day.label.replace(' Dec', ' Dec')}: ${list.join(' and ')}.`;
  }).filter(Boolean);
  return parts.join(' ');
}

export const FAQ = [
  { q: 'Is it really free?', a: 'Yes. Entrance is free for everyone, all three nights.' },
  { q: 'Do I need to RSVP?', a: 'No, walk-ins are welcome. RSVPing just helps us plan, and you get a star on the chart.' },
  { q: 'When are the talks?', a: talksAnswer() },
  { q: 'Can I buy merchandise?', a: 'Yes. The merch booth opens at 11:00 AM on Friday 18 Dec and stays open through the exhibition.' },
  { q: 'Who is exhibiting?', a: "22 final-year students from UTAR's Faculty of Creative Industries: 18 from Graphic Design & Multimedia and 4 from Digital Animation." },
  { q: 'Where exactly is it?', a: 'Level 5, GMBB, Kuala Lumpur. Look for the stars.' },
  { q: "What's the AR poster?", a: 'Point your phone at our printed poster and Hoshi comes alive.', link: { label: 'Open the living poster →', ar: true } },
];
