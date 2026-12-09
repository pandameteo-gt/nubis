// NUBIS V2 — Enhanced 3D Edition · ¡Juega con Nubis! (INSIVUMEH)
// Three.js r187 · malla 3D cerrada + deformación elástica por "asas" en el shader + lentes rígidos
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BufferGeometry, BufferAttribute,
  ShaderMaterial, TextureLoader, SRGBColorSpace, NoColorSpace, LinearMipmapLinearFilter, LinearFilter,
  BackSide, Shape, Path, ExtrudeGeometry, ShapeGeometry, TubeGeometry, CatmullRomCurve3, SphereGeometry,
  MeshPhysicalMaterial, MeshBasicMaterial, DirectionalLight, HemisphereLight, PMREMGenerator,
  Vector3, Vector2, Vector4, Quaternion, Raycaster, Plane, CanvasTexture, Sprite, SpriteMaterial, Points, PointsMaterial,
  AdditiveBlending, PlaneGeometry, LineSegments, LineBasicMaterial
} from 'three';
import { initAudio, SFX, squeakStart, squeakSet, squeakStop, say, fromBag, LINES, loadVoices, setSound, getSound, loadVoiceFiles, voiceDur } from './audio.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- renderer y escena
const canvas = $('gl');
// ?ligero=1: resolución 1x, sin antialias y ~30 fps (pantallas pequeñas como la Echo Show en Nubis App)
const LIGERO = new URLSearchParams(location.search).get('ligero') === '1';
const renderer = new WebGLRenderer({ canvas, antialias: !LIGERO, alpha: true, powerPreference: LIGERO ? 'low-power' : 'high-performance' });
let pixelRatio = LIGERO ? 1 : Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio); renderer.setClearColor(0x000000, 0);
const scene = new Scene();
const camera = new PerspectiveCamera(28, 1, 0.1, 60);
const head = new Group(); scene.add(head);       // "head" = todo Nubis (gira y respira)
const fx = new Group(); scene.add(fx);
scene.add(new HemisphereLight(0xe6f3ff, 0x2a4a80, 1.0));
const key = new DirectionalLight(0xffffff, 2.4); key.position.set(-2, 3, 4); scene.add(key);
const rimL = new DirectionalLight(0xa8d8ff, 1.4); rimL.position.set(3, 1, -3); scene.add(rimL);
{
  const pm = new PMREMGenerator(renderer), env = new Scene();
  env.add(new Mesh(new SphereGeometry(5, 32, 16), new ShaderMaterial({ side: BackSide,
    vertexShader: `varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vP; void main(){ vec3 c=mix(vec3(0.1,0.22,0.45),vec3(0.8,0.92,1.),smoothstep(-0.3,0.8,vP.y));
      c+=vec3(2.6)*smoothstep(0.94,0.99,dot(vP,normalize(vec3(-0.4,0.6,0.7)))); c+=vec3(1.3)*smoothstep(0.965,0.995,dot(vP,normalize(vec3(0.7,0.3,0.6))));
      gl_FragColor=vec4(c,1.); }` })));
  scene.environment = pm.fromScene(env, 0.02).texture;
}

// ---------------------------------------------------------------- asas de deformación (física)
const MAXH = 12;
const HC = Array.from({ length: MAXH }, () => new Vector4()), HO = Array.from({ length: MAXH }, () => new Vector4());
const handles = [];   // {c, r, head, o, v, home, target, grabbed, frozen, t}
let jig = { s: 0, v: 0 };   // bamboleo global al soltar

