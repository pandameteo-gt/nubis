import { Vector3 } from 'three';
export const now = () => performance.now() / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);
// ---------------------------------------------------------------- audio
let AC = null, master = null, soundOn = true, esVoice = null;
const lastSnd = {};
function initAudio() {
  if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.85;
    const comp = AC.createDynamicsCompressor(); master.connect(comp).connect(AC.destination); }
  if (AC.state === 'suspended') AC.resume();
}
const can = (n, gap) => { const t = now(); if (!AC || !soundOn || (lastSnd[n] && t - lastSnd[n] < gap)) return false; lastSnd[n] = t; return true; };
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f0, f1, dur, vol, when = 0, filt) {
  const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, 0.008, vol, dur); let n = o; if (filt) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt; o.connect(f); n = f; }
  n.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05); return o;
}
function noise(dur, vol, type, f, when = 0, f2) {
  const t = AC.currentTime + when, b = AC.createBuffer(1, Math.ceil(AC.sampleRate * dur), AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = b; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = 1.2; const g = AC.createGain(); env(g, t, 0.02, vol, dur);
  s.connect(fl).connect(g).connect(master); s.start(t);
}
const SFX = {
  boing(a = 0.5) { if (!can('boing', 0.12)) return; const t = AC.currentTime, f = 150 + a * 120;
    const o = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 0.7, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.18);
    l.frequency.value = 11; lg.gain.setValueAtTime(f * 0.18, t); lg.gain.exponentialRampToValueAtTime(1, t + 0.45); l.connect(lg).connect(o.frequency);
    env(g, t, 0.01, 0.22, 0.45); o.connect(g).connect(master); o.start(t); l.start(t); o.stop(t + 0.55); l.stop(t + 0.55); },
  pop(a = 0.5) { if (!can('pop', 0.1)) return; osc('sine', 700 + a * 300, 160, 0.13, 0.25); noise(0.05, 0.08, 'bandpass', 2500); },
  wobble(a) { if (!can('wobble', 0.3)) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(130, t + 0.6);
    l.frequency.value = 16; lg.gain.value = 40 * a; l.connect(lg).connect(o.frequency); env(g, t, 0.01, 0.12 + a * 0.08, 0.6);
    o.connect(g).connect(master); o.start(t); l.start(t); o.stop(t + 0.7); l.stop(t + 0.7); },
  giggle() { if (vbuf['risa']) { if (!voiceBusy() && can('v_risa', 2.5)) playVoice('risa', 0.85); return; } if (!can('giggle', 0.7)) return; for (let i = 0; i < 6; i++) { const f = 980 - i * 60 + Math.random() * 70;
    osc('square', f, f * 0.78, 0.055, 0.035, i * 0.085, 2600); osc('sine', f * 1.5, f * 1.15, 0.055, 0.05, i * 0.085); } },
  laugh() { if (vbuf['risa']) { if (!voiceBusy() && can('v_risa', 2.5)) playVoice('risa', 0.9); return; } if (!can('laugh', 1.2)) return; for (let i = 0; i < 10; i++) { const f = 900 - i * 35 + (i % 2) * 120;
    osc('square', f, f * 0.75, 0.07, 0.035, i * 0.11, 2400); osc('sine', f * 1.5, f, 0.07, 0.05, i * 0.11); } },
  surprise() { if (vbuf['sorpresa']) { if (!voiceBusy() && can('v_sorpresa', 5)) playVoice('sorpresa', 0.9); return; } if (!can('surprise', 0.8)) return; osc('sine', 420, 1100, 0.22, 0.14); osc('triangle', 840, 1700, 0.18, 0.05, 0.02); },
  yawn() { if (vbuf['bostezo']) { if (!voiceBusy() && can('v_bostezo', 3)) playVoice('bostezo', 0.25); return; } if (!can('yawn', 3)) return; const t = AC.currentTime, o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(390, t + 0.5); o.frequency.exponentialRampToValueAtTime(190, t + 1.6);
    f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(1100, t + 0.6); f.frequency.exponentialRampToValueAtTime(450, t + 1.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 1.8); noise(1.2, 0.008, 'bandpass', 1500, 0.3, 500); },
  dizzy() { if (vbuf['mareo']) { if (!voiceBusy() && can('v_mareo', 3)) playVoice('mareo', 0.9); return; } if (!can('dizzy', 2)) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(260, t + 1.4); l.frequency.value = 7; lg.gain.value = 70;
    l.connect(lg).connect(o.frequency); env(g, t, 0.02, 0.12, 1.4); o.connect(g).connect(master); o.start(t); l.start(t); o.stop(t + 1.5); l.stop(t + 1.5);
    [1568, 1976, 2349].forEach((fq, i) => osc('sine', fq, null, 0.25, 0.04, 0.2 + i * 0.18)); },
  relief() { /* sin suspiro: las onomatopeyas de TTS no suenan naturales */ },
  twinkle() { if (!can('twinkle', 1.5)) return; [2093, 2637, 3136, 2637, 3520].forEach((f, i) => osc('sine', f, null, 0.3, 0.05, i * 0.07)); },
  click() { if (!can('click', 0.3)) return; noise(0.03, 0.15, 'highpass', 3000); noise(0.03, 0.12, 'highpass', 3500, 0.12); osc('sine', 1300, 1700, 0.05, 0.05, 0.12); },
  freeze() { if (!can('freeze', 0.2)) return; osc('sine', 1500, 2600, 0.08, 0.15); [2093, 2637, 3136, 4186].forEach((f, i) => osc('sine', f, null, 0.4, 0.045, 0.04 + i * 0.05)); },
  thaw() { if (!can('thaw', 0.3)) return; noise(0.4, 0.1, 'bandpass', 1200, 0, 400); },
  thunder() { if (!can('thunder', 0.8)) return; noise(1.4, 0.35, 'lowpass', 220); noise(0.25, 0.18, 'lowpass', 1000); },
  rain() { noise(2.5, 0.04, 'highpass', 4000); },
  jingle() { if (!can('jingle', 1)) return; [523, 659, 784, 1047, 1319].forEach((f, i) => osc('triangle', f, null, 0.2, 0.12, i * 0.09)); },
  ui() { if (!can('ui', 0.05)) return; osc('sine', 880, 1100, 0.05, 0.06); }
};
let squeak = null;
function squeakStart() { if (!AC || !soundOn || squeak) return; const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = 300; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0; o.connect(f).connect(g).connect(master); o.start(); squeak = { o, g }; }
function squeakSet(s, sp) { if (!squeak) return; const t = AC.currentTime; squeak.o.frequency.setTargetAtTime(230 + s * 700, t, 0.04);
  squeak.g.gain.setTargetAtTime(Math.min(0.05, sp * 0.03), t, 0.05); }
