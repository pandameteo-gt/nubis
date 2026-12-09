
// pivote: Nubis gira sobre su centro de masa
const inner = new Group(); head.add(inner); inner.add(body); inner.add(sweaterMesh); inner.add(xmasMesh); inner.add(glassesPivot); inner.position.set(0, 0.0, 0.12);

// ---------------------------------------------------------------- interacción
const ptrs = new Map();
let freezeHeld = false, lastInput = 0, sleepy = false, nextYawn = 15, started = false;
const glove = $('glove');
let mouseX = -1, mouseY = -1;
const ray = new Raycaster(), ndc = new Vector2(), tmp = new Vector3(), tmp2 = new Vector3(), qInv = new Quaternion(), hitP = new Vector3();
const grabTimes = [], cheekTaps = [];
let spinEnergy = 0, dizzyUntil = 0;
const toNDC = (x, y) => ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
function screenScale() { return innerHeight / (2 * cam.dist / cam.zoom * Math.tan(camera.fov * Math.PI / 360)); }
function toLocalDelta(dW) { body.getWorldQuaternion(qInv); qInv.invert(); return dW.applyQuaternion(qInv).divideScalar(head.scale.x); }

function onDown(e) {
  if (!started) return; initAudio(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  lastInput = time; wake();
  const x = e.clientX, y = e.clientY;
  ray.setFromCamera(toNDC(x, y), camera);
  const gh = ray.intersectObjects(glassParts, false), bh = ready ? ray.intersectObjects(xmasMesh.visible ? [body, sweaterMesh, xmasMesh] : [body, sweaterMesh], false) : [];
  const hh = hatPivot.visible ? ray.intersectObjects(hatParts, false) : [];
  if (hh.length && (!bh.length || hh[0].distance < bh[0].distance) && (!gh.length || hh[0].distance < gh[0].distance)) {
    ptrs.set(e.pointerId, { type: 'bg', x, y, lastX: x, lastY: y }); hat.wigV += 4; SFX.boing(0.7); express('happy', 1.2);
    say(fromBag('gorro', ['¡Mi gorro navideño!', '¡Feliz Navidad!'])); countInteraction(); return; }
  if (gh.length && (!bh.length || gh[0].distance < bh[0].distance + 0.02)) { ptrs.set(e.pointerId, { type: 'glasses', x, y, sx: x, sy: y }); adjustGlasses(); countInteraction(); return; }
  if (!bh.length) {
    const bgs = [...ptrs.values()].filter(p => p.type === 'bg');
    if (bgs.length === 1) { const o = bgs[0]; o.type = 'pinch'; ptrs.set(e.pointerId, { type: 'pinch', x, y, other: o, d0: Math.hypot(x - o.x, y - o.y), z0: cam.tzoom }); }
    else ptrs.set(e.pointerId, { type: 'bg', x, y, lastX: x, lastY: y });
    if (face.name === 'idle') express('curious', 1.2);
    return;
  }
  const h0 = bh[0]; const a = h0.face.a; const hd = h0.object === body ? auxArr[a * 4 + 1] / 255 : 0, part = h0.object === body ? auxArr[a * 4 + 2] : 1;
  if (h0.object === sweaterMesh || h0.object === xmasMesh) {   // suéter: es rígido → bamboleo de todo el cuerpo y se puede girar desde ahí
    ptrs.set(e.pointerId, { type: 'bg', x, y, lastX: x, lastY: y }); jig.v += 1.6; SFX.boing(0.4); express('happy', 1.1);
    say(fromBag('sueter', ['¡Mi suéter del INSIVUMEH!', '¡Je, je, je!', '¡Abrigadito y listo!'])); countInteraction(); return; }
  const local = body.worldToLocal(h0.point.clone());
  startGrab(e.pointerId, local, h0.point.clone(), hd, part, x, y);
}
function startGrab(id, local, world, hd, part, x, y) {
  const reg = regionFor(local, hd, part), R = REG[reg];
  const h = { c: local, r: R.r, head: !R.body, o: new Vector3(), v: new Vector3(), home: new Vector3(), target: new Vector3(), grabbed: true, frozen: false, t: time };
  handles.push(h);
  while (handles.length > MAXH) { const i = handles.findIndex(o => !o.grabbed); if (i < 0) break; handles.splice(i, 1); }
  const g = { type: 'grab', h, reg, R, world, plane: new Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()).negate(), world),
    max: 0, ouch: false, stars: false, lastX: x, lastY: y, lastT: time, moved: 0 };
  ptrs.set(id, g); countInteraction(); squeakStart(); SFX.boing(0.3);
  if (reg === 'cachete') {
    SFX.giggle(); express('happy', 1.4);
    cheekTaps.push(time); while (cheekTaps.length && time - cheekTaps[0] > 2.2) cheekTaps.shift();
    if (cheekTaps.length >= 3) { cheekTaps.length = 0; express('laugh', 2.4); SFX.laugh(); say('¡Je, je, je!', { force: true }); }
    else if (Math.random() < 0.6) say(fromBag('cachete', LINES.cachete));
  } else if (!R.body) { express('surprise', 0.9); SFX.surprise(); }
  else express('happy', 1.0);
}
const ray2 = new Raycaster();
function onMove(e) {
  const x = e.clientX, y = e.clientY;
  if (e.pointerType === 'mouse' || e.pointerType === 'pen') { mouseX = x; mouseY = y; moveGlove(x, y); }
  const g = ptrs.get(e.pointerId); if (!g) return; lastInput = time;
  if (g.type === 'bg') { const dx = x - g.x, dy = y - g.y; manualView(); cam.try += dx * 0.009; cam.trx = clamp(cam.trx + dy * 0.007, -1.45, 1.45);
    spinEnergy += Math.abs(dx) * 0.006 + Math.abs(dy) * 0.004; g.x = x; g.y = y; g.lastX = x; g.lastY = y; return; }
  if (g.type === 'pinch') { g.x = x; g.y = y; const o = g.other; if (o) cam.tzoom = clamp(g.z0 * Math.hypot(x - o.x, y - o.y) / Math.max(20, g.d0), 0.6, 2.4); return; }
  if (g.type === 'glasses') { gl.push.set(clamp((x - g.sx) / screenScale(), -0.06, 0.06), clamp(-(y - g.sy) / screenScale(), -0.06, 0.06), 0); return; }
  if (g.type !== 'grab') return;
  ray2.setFromCamera(toNDC(x, y), camera); if (!ray2.ray.intersectPlane(g.plane, hitP)) return;
  const dL = toLocalDelta(hitP.sub(g.world));
  const L = dL.length(), LM = g.R.body ? 0.32 : 0.5, Ls = LM * Math.tanh(L / LM); if (L > 1e-6) dL.multiplyScalar(Ls / L);
  // la nube no puede bajar por encima del cuello del suéter
  if (!g.R.body) { const minDy = -0.01 - g.h.c.y; if (dL.y < minDy) dL.y = minDy + (dL.y - minDy) * 0.08; }
  // un poco de abultamiento hacia la cámara
  tmp.set(0, 0, 1); body.getWorldQuaternion(qInv); qInv.invert(); tmp.applyQuaternion(qInv); dL.addScaledVector(tmp, Ls * 0.18);
  g.h.target.copy(dL); g.max = Math.max(g.max, Ls / LM);
  const dt = Math.max(0.008, time - g.lastT), sp = Math.hypot(x - g.lastX, y - g.lastY) / dt / innerHeight; g.moved += Math.hypot(x - g.lastX, y - g.lastY); g.lastX = x; g.lastY = y; g.lastT = time;
  squeakSet(g.max, sp);
  const s = g.max;
  if (g.reg !== 'cachete' && s > 0.45 && face.name !== 'discomfort' && face.name !== 'laugh') express('discomfort', 0.6);
  if (face.name === 'discomfort') face.until = time + 0.35;
  if (s > 0.55 && !g.ouch) { g.ouch = true; if (g.reg !== 'cachete') say(fromBag('estira', LINES.estira)); SFX.wobble(0.8); }
  if (s > 0.86 && !g.stars) { g.stars = true; starsT = 2.6; SFX.twinkle(); express('dizzy', 1.6); }
}
function onUp(e) {
  const g = ptrs.get(e.pointerId); if (!g) return; ptrs.delete(e.pointerId);
  if (g.type === 'pinch' && g.other) { g.other.type = 'bg'; g.other.other = null; }
  for (const o of ptrs.values()) if (o.type === 'pinch' && o.other === g) { o.type = 'bg'; o.other = null; }
  if (g.type === 'glasses') { gl.push.set(0, 0, 0); return; }
  if (g.type !== 'grab') return;
  const h = g.h; h.grabbed = false;
  if (![...ptrs.values()].some(o => o.type === 'grab')) squeakStop();
  if (freezeHeld && g.max > 0.04) { h.frozen = true; h.home.copy(h.target); h.v.set(0, 0, 0); SFX.freeze(); updFrozen(); say('¡Fijado!', { voice: false, force: true }); return; }
  h.home.set(0, 0, 0);
  if (g.moved < 10 && g.max < 0.06) { SFX.pop(0.2); if (g.reg !== 'cachete') express('happy', 0.8); return; }
  SFX.pop(g.max); SFX.boing(g.max); jig.v += g.max * 2.2;
  if (g.max > 0.3) setTimeout(() => { SFX.relief(); express('relief', 1.1); if (Math.random() < 0.35) say(fromBag('suelta', LINES.suelta)); }, 160);
  else express('happy', 0.8);
}
canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { glove.classList.add('hide'); mouseX = -1; } });
canvas.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') glove.classList.remove('hide'); });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tzoom = clamp(cam.tzoom * Math.exp(-e.deltaY * 0.0012), 0.6, 2.4); }, { passive: false });
function moveGlove(x, y) { glove.style.transform = `translate(${x - 16}px,${y - 10}px)`; glove.classList.toggle('grab', [...ptrs.values()].some(p => p.type === 'grab' || p.type === 'glasses')); }
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') moveGlove(e.clientX, e.clientY); });
canvas.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') moveGlove(e.clientX, e.clientY); });

