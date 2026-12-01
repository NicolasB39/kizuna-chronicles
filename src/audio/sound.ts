import { store } from '../game/store';

/**
 * Sons générés avec la Web Audio API (aucun fichier à télécharger) :
 * effets courts, musique d'ambiance par chapitre et vibrations.
 * Le navigateur n'autorise le son qu'après un premier toucher : on attend ce geste.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): AudioContext | null {
  if (!ctx) return null;
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** À appeler une fois : prépare l'audio au premier geste de l'utilisateur */
export function initAudio() {
  const unlock = () => {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    void ctx.resume();
    syncMusic();
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') void ctx.suspend();
    else void ctx.resume();
  });
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; slide?: number } = {}) {
  const a = audio();
  if (!a || !master) return;
  const t = a.currentTime + (opts.at ?? 0);
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (opts.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * opts.slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.2, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.15, at = 0, hp = 800) {
  const a = audio();
  if (!a || !master) return;
  const t = a.currentTime + at;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export type Sfx = 'hit' | 'crit' | 'ult' | 'coin' | 'tap' | 'win' | 'lose' | 'break' | 'summon' | 'reveal-R' | 'reveal-SR' | 'reveal-SSR' | 'reveal-UR' | 'levelup';

let lastHit = 0;

export function sfx(name: Sfx) {
  if (!store.s.settings.sfx || !ctx) return;
  switch (name) {
    case 'hit': {
      // Pas plus d'un « tac » toutes les 60 ms, sinon c'est du bruit
      const now = performance.now();
      if (now - lastHit < 60) return;
      lastHit = now;
      noise(0.07, 0.08, 0, 1500);
      tone(180, 0.08, { type: 'square', vol: 0.05, slide: 0.5 });
      break;
    }
    case 'crit':
      noise(0.12, 0.14, 0, 900);
      tone(520, 0.15, { type: 'sawtooth', vol: 0.06, slide: 0.4 });
      break;
    case 'ult':
      tone(330, 0.5, { type: 'sawtooth', vol: 0.05, slide: 3 });
      noise(0.4, 0.06, 0.05, 2500);
      tone(880, 0.3, { type: 'triangle', vol: 0.08, at: 0.35 });
      break;
    case 'break':
      noise(0.3, 0.2, 0, 400);
      tone(120, 0.4, { type: 'square', vol: 0.08, slide: 0.5 });
      break;
    case 'coin':
      tone(1320, 0.08, { type: 'square', vol: 0.04 });
      tone(1760, 0.12, { type: 'square', vol: 0.04, at: 0.06 });
      break;
    case 'tap':
      tone(660, 0.07, { type: 'triangle', vol: 0.08 });
      break;
    case 'levelup':
      [523, 659, 784].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.08, at: i * 0.06 }));
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.1, at: i * 0.1 }));
      break;
    case 'lose':
      [392, 330, 262].forEach((f, i) => tone(f, 0.3, { type: 'sine', vol: 0.1, at: i * 0.15 }));
      break;
    case 'summon':
      tone(220, 1.1, { type: 'sine', vol: 0.12, slide: 4 });
      noise(1, 0.03, 0, 3000);
      break;
    case 'reveal-R':
      tone(784, 0.15, { type: 'triangle', vol: 0.06 });
      break;
    case 'reveal-SR':
      [784, 988].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.08, at: i * 0.07 }));
      break;
    case 'reveal-SSR':
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.1, at: i * 0.07 }));
      break;
    case 'reveal-UR':
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.1, at: i * 0.06 }));
      noise(0.8, 0.05, 0.2, 4000);
      break;
  }
}

export function vibrate(pattern: number | number[]) {
  if (!store.s.settings.vibrate || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* non supporté */
  }
}

// ---------- Musique d'ambiance : petite mélodie pentatonique générée, une gamme par chapitre ----------

const SCALES = [
  [261.6, 293.7, 329.6, 392, 440], // forêt : do majeur pentatonique
  [293.7, 349.2, 392, 440, 523.3], // temple
  [329.6, 392, 440, 493.9, 587.3], // neige
  [220, 261.6, 293.7, 329.6, 392], // cratère : la mineur pentatonique
  [246.9, 293.7, 329.6, 370, 440], // cité nocturne
];

let musicTimer = 0;
let chapterScale = 0;
let step = 0;
let noteIdx = 2;

export function setMusicChapter(chapter: number) {
  chapterScale = (chapter - 1) % SCALES.length;
}

function playStep() {
  const a = audio();
  if (!a || !master || document.visibilityState === 'hidden') return;
  const scale = SCALES[chapterScale];
  // Basse douce toutes les 8 croches, mélodie en marche aléatoire
  if (step % 8 === 0) tone(scale[0] / 2, 1.6, { type: 'sine', vol: 0.05 });
  if (Math.random() < 0.7) {
    noteIdx = Math.max(0, Math.min(scale.length * 2 - 1, noteIdx + Math.round(Math.random() * 4 - 2)));
    const f = scale[noteIdx % scale.length] * (noteIdx >= scale.length ? 2 : 1);
    tone(f, 0.45, { type: 'triangle', vol: 0.035 });
  }
  step++;
}

/** Démarre ou arrête la musique selon le réglage */
export function syncMusic() {
  clearInterval(musicTimer);
  musicTimer = 0;
  if (store.s.settings.music && ctx) musicTimer = window.setInterval(playStep, 320);
}
