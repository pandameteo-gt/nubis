// ---------------------------------------------------------------- efectos: estrellas, tormenta, partículas
function spriteTex(draw, w = 128, h = 128) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; }
const starTex = spriteTex((x, w, h) => { x.translate(w / 2, h / 2); x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 54, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.closePath(); x.fillStyle = '#ffd83b'; x.shadowColor = '#fff3a0'; x.shadowBlur = 14; x.fill(); x.lineWidth = 5; x.strokeStyle = '#e8a500'; x.stroke(); });
const stars = [];
for (let i = 0; i < 6; i++) { const s = new Sprite(new SpriteMaterial({ map: starTex, transparent: true, depthWrite: false })); s.scale.setScalar(0.16); s.visible = false; fx.add(s); stars.push(s); }
let starsT = 0;
const cloudTex = spriteTex((x, w, h) => { x.fillStyle = '#5b6b86'; for (const [cx, cy, r] of [[70, 80, 40], [120, 60, 52], [175, 82, 40], [125, 95, 40]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(110, 50, 30, 0, 7); x.fill(); }, 256, 140);
const boltTex = spriteTex((x) => { x.fillStyle = '#ffe14d'; x.strokeStyle = '#c98a00'; x.lineWidth = 4; x.beginPath(); x.moveTo(70, 4); x.lineTo(30, 70); x.lineTo(60, 70); x.lineTo(40, 124); x.lineTo(98, 50); x.lineTo(66, 50); x.lineTo(88, 4); x.closePath(); x.fill(); x.stroke(); });
const storm = new Group(); storm.visible = false; fx.add(storm);
const stormCloud = new Sprite(new SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false })); stormCloud.scale.set(0.9, 0.49, 1); storm.add(stormCloud);
const bolt = new Sprite(new SpriteMaterial({ map: boltTex, transparent: true, depthWrite: false })); bolt.scale.setScalar(0.28); bolt.position.set(0.05, -0.28, 0.01); storm.add(bolt);
const rainGeo = new BufferGeometry(); const rainArr = new Float32Array(40 * 6); rainGeo.setAttribute('position', new BufferAttribute(rainArr, 3));
const rainSeed = Array.from({ length: 40 }, () => [Math.random() * 0.7 - 0.35, Math.random()]);
storm.add(new LineSegments(rainGeo, new LineBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.8 })));
let stormT = 0;
// partículas de fondo
const PN = 70, pGeo = new BufferGeometry(), pArr = new Float32Array(PN * 3), pSeed = [];
for (let i = 0; i < PN; i++) { pSeed.push([Math.random() * 8 - 4, Math.random() * 6 - 3, -2 - Math.random() * 4, Math.random() * 6.28, 0.05 + Math.random() * 0.12]); }
pGeo.setAttribute('position', new BufferAttribute(pArr, 3));
const dotTex = spriteTex((x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, 64, 64);
scene.add(new Points(pGeo, new PointsMaterial({ map: dotTex, size: 0.09, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending })));
// sombra de contacto
const shadow = new Mesh(new PlaneGeometry(1.7, 0.36), new MeshBasicMaterial({ transparent: true, depthWrite: false,
  map: spriteTex((x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,20,60,.45)'); g.addColorStop(1, 'rgba(0,20,60,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }) }));
shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, -0.97, 0); scene.add(shadow);