function countInteraction() {
  grabTimes.push(time); while (grabTimes.length && time - grabTimes[0] > 4) grabTimes.shift();
  if (grabTimes.length >= 7 && stormT <= 0) { grabTimes.length = 0; stormT = 4.5; SFX.thunder(); SFX.rain(); say(fromBag('tormenta', LINES.tormenta), { force: true }); express('surprise', 1); }
}
function adjustGlasses() { gl.adjust = 1; SFX.click(); express('pensativo', 1.2); say(LINES.lentes[0]); }
function wake() { if (sleepy) { sleepy = false; express('surprise', 0.6); } nextYawn = time + 15; }
function updFrozen() { const any = handles.some(h => h.frozen); $('soltar').classList.toggle('lit', any); U.uFrost.value = any ? 0.5 : 0; }
function thawAll(sound = true) { let any = false; for (const h of handles) if (h.frozen) { h.frozen = false; h.home.set(0, 0, 0); any = true; }
  updFrozen(); if (any && sound) { SFX.thaw(); SFX.boing(0.9); jig.v += 1.5; express('relief', 1.1); say('¡Soy libre!', { voice: false, force: true }); } }
function resetAll() { thawAll(false); handles.length = 0; ptrs.clear(); squeakStop(); setView('frontal'); $('vista').value = 'frontal'; cam.tzoom = 1;
  gl.vel.set(0, 0, 0); gl.adjust = 0; stormT = 0; starsT = 0; dizzyUntil = 0; spinEnergy = 0; jig.s = jig.v = 0;
  express('happy', 1); SFX.jingle(); say('¡Como nuevo!', { voice: false, force: true }); }