const U = {
  map: { value: null }, logo: { value: null }, uTime: { value: 0 },
  uHC: { value: HC }, uHO: { value: HO }, uHN: { value: 0 },
  uLook: { value: new Vector2() }, uLid: { value: 0 }, uEyeMode: { value: 0 }, uEyeScale: { value: 1 },
  uSmile: { value: 1 }, uWide: { value: 1 }, uOpen: { value: 0 }, uLaugh: { value: 0 }, uWave: { value: 0 },
  uBlush: { value: 0.6 }, uFrost: { value: 0 }, uLogoC: { value: new Vector2() }, uLogoR: { value: 0.1 },
  uProj: { value: 0 }, uArt: { value: new Vector4(1, 0, 0, 0) }, uOutfit: { value: 0 }, uHem: { value: -0.72 }, uCN: { value: -0.07 }
};
const VS = `
attribute vec4 aux;           // ao, cabeza, parte, frente
attribute vec4 aux2;          // suéter (rígido)
uniform vec4 uHC[${MAXH}]; uniform vec4 uHO[${MAXH}]; uniform int uHN;
varying vec3 vRest; varying vec3 vRN; varying vec3 vWN; varying vec3 vWP; varying vec4 vAux; varying float vSw; varying float vHide;
void main(){
  vec3 p = position; vSw = aux2.x; vHide = aux2.y; vec3 disp = vec3(0.); mat3 J = mat3(1.); float hd = aux.y;
  for(int i=0;i<${MAXH};i++){ if(i>=uHN) break;
    vec3 d = p-uHC[i].xyz; float r=uHC[i].w; float L=length(d); float q=L/r; if(q>=1.) continue;
    float m = (uHO[i].w>0.5 ? smoothstep(0.25,0.75,hd) : 1.-smoothstep(0.25,0.75,hd)) * (1.-smoothstep(0.15,0.6,aux2.x));
    float t = clamp((q-0.25)/0.75,0.,1.); float w=(1.-t*t*(3.-2.*t))*m;
    float dw = -(6.*t*(1.-t))/0.75*m;
    disp += w*uHO[i].xyz; J += outerProduct(uHO[i].xyz, dw*d/(max(L,1e-5)*r));
  }
  vec3 np = p + disp;
  vec3 n = normalize(transpose(inverse(J))*normal);
  vRest = p; vRN = normal; vAux = aux;
  vec4 wp = modelMatrix*vec4(np,1.); vWP = wp.xyz; vWN = normalize(mat3(viewMatrix)*normalize(mat3(modelMatrix)*n));
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const FS = `
uniform sampler2D map; uniform sampler2D logo; uniform float uTime; uniform vec2 uLook; uniform float uLid; uniform int uEyeMode;
uniform float uEyeScale; uniform float uSmile; uniform float uWide; uniform float uOpen; uniform float uLaugh; uniform float uWave;
uniform float uBlush; uniform float uFrost; uniform vec2 uLogoC; uniform float uLogoR; uniform float uProj; uniform vec4 uArt; uniform float uOutfit; uniform float uHem; uniform float uCN;
varying vec3 vRest; varying vec3 vRN; varying vec3 vWN; varying vec3 vWP; varying vec4 vAux; varying float vSw; varying float vHide;
const vec3 INK = vec3(0.07,0.055,0.05);
const vec3 LK = normalize(vec3(-0.35,0.55,0.78));
float ell(vec2 p, vec2 c, vec2 r){ vec2 d=(p-c)/r; return dot(d,d); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float aa(float d, float w){ return 1.-smoothstep(w-0.0018, w+0.0018, d); }
float hash(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float lit(vec3 n){ return (0.46 + 0.16*n.y + 0.52*max(dot(n,LK),0.) + 0.06*max(-n.y,0.)) / 0.9; }
vec3 eye(vec3 col, vec2 p, vec2 c, float side){
  vec2 r = vec2(0.0455,0.051)*uEyeScale;
  if(uEyeMode==1){ float d = abs(length((p-c-vec2(0.,0.012))*vec2(1.,1.15))-0.034); if(p.y < c.y+0.016) col=mix(col,INK,aa(d,0.0062)); return col; }
  if(uEyeMode==2){ vec2 a=c+vec2(-0.03*side,-0.026), m=c+vec2(0.022*side,0.), b=c+vec2(-0.03*side,0.026);
    return mix(col,INK,aa(min(seg(p,a,m),seg(p,m,b)),0.0065)); }
  if(uEyeMode==3){ vec2 q=(p-c)/r; float rr=length(q); if(rr<1.05){ float an=atan(q.y,q.x)+uTime*7.*side;
      float st=fract(rr*2.6-an/6.2831); float m=smoothstep(0.42,0.5,st)-smoothstep(0.9,0.98,st);
      col=mix(col,INK,m*smoothstep(1.05,0.95,rr)); } return col; }
  if(uEyeMode==4){ float d = abs(length((p-c+vec2(0.,0.006))*vec2(1.,1.2))-0.03); if(p.y > c.y-0.004) col=mix(col,INK,aa(d,0.006)); return col; }
  vec2 cc = c + uLook*vec2(0.011,0.009); float e = ell(p,cc,r);
  float lidLine = (c.y - r.y*1.15) + 2.3*r.y*uLid;
  if(e<1.0 && p.y>lidLine){
    float shade = smoothstep(-0.3,1.0,(p.y-cc.y)/r.y);
    vec3 pup = mix(INK, vec3(0.24,0.14,0.09), shade*0.55);
    float hl1 = ell(p, cc+vec2(0.013,-0.019)*uEyeScale, vec2(0.0165)*uEyeScale);
    float hl2 = ell(p, cc+vec2(-0.016,0.017)*uEyeScale, vec2(0.0072)*uEyeScale);
    pup = mix(pup, vec3(1.), smoothstep(1.15,0.85,hl1)); pup = mix(pup, vec3(1.), smoothstep(1.2,0.8,hl2)*0.9);
    col = mix(col, pup, smoothstep(1.0,0.86,e));
  }
  if(uLid>0.03 && ell(p,c,r*vec2(1.15,1.2))<1.0) col=mix(col,INK,aa(abs(p.y-lidLine),0.0045));
  return col;
}
vec3 mouth(vec3 col, vec2 p){
  vec2 m = vec2(0.4935,0.444); float hw = 0.07*uWide; float dx=(p.x-m.x)/hw; float adx=abs(dx);
  float yc = m.y - uSmile*0.034*dx*dx + uWave*0.006*sin(dx*9.+uTime*9.); vec3 LIP = vec3(0.40,0.22,0.12);
  if(uOpen<0.04){ float d = adx<1. ? abs(p.y-yc) : length(vec2((adx-1.)*hw, p.y-(m.y-uSmile*0.034+uWave*0.006*sin(sign(dx)*9.+uTime*9.))));
    return mix(col,LIP,aa(d,0.0062)); }
  float h = uOpen*0.036*sqrt(max(0.,1.-dx*dx)); float top = yc - h*(1.-uLaugh*0.9), bot = yc + h*(1.+uLaugh*0.5);
  float inside = step(adx,1.)*step(top,p.y)*step(p.y,bot); float edge = min(abs(p.y-top),abs(p.y-bot));
  if(adx<1.04 && p.y>top-0.008 && p.y<bot+0.008 && inside<0.5) col = mix(col, LIP, aa(min(edge, adx<1.?1.:(adx-1.)*hw),0.0062));
  if(inside>0.5){ vec3 c=vec3(0.36,0.09,0.1); float tng = ell(p, vec2(m.x, bot-0.004), vec2(hw*0.55, max(h*0.75,0.006)));
    c = mix(c, vec3(0.95,0.48,0.54), smoothstep(1.,0.8,tng)); col = mix(LIP, c, smoothstep(0.0,0.006,edge)); }
  return col;
}
void main(){
  if(uProj<0.5 && vHide>0.5) discard;   // torso oculto bajo el suéter
  vec3 nW = normalize(vWN); if(!gl_FrontFacing) nW = -nW;
  vec3 V = vec3(0.,0.,1.);
  float ao = vAux.x, hd = vAux.y; int part = int(vAux.z*255.+0.5); float fr = vAux.w;
  vec2 img = uProj>0.5 ? vec2(vRest.x/uArt.x + uArt.w, (vRest.y-uArt.y)/uArt.x + uArt.z) : vRest.xy;
  vec2 uvp = img*0.5+0.5;
  vec2 pimg = vec2(uvp.x, 1.-uvp.y);
  vec4 t = texture2D(map, uvp);
  float creamT = smoothstep(0.42,0.55,t.r)*smoothstep(0.38,0.5,t.g)*smoothstep(0.015,0.05,t.r-t.b)*(1.-smoothstep(0.42,0.5,t.r-t.b));
  float scarfImg = (1.-creamT)*smoothstep(0.5,0.53,pimg.y)*(1.-smoothstep(0.85,0.87,pimg.y))*((part==3||part==4)?0.:1.);
  float swS = smoothstep(0.4,0.6,vSw);
  float fm = max(swS, smoothstep(0.3,0.7,scarfImg));
  float faceM = fr * smoothstep(0.1,0.45,normalize(vRN).z) * smoothstep(0.5,0.8,hd) * (1.-smoothstep(0.8,1.0,length((pimg-vec2(0.494,0.395))/vec2(0.42,0.24))));
  float wf = uProj * fr * smoothstep(0.1,0.45,normalize(vRN).z) * smoothstep(0.35,0.75,t.a) * (part==6 ? 0. : 1.);
  wf *= 1.-creamT;
  // la tela azul del dibujo se sustituye por el azul liso 3D: solo se imprimen letras, íconos y logo
  float fabricT = smoothstep(0.12,0.28,t.b-t.r)*(1.-smoothstep(0.55,0.75,t.r+t.g));
  wf *= 1.-fabricT;
  // albedo procedural
  float blueW = uProj; bool blue = blueW>0.5;
  vec3 proc, procB, procW;
  {
    vec3 q = vRest*vec3(1.,1.,1.);
    float rib = part==2 ? sin(atan(q.x,q.z+0.07)*90.) : part>=5 ? sin(q.x*260.) : sin(q.x*150.+sin(q.y*40.)*1.5);
    float n = vnoise(vRest*90.)*0.6+vnoise(vRest*240.)*0.4;
    procB = vec3(0.05,0.44,0.86)*(0.985+0.012*rib+0.02*(n-0.5));
    procW = vec3(0.99,0.962,0.905)*(0.985+0.03*vnoise(vRest*25.));
    if(uProj>0.5){
      vec3 GOLD = vec3(0.98,0.74,0.12), RED = vec3(0.82,0.08,0.1), GRN = vec3(0.04,0.48,0.2);
      float knit = 0.985+0.015*rib;
      if(part==6) procB = (uOutfit>0.5 ? GOLD : vec3(0.06,0.42,0.82))*(0.9+0.1*n);
      if(part==8) procB = GOLD*(0.9+0.1*n);
      if(part==7){ float st = fract(vRest.y/0.075); procB = (st<0.5 ? RED : GRN)*knit; if(abs(st-0.5)<0.04 || st<0.04) procB = GOLD*knit; }
      if(uOutfit>0.5 && part==1){
        float h = vRest.y-uHem;
        if(h<0.15){
          float ang = atan(vRest.x, vRest.z-uCN); float s = ang*0.55; float cw = 0.085;
          float cu = fract(s/cw), ci = floor(s/cw); float v = (h-0.032)/0.076;
          vec3 c = h<0.022 ? RED : h<0.031 ? GOLD : h<0.108 ? GRN : h<0.117 ? GOLD : h<0.14 ? RED : procB;
          if(h>0.031 && h<0.108){
            vec2 q = vec2(cu-0.5, v-0.5);
            if(mod(ci,2.)<0.5){ float r = length(q); float a = atan(q.y,q.x); float arm = abs(sin(a*3.));
              if(r<0.34 && (arm<0.12*(0.34/max(r,0.04)) || r<0.07)) c = GOLD; }
            else { float dd = abs(q.x)+abs(q.y); if(abs(dd-0.27)<0.05) c = vec3(0.98,0.52,0.1); if(dd<0.08) c = GOLD; }
          }
          procB = c*knit*(0.95+0.08*(n-0.5));
        }
      }
    }
    proc = mix(procW, procB, blueW);
  }
  float L = lit(nW), L0 = lit(normalize(vRN));
  float sh = clamp(L*mix(0.3,1.,ao*ao),0.,1.25);
  vec3 colP = proc * mix(mix(vec3(0.74,0.75,0.8), vec3(1.0), smoothstep(0.2,0.95,sh)) * (0.9+0.1*sh), vec3(sh), blueW);
  vec3 colT = t.rgb * clamp(L/max(L0,0.25),0.55,1.45);
  // logo oficial (calcomanía)
  vec2 dl = (img-uLogoC)/uLogoR;
  float dlr = length(dl);
  if(uProj>0.5 && (part==5 || part==6 || dlr<1.6)) wf = 0.;   // cola de la bufanda: tela lisa + logo oficial (sin el dibujo viejo)
  vec3 col = mix(colP, colT, wf);
  // logo oficial encima de todo (no depende de la máscara del arte)
  float lw = uProj * fr * smoothstep(0.05,0.35,normalize(vRN).z);
  if(lw>0.01 && dot(dl,dl)<1.05){ vec4 lg = texture2D(logo, dl*0.5+0.5, -0.8);
    float pr = 1.0;
    col = mix(col, lg.rgb*pr*clamp(L/max(L0,0.25),0.75,1.3), lg.a*lw); }
  // cara
  float face = faceM*(1.-uProj);
  if(face>0.01){
    vec3 cf = col;
    float b = max(exp(-ell(pimg,vec2(0.259,0.415),vec2(0.062,0.04))*1.5), exp(-ell(pimg,vec2(0.715,0.413),vec2(0.062,0.04))*1.5));
    cf = mix(cf, vec3(1.,0.6,0.62), b*0.62*uBlush);
    cf = eye(cf,pimg,vec2(0.371,0.316),1.); cf = eye(cf,pimg,vec2(0.617,0.316),-1.);
    cf = mouth(cf,pimg);
    col = mix(col, cf, face);
  }
  // brillo suave + luz de borde
  vec3 H = normalize(LK+V); float sp = pow(max(dot(nW,H),0.),blue?18.:32.)*(blue?0.08:0.06);
  col += sp*(1.-wf*0.6);
  col += vec3(0.45,0.62,0.95)*pow(1.-max(dot(nW,V),0.),3.)*0.07;
  col = mix(col, vec3(0.78,0.92,1.), uFrost*0.3);
  gl_FragColor = vec4(col,1.);
}`;
const bodyMat = new ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, side: 2 });
const geo = new BufferGeometry();
const body = new Mesh(geo, bodyMat); body.frustumCulled = false; head.add(body);
// suéter: malla aparte, rígida (sin asas), con el arte impreso
const SU = { ...U, uHN: { value: 0 }, uProj: { value: 1 }, uArt: { value: new Vector4(1, 0, 0, 0) }, uFrost: { value: 0 } };
const sweaterMat = new ShaderMaterial({ uniforms: SU, vertexShader: VS, fragmentShader: FS, side: 2 });
const sweaterMesh = new Mesh(new BufferGeometry(), sweaterMat); sweaterMesh.frustumCulled = false;
const xmasMesh = new Mesh(new BufferGeometry(), sweaterMat); xmasMesh.frustumCulled = false; xmasMesh.visible = false;
// sombra de oclusión: la malla de reposo se usa para tocar (raycast)
let rig = null, ready = false, NVERT = 0, restPos = null, auxArr = null, auxArr2 = null;

// ---------------------------------------------------------------- lentes rígidos
function rrect(path, cx, cy, hw, hh, r, hole) {
  const p = hole ? new Path() : path; const x0 = cx - hw, x1 = cx + hw, y0 = cy - hh, y1 = cy + hh;
  p.moveTo(x0 + r, y0); p.lineTo(x1 - r, y0); p.quadraticCurveTo(x1, y0, x1, y0 + r); p.lineTo(x1, y1 - r); p.quadraticCurveTo(x1, y1, x1 - r, y1);
  p.lineTo(x0 + r, y1); p.quadraticCurveTo(x0, y1, x0, y1 - r); p.lineTo(x0, y0 + r); p.quadraticCurveTo(x0, y0, x0 + r, y0); return p;
}
const GC = new Vector3(-0.0144, 0.388, 0.47);         // pivote de los lentes (centro del puente)
let BEND = 0.67;                                    // curvatura del armazón
const glassesPivot = new Group(); head.add(glassesPivot);
const glasses = new Group(); glassesPivot.add(glasses);
const frameMat = new MeshPhysicalMaterial({ color: 0x020203, roughness: 0.38, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.35, envMapIntensity: 0.45 });
const lensMat = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 1.6, depthWrite: false });
const glassParts = [];
function bend(g, zc) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) - BEND * x * x + zc); } g.computeVertexNormals(); return g; }
const extr = { depth: 0.04, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 5, curveSegments: 20 };
function buildFrames() {
for (const s of [-1, 1]) {
  const sh = new Shape(); rrect(sh, s * 0.327, 0, 0.283, 0.181, 0.105); sh.holes.push(rrect(null, s * 0.31, -0.004, 0.204, 0.148, 0.085, true));
  const fm = new Mesh(bend(new ExtrudeGeometry(sh, extr), -0.02), frameMat); glasses.add(fm); glassParts.push(fm);
  const ls = new Shape(); rrect(ls, s * 0.31, -0.004, 0.206, 0.15, 0.086);
  const lens = new Mesh(bend(new ShapeGeometry(ls, 16), 0.002), lensMat); glasses.add(lens); glassParts.push(lens);
}
{ const br = new Shape(); rrect(br, 0, 0.069, 0.06, 0.036, 0.03); const bm = new Mesh(bend(new ExtrudeGeometry(br, extr), -0.02), frameMat); glasses.add(bm); glassParts.push(bm); }
{ const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 128); g.addColorStop(0.18, 'rgba(255,255,255,0)'); g.addColorStop(0.26, 'rgba(255,255,255,0.7)');
  g.addColorStop(0.32, 'rgba(255,255,255,0)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(0.44, 'rgba(255,255,255,0.35)'); g.addColorStop(0.48, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128); const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
  for (const s of [-1, 1]) { const ls = new Shape(); rrect(ls, s * 0.31, -0.004, 0.2, 0.144, 0.082); const geo2 = new ShapeGeometry(ls, 16);
    const uv = geo2.attributes.uv, pos = geo2.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - s * 0.31) / 0.4 + 0.5, pos.getY(i) / 0.288 + 0.5);
    bend(geo2, 0.006); glasses.add(new Mesh(geo2, new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false }))); } }
}
// el grupo "glasses" está en coordenadas relativas al pivote; las piezas se dibujaron centradas en el puente
glasses.position.set(0, 0, 0);
const gl = { pos: new Vector3(), vel: new Vector3(), roll: 0, rollV: 0, yaw: 0, yawV: 0, pitch: 0, pitchV: 0, adjust: 0, push: new Vector3() };
function buildTemples() {
  const th = glasses.rotation.x, c = Math.cos(th), sn = Math.sin(th);
  for (const pts of rig.temples) {
    const s = Math.sign(pts[0][0]);
    const hx = s * 0.61, hy = rig.yTemple - GC.y, hz = -BEND * 0.61 * 0.61 - 0.0;
    const P3 = [new Vector3(hx, hy * c - hz * sn, hy * sn + hz * c)];
    for (const p of pts) P3.push(new Vector3(p[0] - GC.x, p[1] - GC.y, p[2] - GC.z));
    glassesPivot.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(P3), 40, 0.027, 12, false), frameMat));
  }
}
