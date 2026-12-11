// Sound button: an original ambient piece made live in the browser (slow pad chords, soft bells, a low drone).
// No audio files and no copyrighted music. Ported from the test page v12, lines 1505-1527.
import { $, API } from '../core.js';

let AC = null;
const SND = { on: false, master: null, bus: null, dly: null, next: 0, ci: 0, bell: 0, timer: 0 };
const CHORDS = [[146.83, 185, 220, 277.18, 329.63], [123.47, 146.83, 185, 220, 277.18], [98, 146.83, 185, 246.94, 277.18], [110, 164.81, 220, 246.94, 329.63]];
const BELLS = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];

function sndInit() {
  AC = new (window.AudioContext || window.webkitAudioContext)();
  const m = AC.createGain(); m.gain.value = 0;
  const comp = AC.createDynamicsCompressor(); m.connect(comp); comp.connect(AC.destination);
  const len = AC.sampleRate * 3.6 | 0, buf = AC.createBuffer(2, len, AC.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
  const rev = AC.createConvolver(); rev.buffer = buf;
  const wet = AC.createGain(); wet.gain.value = 0.6; rev.connect(wet); wet.connect(m);
  const dry = AC.createGain(); dry.gain.value = 0.45; dry.connect(m);
  const bus = AC.createGain(); bus.connect(dry); bus.connect(rev);
  const dly = AC.createDelay(2); dly.delayTime.value = 0.46;
  const fb = AC.createGain(); fb.gain.value = 0.36; dly.connect(fb); fb.connect(dly); dly.connect(rev);
  const dr = AC.createOscillator(); dr.type = 'sine'; dr.frequency.value = 73.42;
  const dg = AC.createGain(); dg.gain.value = 0.05; dr.connect(dg); dg.connect(bus); dr.start();
  Object.assign(SND, { master: m, bus, dly, next: AC.currentTime + 0.1, bell: AC.currentTime + 1.5 });
}

function sndChord(t, fs) {
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1300, t + 5); lp.frequency.linearRampToValueAtTime(600, t + 11); lp.Q.value = 0.6;
  const g = AC.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 3.5); g.gain.setValueAtTime(0.05, t + 8); g.gain.linearRampToValueAtTime(0, t + 12);
  lp.connect(g); g.connect(SND.bus);
  fs.forEach((f, i) => [-6, 6].forEach((dt2) => {
    const o = AC.createOscillator(); o.type = i === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = dt2;
    const og = AC.createGain(); og.gain.value = i === 0 ? 0.5 : 0.18;
    o.connect(og); og.connect(lp); o.start(t); o.stop(t + 12.2);
  }));
}

function sndBell(t) {
  const f = BELLS[Math.random() * BELLS.length | 0], g = AC.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + 3.2);
  g.connect(SND.bus); g.connect(SND.dly);
  [[1, 1], [2.01, 0.25], [3.02, 0.08]].forEach(([k, a]) => {
    const o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f * k;
    const og = AC.createGain(); og.gain.value = a;
    o.connect(og); og.connect(g); o.start(t); o.stop(t + 3.3);
  });
}

function sndTick() {
  if (!SND.on) return;
  const now = AC.currentTime;
  while (SND.next < now + 1) { sndChord(SND.next, CHORDS[SND.ci++ % CHORDS.length]); SND.next += 9; }
  while (SND.bell < now + 1) { if (Math.random() < 0.8) sndBell(SND.bell); SND.bell += 1.1 + Math.random() * 2.6; }
}

export function init() {
  $('#snd').addEventListener('click', () => {
    try {
      if (!AC) sndInit();
      const on = !SND.on;
      SND.on = on;
      const b = $('#snd');
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
      if (on) {
        AC.resume();
        SND.next = Math.max(SND.next, AC.currentTime + 0.05);
        SND.bell = Math.max(SND.bell, AC.currentTime + 1.2);
        sndTick();
        clearInterval(SND.timer);
        SND.timer = setInterval(sndTick, 300);
        SND.master.gain.cancelScheduledValues(AC.currentTime);
        SND.master.gain.setTargetAtTime(0.9, AC.currentTime, 0.8);
      } else {
        SND.master.gain.setTargetAtTime(0, AC.currentTime, 0.5);
        clearInterval(SND.timer);
      }
    } catch (e) {
      API.toast?.('Sound is not available here.');
    }
  });
}