function manualView() { if (cam.mode !== 'libre') { cam.mode = 'libre'; cam.auto = false; $('vista').value = 'libre'; } }

// botones
const fijar = $('fijar');
const fOn = e => { e.preventDefault(); initAudio(); freezeHeld = true; fijar.classList.add('on'); SFX.ui(); };
const fOff = () => { freezeHeld = false; fijar.classList.remove('on'); };
fijar.addEventListener('pointerdown', fOn); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) fijar.addEventListener(ev, fOff);
fijar.addEventListener('contextmenu', e => e.preventDefault());
$('soltar').addEventListener('click', () => { initAudio(); thawAll(); });
$('reiniciar').addEventListener('click', () => { initAudio(); resetAll(); });
$('sonido').addEventListener('click', () => { initAudio(); setSound(!getSound()); const on = getSound(); $('sonido').classList.toggle('off', !on); $('sonido').setAttribute('aria-label', on ? 'Sonido activado' : 'Sonido desactivado');
  if (!on) { try { speechSynthesis.cancel(); } catch (_) {} squeakStop(); } else SFX.ui(); });
$('ayuda').addEventListener('click', () => $('help').classList.remove('hidden'));
$('helpClose').addEventListener('click', () => $('help').classList.add('hidden'));
$('vista').addEventListener('change', e => { initAudio(); setView(e.target.value); });

