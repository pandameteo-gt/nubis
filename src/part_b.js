
shadow.geometry = new PlaneGeometry(1.7, 1.1); shadow.position.y = -0.985;

// ---------------------------------------------------------------- carga del modelo
const texLoader = new TextureLoader();
function loadTex(url) { return new Promise((res, rej) => texLoader.load(url, t => { t.colorSpace = NoColorSpace; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); res(t); }, undefined, rej)); }
const progressEl = $('loading');
async function fetchProgress(url) {
  const r = await fetch(url); const total = +r.headers.get('content-length') || 0;
  if (!r.body || !total) return r.arrayBuffer();
  const reader = r.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; progressEl.textContent = `Cargando a Nubis… ${Math.round(got / total * 100)}%`; }
  const out = new Uint8Array(got); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out.buffer;
}
function loadModel() { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'model.js';
  s.onload = () => { const b = atob(window.NUBIS_MODEL); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); window.NUBIS_MODEL = null; res(u.buffer); };
  s.onerror = rej; document.head.appendChild(s); }); }
(async () => {
  const [buf, rigJ, tex, logoTex] = await Promise.all([loadModel(), fetch('rig.json').then(r => r.json()), loadTex('nubis_base.webp'), loadTex('logo.webp')]);
  rig = rigJ; U.map.value = tex; U.logo.value = logoTex; U.uLogoC.value.set(rig.logo.c[0], rig.logo.c[1]); U.uLogoR.value = rig.logo.r;
  const dv = new DataView(buf);
  const magic = String.fromCharCode(...new Uint8Array(buf, 0, 4)); if (magic !== 'NUB5') throw new Error('modelo inválido');
  function parseMesh(off) {
    const n = dv.getUint32(off, true), ni = dv.getUint32(off + 4, true), i32 = dv.getUint32(off + 8, true);
    const lo = [0, 1, 2].map(i => dv.getFloat32(off + 12 + i * 4, true)), sc = [0, 1, 2].map(i => dv.getFloat32(off + 24 + i * 4, true));
    off += 36;
    const q = new Uint16Array(buf.slice(off, off + n * 6)); off += n * 6;
    const qn = new Int8Array(buf.slice(off, off + n * 3)); off += n * 3; off += (4 - (off % 4)) % 4;
    const ex = new Uint8Array(buf.slice(off, off + n * 4)); off += n * 4;
    const ex2 = new Uint8Array(buf.slice(off, off + n * 4)); off += n * 4;
    const idx = i32 ? new Uint32Array(buf.slice(off, off + ni * 4)) : new Uint16Array(buf.slice(off, off + ni * 2)); off += ni * (i32 ? 4 : 2); off += (4 - (off % 4)) % 4;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { pos[i * 3 + a] = lo[a] + q[i * 3 + a] / 65535 * sc[a]; nor[i * 3 + a] = qn[i * 3 + a] / 127; }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('aux', new BufferAttribute(ex, 4, true)); g.setAttribute('aux2', new BufferAttribute(ex2, 4, true)); g.setIndex(new BufferAttribute(idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return { g, n, pos, ex, ex2, off };
  }
  const B = parseMesh(4), SW = parseMesh(B.off), XM = parseMesh(SW.off);
  xmasMesh.geometry = XM.g;
  for (const k of ['position', 'normal', 'aux', 'aux2']) geo.setAttribute(k, B.g.attributes[k]); geo.setIndex(B.g.index); geo.computeBoundingSphere(); geo.computeBoundingBox();
  sweaterMesh.geometry = SW.g;
  const ex = B.ex, ex2 = B.ex2, n = B.n, pos = B.pos;
  U.uArt.value.set(rig.art.k, rig.art.yn, rig.art.yImg, rig.art.xImg); SU.uArt.value.copy(U.uArt.value);
  U.uHem.value = rig.hem; U.uCN.value = rig.cn; buildHat();
  NVERT = n; restPos = pos; auxArr = ex; auxArr2 = ex2;
  GC.z = rig.gz; BEND = rig.bend; buildFrames(); glasses.rotation.x = Math.atan(rig.tilt || 0);
  buildTemples();
  glassesPivot.position.copy(GC);
  ready = true; progressEl.classList.add('hidden');
})().catch(e => { progressEl.textContent = 'No se pudo cargar a Nubis 😢'; console.error(e); });

// deformación en CPU (misma fórmula que el shader) para anclar los lentes
function dispAt(p, hd, out) {
  out.set(0, 0, 0);
  for (const h of handles) { const dx = p.x - h.c.x, dy = p.y - h.c.y, dz = p.z - h.c.z; const L = Math.hypot(dx, dy, dz), q = L / h.r; if (q >= 1) continue;
    const m = h.head ? sstep(0.25, 0.75, hd) : 1 - sstep(0.25, 0.75, hd); const t = clamp((q - 0.25) / 0.75, 0, 1); const w = (1 - t * t * (3 - 2 * t)) * m;
    out.x += w * h.o.x; out.y += w * h.o.y; out.z += w * h.o.z; }
  return out;
}
function sstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

// ---------------------------------------------------------------- regiones
const REG = {
  cachete: { r: 0.36, line: 'cachete' }, cima: { r: 0.46 }, frente: { r: 0.36 }, lobulo: { r: 0.38 }, contorno: { r: 0.36 }, nuca: { r: 0.46 },
  bufanda: { r: 0.3, body: true }, brazo: { r: 0.24, body: true }, pies: { r: 0.25, body: true }
};
function regionFor(p, hd, part) {
  if (hd < 0.5) return part === 3 ? 'brazo' : part === 4 ? 'pies' : 'bufanda';
  if (p.z < -0.05) return 'nuca';
  const u = p.x * 0.5 + 0.5, v = 0.5 - p.y * 0.5;
  if (v < 0.15) return 'cima';
  if (v < 0.24 && u > 0.3 && u < 0.7) return 'frente';
  if (v < 0.37) return (u < 0.24 || u > 0.76) ? 'lobulo' : 'frente';
  if (u < 0.36 || u > 0.64) return 'cachete';
  return 'contorno';
}

// ---------------------------------------------------------------- cámara y vista
const cam = { rx: 0, ry: 0, trx: 0, try: 0, zoom: 1, tzoom: 1, dist: 6, auto: false, mode: 'libre' };
// ?encuadre=1.4 aleja la cámara (Nubis completo), p. ej. en el descansapantallas de Nubis App en pantallas bajas
const ENCUADRE = Math.min(3, Math.max(0.5, parseFloat(new URLSearchParams(location.search).get('encuadre')) || 1));
// con botones abajo, sube a Nubis; en horizontal bajo los botones van a los lados y no hace falta
let yEnc = 0;
function resize() {
  yEnc = matchMedia('(orientation:landscape) and (max-height:520px)').matches ? 0 : -(ENCUADRE - 1) * 0.55;
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const halfH = Math.max(1.02, 0.84 / camera.aspect) * ENCUADRE;
  cam.dist = halfH / Math.tan(camera.fov * Math.PI / 360); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const VIEWS = { frontal: [0, 0], tres: [-Math.PI / 4, 0], derecha: [Math.PI / 2, 0], posterior: [Math.PI, 0], izquierda: [-Math.PI / 2, 0], superior: [0, 1.45], inferior: [0, -1.45] };
function setView(v) {
  cam.mode = v; cam.auto = v === 'auto';
  if (VIEWS[v]) { const [y, x] = VIEWS[v]; const base = Math.round((cam.try - y) / (Math.PI * 2)) * Math.PI * 2; cam.try = base + y; cam.trx = x; }
  else if (v === 'auto') cam.trx = 0.15;
  SFX.ui && initAudio(); SFX.ui();
}

// ---------------------------------------------------------------- expresiones
const EX = {
  idle: { eye: 0, scale: 1, smile: 1, wide: 1, open: 0, laugh: 0, wave: 0, blush: 0.6, lid: 0 },
  happy: { eye: 1, scale: 1, smile: 1.15, wide: 1.05, open: 0, laugh: 0, wave: 0, blush: 0.8, lid: 0 },
  felicidad: { eye: 0, scale: 1.05, smile: 1.1, wide: 1.05, open: 0.55, laugh: 1, wave: 0, blush: 0.7, lid: 0 },
  laugh: { eye: 1, scale: 1, smile: 1.1, wide: 1.1, open: 0.85, laugh: 1, wave: 0, blush: 1, lid: 0 },
  surprise: { eye: 0, scale: 1.2, smile: 0, wide: 0.32, open: 0.75, laugh: 0, wave: 0, blush: 0.6, lid: 0 },
  discomfort: { eye: 2, scale: 1, smile: 0.15, wide: 0.8, open: 0, laugh: 0, wave: 1, blush: 0.7, lid: 0 },
  dizzy: { eye: 3, scale: 1.05, smile: -0.3, wide: 0.7, open: 0.25, laugh: 0, wave: 1, blush: 0.4, lid: 0 },
  curious: { eye: 0, scale: 1.12, smile: 0.2, wide: 0.3, open: 0.32, laugh: 0, wave: 0, blush: 0.6, lid: 0 },
  pensativo: { eye: 0, scale: 1, smile: 0.35, wide: 0.55, open: 0, laugh: 0, wave: 0.35, blush: 0.6, lid: 0.18 },
  relief: { eye: 4, scale: 1, smile: 1.15, wide: 1.05, open: 0, laugh: 0, wave: 0, blush: 0.6, lid: 0 },
  yawn: { eye: 4, scale: 1, smile: 0, wide: 0.45, open: 1.15, laugh: 0, wave: 0, blush: 0.6, lid: 0 },
  sleepy: { eye: 0, scale: 1, smile: 0.7, wide: 0.9, open: 0, laugh: 0, wave: 0, blush: 0.6, lid: 0.55 }
};
const face = { cur: { ...EX.idle }, name: 'idle', until: 0, eyeMode: 0, swap: -1, blinkT: -1, nextBlink: 2, look: new Vector2(), lookT: new Vector2(), lookOverride: null };
function express(name, dur = 1.2) { face.name = name; face.until = time + dur; if (EX[name].eye !== face.eyeMode) face.swap = 0; face.lookOverride = name === 'pensativo' ? new Vector2(0.8, -0.9) : null; }