function squeakStop() { if (!squeak) return; const s = squeak; squeak = null; s.g.gain.setTargetAtTime(0, AC.currentTime, 0.03); setTimeout(() => s.o.stop(), 250); }

// voz
function loadVoices() { if (!('speechSynthesis' in window)) return; const vs = speechSynthesis.getVoices();
  esVoice = vs.find(v => /es[-_](MX|US|419|GT|CO)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null; }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function babble(text) { const n = clamp(text.replace(/[^a-záéíóúñ]/gi, '').length / 2 | 0, 3, 10);
  for (let i = 0; i < n; i++) { const f = 560 + Math.random() * 300; osc('square', f, f * (0.8 + Math.random() * 0.5), 0.065, 0.03, i * 0.075, 2200); osc('sine', f * 2, null, 0.065, 0.04, i * 0.075); } }
const bags = {};
function fromBag(key, list) { if (!bags[key] || !bags[key].length) bags[key] = list.slice().sort(() => Math.random() - 0.5); return bags[key].pop(); }
// voces grabadas (Azure u otras): voz/<id>.mp3 — si no existe el archivo, se usa la voz del sistema
export const VOCES = {
  hola: '¡Hola, soy Nubis!', jejeje: '¡Je, je, je!', mis_cachetes: '¡Mis cachetes!', cosquillas: '¡Eso me hizo cosquillas!',
  pronostico: '¡Pronóstico de muchas cosquillas!', chicle: '¡Soy una nube, no un chicle!', evaporando: '¡Me estoy evaporando!',
  lentes: '¡Cuidado con mis lentes!', turbulencia: '¡Qué turbulencia!', se_nublo: '¡Uy, se nubló!', alerta: '¡Alerta de tormenta!',
  otra_vez: '¡Otra vez!', sueter: '¡Mi suéter del INSIVUMEH!', abrigadito: '¡Abrigadito y listo!',
  fijado: '¡Fijado!', soy_libre: '¡Soy libre!', que_alivio: '¡Qué alivio!', mucho_mejor: '¡Mucho mejor!', como_nuevo: '¡Como nuevo!',
  bingo: '¡Bingo!', mision: '¡A la misión meteorológica!', linktree: '¡Enlaces de interés!', adviento: '¡Vamos a abrir el calendario de Adviento!', bot: '¡Pregúntale a Nubis Bot!', navidad: '¡Feliz Navidad!', gorro: '¡Mi gorro navideño!'
};
const EXTRAS = ['risa', 'bostezo', 'sorpresa', 'mareo'];   // sonidos de voz opcionales
const byText = Object.fromEntries(Object.entries(VOCES).map(([k, v]) => [v, k]));
const vbuf = {}; let vsrc = null, vEnd = 0;
const voiceBusy = () => AC && AC.currentTime < vEnd;
export function loadVoiceFiles() {
  if (!AC) return;
  for (const id of [...Object.keys(VOCES), ...EXTRAS]) {
    fetch('voz/' + id + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && AC.decodeAudioData(b)).then(buf => { if (buf) vbuf[id] = buf; }).catch(() => {});
  }
}
export function voiceDur(id) { return vbuf[id] ? vbuf[id].duration : 0; }
export function playVoice(id, vol = 1) {
  if (!AC || !soundOn || !vbuf[id]) return false;
  try { if (vsrc) vsrc.stop(); } catch (e) {}
  const s = AC.createBufferSource(), g = AC.createGain(), t0 = AC.currentTime, d = vbuf[id].duration; s.buffer = vbuf[id];
  g.gain.setValueAtTime(vol, t0); g.gain.setValueAtTime(vol, t0 + Math.max(0, d - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t0 + d);   // sin "clic" al final
  s.connect(g).connect(master); s.start(t0); vsrc = s; vEnd = t0 + d; return true;
}
let lastVoice = 0, bubbleT = 0;
function say(text, { voice = true, force = false } = {}) {
  const t = now(); if (!force && t - lastVoice < 2.6) return; lastVoice = t;
  const b = $('bubble'); b.textContent = text; b.classList.add('show'); clearTimeout(bubbleT); bubbleT = setTimeout(() => b.classList.remove('show'), 2000);
  if (!soundOn || !AC) return;
  const id = byText[text]; if (id && playVoice(id)) return;
  return;   // sin voz del sistema: Nubis solo habla con sus grabaciones (si falta una, solo la burbuja)
  if (esVoice) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/[¡!¿?«»]/g, ''));
    u.voice = esVoice; u.lang = esVoice.lang; u.pitch = 1.9; u.rate = 1.12; speechSynthesis.speak(u); } catch (e) { babble(text); } }
  else babble(text);
}
const LINES = {
  cachete: ['¡Je, je, je!', '¡Mis cachetes!', '¡Eso me hizo cosquillas!', '¡Pronóstico de muchas cosquillas!'],
  estira: ['¡Soy una nube, no un chicle!', '¡Me estoy evaporando!'],
  lentes: ['¡Cuidado con mis lentes!'],
  mareo: ['¡Qué turbulencia!'],
  tormenta: ['¡Pronóstico de muchas cosquillas!', '¡Uy, se nubló!', '¡Alerta de tormenta!'],
  suelta: ['¡Qué alivio!', '¡Mucho mejor!', '¡Otra vez!'],
  hola: ['¡Hola, soy Nubis!']
};

export { initAudio, SFX, squeakStart, squeakSet, squeakStop, say, fromBag, LINES, loadVoices, setSound, getSound };
function setSound(v){ soundOn=v; } function getSound(){ return soundOn; }