// ---------------------------------------------------------------- atuendo navideño (gorro rígido)
const hatPivot = new Group(); inner.add(hatPivot); hatPivot.visible = false;
const hatParts = []; const hat = { pos: new Vector3(), vel: new Vector3(), wig: 0, wigV: 0, anchor: new Vector3(), d: new Vector3() };
function fluffy(geo, amp, freq) {
  const p = geo.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * freq * 1.3 + 1.7) * Math.sin(v.y * freq * 1.1 + 0.4) * Math.sin(v.z * freq * 0.9 + 2.1);
    const len = v.length() || 1; v.multiplyScalar(1 + amp * n / len); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo;
}
function buildHat() {
  const sec = rig.hat; const S0 = sec[1];                       // sección en y≈0.68
  const yB = S0[0] + 0.02, aB = S0[1] * 0.98, bB = S0[2] * 0.98, cB = S0[3];
  const furMat = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.6 });
  const redMat = new MeshPhysicalMaterial({ color: 0xe3202a, roughness: 0.7, sheen: 0.6, sheenColor: 0xff9090, sheenRoughness: 0.5, side: 2 });
  // cono rojo, con la punta caída hacia un lado
  const H = 0.8, segY = 44, segR = 48, pos = [], idx = [];
  const tipOff = (t) => new Vector3(0.44 * Math.pow(t, 2.4), H * t - 0.3 * Math.pow(t, 3), 0.02 * t);
  const secAt = (y) => { // sección de la cabeza (a, b, c) interpolada; null si ya no hay cabeza
    if (y > sec[sec.length - 1][0] + 0.05) return null;
    let k = 0; while (k < sec.length - 2 && sec[k + 1][0] < y) k++;
    const s0 = sec[k], s1 = sec[k + 1], u = Math.min(1, Math.max(0, (y - s0[0]) / (s1[0] - s0[0])));
    return [s0[1] + (s1[1] - s0[1]) * u, s0[2] + (s1[2] - s0[2]) * u, s0[3] + (s1[3] - s0[3]) * u]; };
  for (let j = 0; j <= segY; j++) { const t = j / segY, o = tipOff(t);
    const taper = Math.pow(1 - t, 0.85) * 1.06; let ra = aB * taper, rb = bB * taper, cc = 0;
    const s = secAt(yB + o.y); if (s && t < 0.75) { ra = Math.max(ra, s[0] + 0.045 - o.x * 0.5); rb = Math.max(rb, s[1] + 0.045); cc = s[2] - cB; }
    for (let i = 0; i <= segR; i++) { const a = i / segR * Math.PI * 2; pos.push(o.x + Math.sin(a) * ra, o.y, o.z + cc * (1 - t) + Math.cos(a) * rb); } }
  for (let j = 0; j < segY; j++) for (let i = 0; i < segR; i++) { const a = j * (segR + 1) + i, b = a + segR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const coneGeo = new BufferGeometry(); coneGeo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); coneGeo.setIndex(idx); coneGeo.computeVertexNormals();
  const cone = new Mesh(coneGeo, redMat); cone.position.set(0, 0.0, cB); hatPivot.add(cone); hatParts.push(cone);
  // ribete de felpa (óvalo)
  const pts = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; pts.push(new Vector3(Math.sin(a) * (aB + 0.03), 0, cB + Math.cos(a) * (bB + 0.03))); }
  const band = new Mesh(fluffy(new TubeGeometry(new CatmullRomCurve3(pts, true), 160, 0.088, 18, true), 0.011, 60), furMat); hatPivot.add(band); hatParts.push(band);
  // pompón
  const tp = tipOff(1); const pom = new Mesh(fluffy(new SphereGeometry(0.12, 40, 28), 0.014, 55), furMat); pom.position.set(tp.x + 0.02, tp.y - 0.02, cB + tp.z); hatPivot.add(pom); hatParts.push(pom);
  // acebo (hojas y bayas) al frente, a la derecha del personaje
  const leafShape = new Shape(); leafShape.moveTo(0, 0);
  const L = 0.17, W = 0.06; for (let k = 0; k <= 6; k++) { const t = k / 6; leafShape.lineTo(t * L, Math.sin(t * Math.PI) * W + (k % 2 ? 0.014 : -0.004)); }
  for (let k = 6; k >= 0; k--) { const t = k / 6; leafShape.lineTo(t * L, -Math.sin(t * Math.PI) * W - (k % 2 ? 0.014 : -0.004)); }
  const leafGeo = new ExtrudeGeometry(leafShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
  const leafMat = new MeshPhysicalMaterial({ color: 0x1f7a2e, roughness: 0.45, clearcoat: 0.6 });
  const berryMat = new MeshPhysicalMaterial({ color: 0xd4141c, roughness: 0.25, clearcoat: 1 });
  const holly = new Group(); const ang = -0.55;
  holly.position.set(Math.sin(ang) * (aB + 0.12), 0.02, cB + Math.cos(ang) * (bB + 0.12)); holly.rotation.y = ang;
  const l1 = new Mesh(leafGeo, leafMat); l1.rotation.z = 0.5; const l2 = new Mesh(leafGeo, leafMat); l2.rotation.z = Math.PI - 0.5; l2.position.x = -0.01;
  holly.add(l1, l2);
  for (const [x, y] of [[-0.02, 0.0], [0.025, -0.012], [0.0, -0.04]]) { const b = new Mesh(new SphereGeometry(0.03, 20, 14), berryMat); b.position.set(x, y, 0.03); holly.add(b); }
  hatPivot.add(holly); holly.traverse(o => { if (o.isMesh) hatParts.push(o); });
  hatPivot.position.set(0, yB, 0); hatPivot.rotation.z = -0.16; hatPivot.rotation.x = -0.06;
  hat.anchor.set(0, 0.95, cB);
}
function hatUpdate(dt) {
  if (!hatPivot.visible || !rig) return;
  dispAt(hat.anchor, 1, hat.d);
  const k = 220, c = 15; hat.vel.x += ((hat.d.x * 0.8 - hat.pos.x) * k - hat.vel.x * c) * dt; hat.vel.y += ((Math.max(0, hat.d.y) * 0.9 - hat.pos.y) * k - hat.vel.y * c) * dt;
  hat.vel.z += ((hat.d.z * 0.6 - hat.pos.z) * k - hat.vel.z * c) * dt; hat.pos.addScaledVector(hat.vel, dt);
  hat.wigV += (-hat.wig * 160 - hat.wigV * 5) * dt; hat.wig += hat.wigV * dt;
  const yB = rig.hat[1][0] + 0.02; hatPivot.position.set(hat.pos.x, yB + hat.pos.y, hat.pos.z);
  hatPivot.rotation.z = -0.16 + hat.wig * 0.25;
}
let outfit = 0;
function setOutfit(o, announce) {
  outfit = o; U.uOutfit.value = o; hatPivot.visible = o === 1; xmasMesh.visible = o === 1;
  $('outfit').classList.toggle('on', o === 1); $('outfit').textContent = o === 1 ? 'Navidad' : 'Clásico';
  try { localStorage.setItem('nubisOutfit', String(o)); } catch (e) {}
  if (announce) { initAudio(); if (o === 1) { SFX.jingle(); hat.wigV += 3; express('felicidad', 1.6); hopT = time; say('¡Feliz Navidad!', { force: true }); } else { SFX.boing(0.5); express('happy', 1.2); jig.v += 1.2; } }
}
$('outfit').addEventListener('click', () => setOutfit(outfit ? 0 : 1, true));

// enlaces: Nubis reacciona al abrirlos
let hopT = -9;
{ const d = new Date(); const dia = d.getMonth() === 11 ? Math.min(d.getDate(), 25) : 1;
  $('lkAdviento').href = 'https://pandameteo-gt.github.io/nubis-adviento/?dia=' + String(dia).padStart(2, '0'); }
const LK = {
  bingo: () => { express('laugh', 2.2); SFX.jingle(); starsT = 2.2; jig.v += 2; hopT = time; setTimeout(() => { hopT = time; }, 600); say('¡Bingo!', { force: true }); },
  mision: () => { express('felicidad', 1.6); SFX.boing(0.6); hopT = time; say('¡A la misión meteorológica!', { force: true }); },
  linktree: () => { express('happy', 1.5); SFX.twinkle(); jig.v += 1.2; say('¡Enlaces de interés!', { force: true }); },
  bot: () => { express('felicidad', 1.6); SFX.boing(0.5); jig.v += 1.4; hopT = time; say('¡Pregúntale a Nubis Bot!', { force: true }); },
  adviento: () => { express('felicidad', 1.6); SFX.jingle(); hopT = time; say('¡Vamos a abrir el calendario de Adviento!', { force: true }); }
};
document.querySelectorAll('[data-lk]').forEach(a => a.addEventListener('click', () => {
  initAudio(); lastInput = time; wake(); if (!started) begin(); const f = LK[a.dataset.lk]; if (f) f();
}));

// teclado
const keys = {};
const KEYVIEWS = { '1': 'frontal', '2': 'tres', '3': 'derecha', '4': 'posterior', '5': 'izquierda', '6': 'superior', '7': 'inferior', '8': 'auto' };
addEventListener('keydown', e => { if (e.repeat || e.target.tagName === 'SELECT') return; keys[e.key] = 1;
  if (!started && (e.key === 'Enter' || e.key === ' ')) { begin(); return; }
  if (e.key === 'Shift' || e.key === 'f' || e.key === 'F') { freezeHeld = true; fijar.classList.add('on'); }
  if (e.key === 's' || e.key === 'S') thawAll(); if (e.key === 'Backspace' || e.key === '0') resetAll();
  if (e.key === 'm' || e.key === 'M') $('sonido').click();
  if (KEYVIEWS[e.key]) { $('vista').value = KEYVIEWS[e.key]; setView(KEYVIEWS[e.key]); }
  if (e.key === '+' || e.key === '=') cam.tzoom = clamp(cam.tzoom * 1.15, 0.6, 2.4); if (e.key === '-') cam.tzoom = clamp(cam.tzoom / 1.15, 0.6, 2.4); });
addEventListener('keyup', e => { keys[e.key] = 0; if (e.key === 'Shift' || e.key === 'f' || e.key === 'F') fOff(); });

// control de juego
const pad = { x: 0, y: 0, a: false, act: false };
function pollPad(dt) {
  const ps = navigator.getGamepads ? navigator.getGamepads() : []; const p = [...ps].find(Boolean); if (!p) return;
  const ax = i => { const v = p.axes[i] || 0; return Math.abs(v) < 0.15 ? 0 : v; }, bt = i => !!(p.buttons[i] && p.buttons[i].pressed);
  if (!pad.act && (ax(0) || ax(1) || bt(0) || bt(9))) { pad.act = true; pad.x = innerWidth / 2; pad.y = innerHeight * 0.42; glove.classList.remove('hide'); }
  if (!pad.act) return; if (!started) { if (bt(0) || bt(9)) begin(); return; }
  pad.x = clamp(pad.x + ax(0) * 900 * dt, 0, innerWidth); pad.y = clamp(pad.y + ax(1) * 900 * dt, 0, innerHeight);
  const fake = { pointerId: 'pad', clientX: pad.x, clientY: pad.y, pointerType: 'pen' };
  const a = bt(0); if (a && !pad.a) onDown(fake); onMove(fake); if (!a && pad.a) onUp(fake); pad.a = a;
  const r = bt(5) || bt(7); if (r !== pad.r) { freezeHeld = r; fijar.classList.toggle('on', r); } pad.r = r;
  if (bt(1) && !pad.b) thawAll(); pad.b = bt(1);
  if (ax(2) || ax(3)) { manualView(); cam.try += ax(2) * 2.2 * dt; cam.trx = clamp(cam.trx + ax(3) * 1.6 * dt, -1.45, 1.45); spinEnergy += Math.abs(ax(2)) * 1.6 * dt; }
  if (bt(12)) cam.tzoom = clamp(cam.tzoom * (1 + dt), 0.6, 2.4); if (bt(13)) cam.tzoom = clamp(cam.tzoom * (1 - dt), 0.6, 2.4);
}

// ---------------------------------------------------------------- inicio
function begin() {
  if (started) return; started = true; initAudio(); loadVoices(); loadVoiceFiles();
  try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (_) {}
  $('intro').classList.add('hidden'); SFX.jingle(); cam.zoom = 0.3; cam.ry = -Math.PI * 1.25; cam.try = 0;
  setTimeout(() => { say('¡Hola, soy Nubis!', { force: true }); express('felicidad', 1.5); SFX.boing(0.6); jig.v += 1.2; }, 750);
  lastInput = time; nextYawn = time + 15;
}
$('intro').addEventListener('click', begin);

// ---------------------------------------------------------------- bucle
let time = 0, last = performance.now(), frameAvg = 16, slowFrames = 0, quality = 2;
const aL = new Vector3(), aR = new Vector3(), aB = new Vector3(), dA = new Vector3(), dB = new Vector3(), dC = new Vector3();
function glassesUpdate(dt) {
  if (!rig) return;
  aL.set(GC.x - 0.31, 0.384, rig.zL); aR.set(GC.x + 0.31, 0.384, rig.zR); aB.set(GC.x, 0.47, rig.zB);
  dispAt(aL, 1, dA); dispAt(aR, 1, dB); dispAt(aB, 1, dC);
  const tx = (dA.x + dB.x) / 2 * 0.9 + gl.push.x, ty = (dA.y + dB.y) / 2 * 0.9 + gl.push.y + 0.055 * Math.sin(gl.adjust * Math.PI);
  const tz = Math.max(0, Math.max(dA.z, dB.z, dC.z));                                  // nunca dentro de la nube
  const troll = clamp(Math.atan2((aR.y + dB.y) - (aL.y + dA.y), (aR.x + dB.x) - (aL.x + dA.x)), -0.35, 0.35) + gl.adjust * 0.12 * Math.sin(gl.adjust * 9);
  const tyaw = clamp(-Math.atan2(dB.z - dA.z, aR.x - aL.x) * 0.8, -0.3, 0.3);
  const k = 260, c = 16;
  gl.vel.x += ((tx - gl.pos.x) * k - gl.vel.x * c) * dt; gl.vel.y += ((ty - gl.pos.y) * k - gl.vel.y * c) * dt; gl.vel.z += ((tz - gl.pos.z) * k * 1.5 - gl.vel.z * c) * dt;
  gl.pos.addScaledVector(gl.vel, dt); if (gl.pos.z < tz - 0.01) gl.pos.z = tz - 0.01;
  gl.rollV += ((troll - gl.roll) * 200 - gl.rollV * 14) * dt; gl.roll += gl.rollV * dt;
  gl.yawV += ((tyaw - gl.yaw) * 200 - gl.yawV * 14) * dt; gl.yaw += gl.yawV * dt;
  gl.adjust = Math.max(0, gl.adjust - dt * 1.4);
  if (gl.pos.lengthSq() > 1) { gl.pos.set(0, 0, 0); gl.vel.set(0, 0, 0); }
  glassesPivot.position.set(GC.x + gl.pos.x, GC.y + gl.pos.y, GC.z + gl.pos.z);
  glassesPivot.rotation.set(-gl.adjust * 0.15, gl.yaw, gl.roll);
}
gl.pos.set(0, 0, 0);
function stepHandles(dt) {
  for (const h of handles) {
    const tgt = h.grabbed ? h.target : h.home, k = h.grabbed ? 650 : 165, c = h.grabbed ? 38 : 6.2;
    h.v.x += ((tgt.x - h.o.x) * k - h.v.x * c) * dt; h.v.y += ((tgt.y - h.o.y) * k - h.v.y * c) * dt; h.v.z += ((tgt.z - h.o.z) * k - h.v.z * c) * dt;
    h.o.addScaledVector(h.v, dt);
  }
  for (let i = handles.length - 1; i >= 0; i--) { const h = handles[i]; if (h.o.lengthSq() > 4) { h.o.setLength(2); h.v.set(0, 0, 0); } if (!h.grabbed && !h.frozen && h.o.lengthSq() < 1e-6 && h.v.lengthSq() < 1e-4) handles.splice(i, 1); }
  jig.v += (-jig.s * 140 - jig.v * 5.5) * dt; jig.s += jig.v * dt;
}
const faceW = new Vector3(), topW = new Vector3();
let lastDraw = 0;
function frame(t) {
  if (LIGERO && t - lastDraw < 30) { requestAnimationFrame(frame); return; } lastDraw = t;
  const dt = Math.min(0.05, (t - last) / 1000); last = t; time += dt;
  pollPad(dt);
  frameAvg = lerp(frameAvg, dt * 1000, 0.05);
  if (frameAvg > 34 && quality > 0 && !LIGERO) { if (++slowFrames > 150) { quality--; slowFrames = 0; pixelRatio = Math.max(Math.min(1.5, window.devicePixelRatio || 1), quality === 1 ? 1.5 : 1.25); renderer.setPixelRatio(pixelRatio); resize(); } } else slowFrames = 0;
  const kr = 1.8 * dt;
  if (keys.ArrowLeft || keys.ArrowRight || keys.ArrowUp || keys.ArrowDown) manualView();
  if (keys.ArrowLeft) { cam.try -= kr; spinEnergy += kr * 0.8; } if (keys.ArrowRight) { cam.try += kr; spinEnergy += kr * 0.8; }
  if (keys.ArrowUp) cam.trx = clamp(cam.trx - kr, -1.45, 1.45); if (keys.ArrowDown) cam.trx = clamp(cam.trx + kr, -1.45, 1.45);
  // vista
  if (cam.auto) cam.try += dt * 0.75;
  if (cam.mode === 'libre' && time - lastInput > 6 && !ptrs.size) { const base = Math.round(cam.try / (Math.PI * 2)) * Math.PI * 2; cam.try = lerp(cam.try, base, dt * 0.8); cam.trx = lerp(cam.trx, 0, dt * 0.8); }
  let tilt = 0, tiltX = 0; if (mouseX >= 0 && !ptrs.size && cam.mode === 'libre') { tilt = (mouseX / innerWidth - .5) * 0.3; tiltX = (mouseY / innerHeight - .5) * 0.15; }
  const sway = cam.mode === 'libre' ? Math.sin(time * 0.8) * 0.05 : 0, dizzyWob = time < dizzyUntil ? Math.sin(time * 9) * 0.12 : 0;
  cam.ry = lerp(cam.ry, cam.try + tilt + sway, Math.min(1, dt * 5)); cam.rx = lerp(cam.rx, cam.trx + tiltX, Math.min(1, dt * 5));
  cam.zoom = lerp(cam.zoom, cam.tzoom, Math.min(1, dt * 5));
  head.rotation.set(cam.rx, cam.ry, dizzyWob, 'XYZ');
  { const n = Math.min(24, Math.ceil(dt / (1 / 240))); const h = dt / n; for (let i = 0; i < n; i++) { stepHandles(h); if (ready) { glassesUpdate(h); hatUpdate(h); } } }
  const br = Math.sin(time * 2.0) * 0.008;
  const hopK = (time - hopT) / 0.55, hop = hopK >= 0 && hopK < 1 ? Math.sin(hopK * Math.PI) * 0.22 : 0;
  head.scale.set(1 + jig.s * 0.035, 1 + br - jig.s * 0.035, 1 + jig.s * 0.02); head.position.y = hop + Math.sin(time * 2.0) * 0.006;
  const yEnc = -(ENCUADRE - 1) * 0.55; // con ?encuadre sube a Nubis por encima de los botones
  camera.position.set(0, yEnc, cam.dist / cam.zoom); camera.lookAt(0, yEnc, 0);
  shadow.material.opacity = clamp(1 - Math.abs(cam.rx) / 0.7, 0, 1); shadow.scale.setScalar(1 - Math.sin(time * 2) * 0.02);
  // uniformes de asas
  U.uHN.value = handles.length;
  handles.forEach((h, i) => { HC[i].set(h.c.x, h.c.y, h.c.z, h.r); HO[i].set(h.o.x, h.o.y, h.o.z, h.head ? 1 : 0); });
  // mareo
  spinEnergy = Math.max(0, spinEnergy - dt * 1.3);
  if (spinEnergy > 5 && time > dizzyUntil) { dizzyUntil = time + 3; spinEnergy = 0; express('dizzy', 3); SFX.dizzy(); starsT = 3; say(LINES.mareo[0], { force: true }); }
  // inactividad
  if (started && time - lastInput > 15 && time > nextYawn && !ptrs.size) { nextYawn = time + 18; sleepy = true; express('yawn', Math.max(2.3, voiceDur('bostezo') + 0.3)); SFX.yawn(); }
  // mirada
  head.updateMatrixWorld();
  faceW.set(0, 0.35, 0.45); body.localToWorld(faceW); faceW.project(camera);
  const fx_ = (faceW.x + 1) / 2 * innerWidth, fy_ = (1 - faceW.y) / 2 * innerHeight;
  const gp = [...ptrs.values()].find(p => p.type === 'grab' || p.type === 'bg');
  const lx = gp ? gp.lastX : mouseX >= 0 ? mouseX : -1, ly = gp ? gp.lastY : mouseY;
  if (face.lookOverride) face.lookT.copy(face.lookOverride);
  else if (lx >= 0) face.lookT.set(clamp((lx - fx_) / (innerWidth * 0.3), -1, 1), clamp((ly - fy_) / (innerHeight * 0.22), -1, 1));
  else if (Math.random() < dt * 0.4) face.lookT.set(Math.random() * 1.6 - 0.8, Math.random() * 1 - 0.5);
  face.look.lerp(face.lookT, Math.min(1, dt * 10));
  // expresiones
  if (time > face.until) { const nm = sleepy ? 'sleepy' : 'idle'; if (face.name !== nm) express(nm, 1e9); }
  const T = EX[face.name], cur = face.cur, r = Math.min(1, dt * 11);
  for (const k2 of ['scale', 'smile', 'wide', 'open', 'laugh', 'wave', 'blush']) cur[k2] = lerp(cur[k2], T[k2], r);
  let lid = T.lid;
  if (face.swap >= 0) { face.swap += dt; const s = face.swap / 0.14; lid = Math.max(lid, s < 0.5 ? s * 2 : 2 - s * 2); if (s >= 0.5) face.eyeMode = T.eye; if (s >= 1) face.swap = -1; }
  if (face.blinkT < 0 && time > face.nextBlink && face.eyeMode === 0) face.blinkT = 0;
  if (face.blinkT >= 0) { face.blinkT += dt; const s = face.blinkT / 0.15; lid = Math.max(lid, s < 0.5 ? s * 2 : 2 - s * 2);
    if (s >= 1) { face.blinkT = -1; face.nextBlink = time + (Math.random() < 0.2 ? 0.25 : 2 + Math.random() * 3.5); } }
  U.uLid.value = lerp(U.uLid.value, lid, Math.min(1, dt * 30)); U.uEyeMode.value = face.eyeMode; U.uEyeScale.value = cur.scale;
  U.uSmile.value = cur.smile; U.uWide.value = cur.wide; U.uOpen.value = cur.open; U.uLaugh.value = cur.laugh; U.uWave.value = cur.wave; U.uBlush.value = cur.blush;
  U.uLook.value.copy(face.look); U.uTime.value = time;
  // zzz al bostezar / dormir
  $('zzz').classList.toggle('on', sleepy && face.name !== 'surprise');
  // estrellas y tormenta
  starsT -= dt; topW.set(0, 0.97, -0.2); body.localToWorld(topW);
  stars.forEach((s, i) => { s.visible = starsT > 0; if (!s.visible) return; const a = time * 3 + i * Math.PI / 3;
    s.position.set(topW.x + Math.cos(a) * 0.6, topW.y + 0.05 + Math.sin(a * 2) * 0.04, topW.z + Math.sin(a) * 0.4); s.material.rotation = time * 4 + i; s.scale.setScalar(0.13 + 0.03 * Math.sin(time * 10 + i)); });
  stormT -= dt; storm.visible = stormT > 0;
  if (storm.visible) { storm.position.set(topW.x, topW.y + 0.42 + Math.sin(time * 3) * 0.03, topW.z + 0.3);
    for (let i = 0; i < 40; i++) { const s = rainSeed[i]; s[1] = (s[1] + dt * 2.2) % 1; const yy = -0.12 - s[1] * 0.55; rainArr.set([s[0], yy, 0, s[0] - 0.01, yy - 0.06, 0], i * 6); }
    rainGeo.attributes.position.needsUpdate = true; const fl = (time * 2.3) % 1.6 < 0.12; bolt.visible = fl; if (fl && Math.random() < 0.05) SFX.thunder(); }
  for (let i = 0; i < PN; i++) { const s = pSeed[i]; s[1] += dt * s[4] * (outfit ? -1.6 : 1); if (s[1] > 3) s[1] = -3; if (s[1] < -3) s[1] = 3; pArr[i * 3] = s[0] + Math.sin(time * 0.3 + s[3]) * 0.3; pArr[i * 3 + 1] = s[1]; pArr[i * 3 + 2] = s[2]; }
  pGeo.attributes.position.needsUpdate = true;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
{ let o = new Date().getMonth() === 11 ? 1 : 0; try { const s = localStorage.getItem('nubisOutfit'); if (s !== null) o = +s; } catch (e) {} setOutfit(o, false); }
requestAnimationFrame(frame);
