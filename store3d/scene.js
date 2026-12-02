/* ==========================================================================
   The Kamal Jewellers shopfront, Main Road, Sadar Bazar, in three.js.
   Built from photographs of the real facade: bronze fluted cladding, the lotus
   plaque, steel KAMAL JEWELLERS letters, "An elegant collection", the soffit of
   downlights, the LED screens, the glass front with the lit shop inside.

   It answers to the site's light:
     · the key light follows the same pointer as the gold satin behind the hero
       (KJFX.light), so the letters gleam where the page is lit
     · the festival glow of the hero tints the fill light
     · the shop's real opening hours switch its lights: open = interior, downlights
       and screens on; closed = a dim shop and screens that say when it opens
     · scrolling the hero away dims it

   Build: see build.mjs (bundled with three.js into /store3d.js).
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, PlaneGeometry, CylinderGeometry, TorusGeometry,
  SphereGeometry, ConeGeometry, TubeGeometry, CatmullRomCurve3, Vector3, Color, MeshStandardMaterial, MeshBasicMaterial,
  ShaderMaterial, CanvasTexture, SpotLight, PointLight, HemisphereLight, Object3D, PMREMGenerator, FogExp2,
  ACESFilmicToneMapping, SRGBColorSpace, PCFSoftShadowMap, RepeatWrapping, AdditiveBlending, DoubleSide, BackSide, InstancedMesh, MathUtils,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import SIGN_FONT from './marcellus-sign.json';

const W = 6, H = 12.4;              // facade, metres-ish
const GOLD = new Color('#E8C778');

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new CanvasTexture(c); if (srgb) t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; }

/* fluted cladding: one flute per texel column, repeated across the facade */
function fluteNormal() {
  const [c, g] = canvas(64, 2), img = g.createImageData(64, 2);
  for (let x = 0; x < 64; x++) {
    const s = Math.sin((x / 64) * Math.PI * 2) * 0.85;          // slope of a cosine profile
    const n = new Vector3(-s, 0, 1).normalize();
    for (let y = 0; y < 2; y++) { const i = (y * 64 + x) * 4; img.data[i] = (n.x * .5 + .5) * 255; img.data[i + 1] = 128; img.data[i + 2] = (n.z * .5 + .5) * 255; img.data[i + 3] = 255; }
  }
  g.putImageData(img, 0, 0);
  const t = tex(c, false); t.wrapS = t.wrapT = RepeatWrapping; return t;
}

const glowMat = (strength = .2, color = '#FFE3A8') => new ShaderMaterial({
  uniforms: { u: { value: 1 }, c: { value: new Color(color) }, k: { value: strength } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float u;uniform vec3 c;uniform float k;varying vec2 v;void main(){gl_FragColor=vec4(c,v.y*v.y*k*u);}',
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
});
const spillMat = color => new ShaderMaterial({
  uniforms: { u: { value: 1 }, c: { value: new Color(color) } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float u;uniform vec3 c;varying vec2 v;void main(){float d=length((v-.5)*vec2(1.,1.8));gl_FragColor=vec4(c,smoothstep(.5,0.,d)*.55*u);}',
  transparent: true, depthWrite: false, blending: AdditiveBlending,
});

export function mount(host, opts = {}) {
  const light = opts.light || (() => ({ x: 0, y: 0, active: false }));
  const shop = opts.shop || (() => ({ open: true, label: '' }));
  const tint = opts.tint || (() => '');
  const screenText = opts.screenText || (() => ['ONLINE BOUTIQUE', 'LAUNCHING SOON']);
  const scroll = opts.scroll || (() => 0);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: opts.still ? 'high-performance' : 'low-power', preserveDrawingBuffer: !!opts.still });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const cv = renderer.domElement; cv.setAttribute('aria-hidden', 'true'); cv.className = 'store3d';

  const scene = new Scene();
  scene.fog = new FogExp2(0x000000, 0.028);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.32;
  // materials that carry their own envMap keep their own envMapIntensity (scene.environmentIntensity
  // only replaces it for materials that borrow scene.environment): the steel letters need far more reflection

  const camera = new PerspectiveCamera(34, 0.8, 0.5, 80);
  const target = new Vector3(0, 6.1, 0);

  /* ---------- materials ---------- */
  const flute = fluteNormal(); flute.repeat.set(54, 1);
  const cladM = new MeshStandardMaterial({ color: '#3E2D21', metalness: .32, roughness: .5, normalMap: flute }); cladM.normalScale.set(.42, .42);
  const frameM = new MeshStandardMaterial({ color: '#5B4332', metalness: .6, roughness: .38 });
  const darkM = new MeshStandardMaterial({ color: '#0F0D0B', metalness: .2, roughness: .7 });
  const steelM = new MeshStandardMaterial({ color: '#F7EBD3', metalness: 1, roughness: .14, envMap: env, envMapIntensity: 1.5 });
  const wallM = new MeshStandardMaterial({ color: '#1E1B18', metalness: 0, roughness: .95 });
  const groundM = new MeshStandardMaterial({ color: '#0A0908', metalness: .1, roughness: .78 });
  const glassM = new MeshStandardMaterial({ color: '#0B0D10', metalness: .9, roughness: .06, transparent: true, opacity: .18, envMap: env, envMapIntensity: .7, depthWrite: false });
  const mullionM = new MeshStandardMaterial({ color: '#141210', metalness: .8, roughness: .3 });

  const root = new Group(); scene.add(root);
  const add = (geo, mat, x, y, z, parent = root) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  /* ---------- street, steps, neighbours ---------- */
  const ground = add(new PlaneGeometry(40, 24), groundM, 0, 0, 4); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  add(new BoxGeometry(W + .3, .22, 1.2), darkM, 0, .11, .95).receiveShadow = true;
  add(new BoxGeometry(W + .3, .22, .7), darkM, 0, .33, .55).receiveShadow = true;
  const nL = add(new BoxGeometry(4, H - 1.2, 3), wallM, -W / 2 - 2.02, (H - 1.2) / 2, -1.3);
  const nR = add(new BoxGeometry(4, H - 2.4, 3), wallM, W / 2 + 2.02, (H - 2.4) / 2, -1.1);
  nL.receiveShadow = nR.receiveShadow = true;

  /* ---------- the tower of cladding ---------- */
  const cladH = H - 5.7;
  const clad = add(new BoxGeometry(W - .5, cladH, .3), cladM, 0, 5.7 + cladH / 2, 0); clad.receiveShadow = true;
  [-1, 1].forEach(s => { const f = add(new BoxGeometry(.28, H - 5.4, .5), frameM, s * (W / 2 - .14), 5.4 + (H - 5.4) / 2, .1); f.receiveShadow = f.castShadow = true; });
  add(new BoxGeometry(W, .3, .55), frameM, 0, H + .1, .1).castShadow = true;

  /* plaque: the lotus disc */
  const plaque = new Group(); plaque.position.set(0, H - 1.55, .24); root.add(plaque);
  const rim = add(new TorusGeometry(.74, .06, 12, 48), steelM, 0, 0, 0, plaque); rim.castShadow = true;
  const faceM = new MeshStandardMaterial({ color: '#ffffff', metalness: .3, roughness: .35 });
  const face = add(new CylinderGeometry(.72, .72, .08, 48), faceM, 0, 0, -.02, plaque); face.rotation.x = Math.PI / 2; face.castShadow = true;
  if (opts.logo) {
    const img = new Image(); img.onload = () => {
      const [c, g] = canvas(256, 256); g.fillStyle = '#0b0906'; g.fillRect(0, 0, 256, 256); g.drawImage(img, 0, 0, 256, 256);
      faceM.map = tex(c); faceM.needsUpdate = true; want();
    }; img.src = opts.logo;
  }

  /* letters: KAMAL over JEWELLERS, steel on stand-offs so they throw shadows on the flutes */
  const font = new FontLoader().parse(SIGN_FONT);
  function word(text, width, y, z) {
    const g = new TextGeometry(text, { font, size: 1, depth: .16, curveSegments: 5, bevelEnabled: true, bevelThickness: .03, bevelSize: .022, bevelSegments: 2 });
    g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, 0, 0);
    const m = new Mesh(g, steelM); const k = width / (b.max.x - b.min.x); m.scale.set(k, k, 1); m.position.set(0, y, z);
    m.castShadow = true; root.add(m); return m;
  }
  word('KAMAL', 4.3, H - 4.15, .2);
  word('JEWELLERS', 5.05, H - 5.55, .2);

  /* "An elegant collection . . ." in gold script */
  const [sc, sg] = canvas(1024, 160);
  const scriptM = new MeshStandardMaterial({ color: '#F0C870', metalness: .45, roughness: .35, transparent: true, emissive: '#7a5414', depthWrite: false });
  const script = add(new PlaneGeometry(4.9, .77), scriptM, .2, H - 6.3, .21);
  function drawScript() {
    sg.clearRect(0, 0, 1024, 160); sg.fillStyle = '#fff'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.font = 'italic 600 112px "Cormorant Garamond", "Times New Roman", serif';
    sg.fillText('An elegant collection . . .', 512, 84);
    scriptM.map = tex(sc); scriptM.alphaMap = scriptM.map; scriptM.needsUpdate = true;
  }

  /* ---------- soffit with downlights ---------- */
  const soffit = add(new BoxGeometry(W, .5, 1.1), darkM, 0, 5.45, .35); soffit.castShadow = soffit.receiveShadow = true;
  const dl = [], cones = [];
  const dlM = new MeshBasicMaterial({ color: '#FFF3D6', toneMapped: false });
  for (let i = 0; i < 6; i++) {
    const x = -2.4 + i * .96;
    const d = add(new CylinderGeometry(.11, .11, .02, 20), dlM, x, 5.19, .55); dl.push(d);
    const c = add(new ConeGeometry(.55, 1.5, 24, 1, true), glowMat(.14), x, 4.45, .62); cones.push(c);
  }
  const soffitLight = new PointLight('#FFE7BF', 6, 6, 2); soffitLight.position.set(0, 4.9, 1.4); root.add(soffitLight);

  /* ---------- LED screens ---------- */
  const [lc, lg] = canvas(1024, 256);
  const ledT = tex(lc);
  const ledM = new MeshBasicMaterial({ map: ledT, toneMapped: false });
  add(new BoxGeometry(W - .2, 1.36, .12), darkM, 0, 4.48, .08);
  add(new PlaneGeometry(W - .4, 1.2), ledM, 0, 4.48, .145);

  /* ---------- glass front and the shop inside ---------- */
  const inside = new Group(); root.add(inside);
  const roomM = new MeshStandardMaterial({ color: '#7A5A3A', roughness: .85, side: BackSide, emissive: '#2a1808', emissiveIntensity: 1 });
  add(new BoxGeometry(W - .4, 3.4, 6), roomM, 0, 2.15, -3.05, inside);
  const [kc, kg] = canvas(512, 128);
  const kM = new MeshBasicMaterial({ transparent: true, toneMapped: false, color: '#FFE6AE' });
  add(new PlaneGeometry(3.9, 1.05), new MeshBasicMaterial({ color: '#160E07' }), 0, 2.55, -5.95, inside);   // a dark board, so the lit letters read through the glass
  add(new PlaneGeometry(3.4, .85), kM, 0, 2.55, -5.9, inside);
  function drawInside() {
    kg.clearRect(0, 0, 512, 128); kg.fillStyle = '#fff'; kg.textAlign = 'center'; kg.textBaseline = 'middle';
    kg.font = '400 92px Marcellus, "Times New Roman", serif'; kg.fillText("KAMAL'S", 256, 70);
    kM.map = tex(kc); kM.needsUpdate = true;
  }
  // shelves of packed jewellery on both side walls
  const shelfM = new MeshStandardMaterial({ color: '#2a1d12', roughness: .6 });
  const itemCols = ['#C9304A', '#E8C778', '#5FB48A', '#3C6FD0', '#F2E7D0', '#B0368F'];
  const items = new InstancedMesh(new BoxGeometry(.2, .26, .05), new MeshStandardMaterial({ roughness: .4, metalness: .2, emissive: '#221408' }), 160);
  let n = 0; const o = new Object3D();
  [-1, 1].forEach(s => {
    for (let r = 0; r < 4; r++) {
      add(new BoxGeometry(.35, .04, 4.6), shelfM, s * (W / 2 - .45), .9 + r * .62, -3.2, inside);
      for (let k = 0; k < 20 && n < 160; k++, n++) {
        o.position.set(s * (W / 2 - .5), 1.06 + r * .62, -.9 - k * .23); o.rotation.y = s * Math.PI / 2; o.updateMatrix();
        items.setMatrixAt(n, o.matrix); items.setColorAt(n, new Color(itemCols[(k + r * 3 + (s > 0 ? 2 : 0)) % itemCols.length]));
      }
    }
  });
  items.count = n; inside.add(items);
  add(new BoxGeometry(2.2, 1, .8), new MeshStandardMaterial({ color: '#B9A585', roughness: .3, metalness: .2 }), .4, .9, -3.6, inside);   // counter
  add(new BoxGeometry(2.3, .05, .9), new MeshStandardMaterial({ color: '#E8C778', roughness: .25, metalness: .9 }), .4, 1.42, -3.6, inside);
  // chandelier
  const chand = new Group(); chand.position.set(-.2, 3.68, -2.4); inside.add(chand);
  const crystalM = new MeshBasicMaterial({ color: '#FFF1CF', toneMapped: false });
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? .32 : .22; add(new SphereGeometry(.045, 8, 6), crystalM, Math.cos(a) * r, -(i % 3) * .1, Math.sin(a) * r, chand); }
  const shopLight = new PointLight('#FFC98A', 22, 9, 2); shopLight.position.set(0, 3.1, -2.2); inside.add(shopLight);
  const spill = add(new PlaneGeometry(5.2, 3.2), spillMat('#FFC882'), 0, .46, 1.6); spill.rotation.x = -Math.PI / 2;

  // glass panes, mullions, the door gap
  add(new PlaneGeometry(W - .4, 3.55), glassM, 0, 2.2, .02);
  [-2.8, -.85, .85, 2.8].forEach(x => { const m = add(new BoxGeometry(.08, 3.6, .1), mullionM, x, 2.22, .03); m.castShadow = true; });
  add(new BoxGeometry(W, .14, .14), mullionM, 0, 3.98, .05);
  const slide = canvas(256, 64); slide[1].fillStyle = '#e9e9e9'; slide[1].fillRect(0, 0, 256, 64); slide[1].fillStyle = '#222'; slide[1].font = '700 40px Jost, sans-serif'; slide[1].textAlign = 'center'; slide[1].fillText('SLIDE', 128, 46);
  [-1.85, 1.85].forEach(x => add(new PlaneGeometry(.5, .13), new MeshStandardMaterial({ map: tex(slide[0]), roughness: .6 }), x, 1.3, .04));

  /* overhead cables, as on Main Road: strung above the plaque so they never cross the name */
  const cableM = new MeshStandardMaterial({ color: '#050505', roughness: .6 });
  [[12.35, .45, -.2], [11.95, .3, .15]].forEach(([y, sag, tw]) => {
    const pts = [new Vector3(-9, y + tw, 2.2), new Vector3(-3, y - sag * .8, 2.4), new Vector3(0, y - sag, 2.5), new Vector3(3, y - sag * .7, 2.4), new Vector3(9, y - tw, 2.2)];
    const m = add(new TubeGeometry(new CatmullRomCurve3(pts), 48, .018, 5), cableM, 0, 0, 0); m.castShadow = true;
  });

  /* ---------- lights ---------- */
  const hemi = new HemisphereLight('#FFE9C4', '#0A0806', .35); scene.add(hemi);
  const key = new SpotLight('#FFD58A', 700, 40, .5, .75, 1.6);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  key.shadow.camera.near = 4; key.shadow.camera.far = 30;
  key.target.position.copy(target); scene.add(key, key.target);
  const rimL = new SpotLight('#FFFFFF', 160, 40, .55, .9, 1.6); rimL.position.set(-7, 13, 6); rimL.target.position.set(0, 7, 0); scene.add(rimL, rimL.target);

  /* ---------- screens: gold mandala · the launch · a twinkle ---------- */
  let screenT = 0;
  function drawScreens(t, state) {
    const g = lg; g.fillStyle = '#030201'; g.fillRect(0, 0, 1024, 256);
    const on = state.open ? 1 : .55;
    // left: a slowly turning mandala
    g.save(); g.translate(170, 128); g.rotate(t * .25); g.globalAlpha = on;
    for (let ring = 0; ring < 4; ring++) {
      const r = 26 + ring * 24, petals = 8 + ring * 4;
      for (let i = 0; i < petals; i++) {
        g.rotate(Math.PI * 2 / petals);
        g.fillStyle = ring % 2 ? '#F6D98E' : '#C99A3E';
        g.beginPath(); g.ellipse(r, 0, 9 + ring * 1.5, 4 + ring, 0, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
    // middle: the words
    const lines = state.open ? screenText() : ['OPENS ' + (state.label || 'SOON').replace(/^opens\s*/i, '').toUpperCase(), 'SADAR BAZAR'];
    const which = Math.floor(t / 3.2) % lines.length, k = (t % 3.2) / 3.2, a = Math.min(1, k * 6, (1 - k) * 6);
    g.globalAlpha = a * on; g.textAlign = 'center'; g.textBaseline = 'middle';
    const grad = g.createLinearGradient(360, 0, 664, 0); grad.addColorStop(0, '#B8892F'); grad.addColorStop(.5, '#FFF2C8'); grad.addColorStop(1, '#B8892F');
    g.fillStyle = grad; g.font = '400 54px Marcellus, serif'; g.fillText(lines[which], 512, 128, 330);
    g.globalAlpha = 1;
    // right: sparkle field
    for (let i = 0; i < 26; i++) {
      const x = 720 + ((i * 97) % 260), y = 30 + ((i * 53) % 200), s = (Math.sin(t * 2 + i) * .5 + .5);
      g.globalAlpha = s * on; g.fillStyle = '#FFF4D6'; g.beginPath(); g.arc(x, y, 1 + s * 3, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // panel seams, like three separate screens
    g.fillStyle = '#000'; g.fillRect(338, 0, 8, 256); g.fillRect(678, 0, 8, 256);
    // scan lines
    g.globalAlpha = .18; for (let y = 0; y < 256; y += 4) g.fillRect(0, y, 1024, 1); g.globalAlpha = 1;
    ledT.needsUpdate = true;
  }

  /* ---------- size, camera ---------- */
  let w = 1, h = 1;
  function size() {
    w = host.clientWidth || 1; h = host.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole facade in frame whatever the box shape
    const fitH = 13.6, fitW = 9.4;
    const dist = Math.max(fitH / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2)), fitW / 2 / (Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
    camera.userData.dist = dist * 1.02;
    camera.updateProjectionMatrix(); want();
  }

  /* ---------- state that the page drives ---------- */
  const s = { lx: 0, ly: .15, az: 0, el: 0, open: 1, dim: 1, idle: 0, tint: new Color(), lastTint: '' };
  let needs = true;
  function want() { needs = true; }

  function step(t, dt) {
    const L = light(), st = shop(), sc = scroll();
    // idle: the light drifts across the sign by itself
    const auto = !L.active;
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const tx = auto ? Math.sin(t * .23) * .38 : cl(L.x, -1.2, 1.2), ty = auto ? .18 + Math.sin(t * .31) * .16 : cl(L.y, -.3, 1);
    const e = 1 - Math.pow(.001, dt);                       // frame-rate independent smoothing
    s.lx += (tx - s.lx) * e * .9; s.ly += (ty - s.ly) * e * .9;
    s.az += ((auto ? Math.sin(t * .11) * .05 : tx * .2) - s.az) * e * .6;
    s.el += ((auto ? 0 : -ty * .06) - s.el) * e * .6;
    s.open += ((st.open ? 1 : 0) - s.open) * e * .4;
    s.dim += ((1 - Math.min(1, sc) * .75) - s.dim) * e;

    // the key light rakes the facade from where the pointer is
    key.position.set(s.lx * 16, 6.5 + s.ly * 12, 9.5);
    key.intensity = 700 * s.dim;
    rimL.intensity = 160 * s.dim;
    const tc = tint();
    if (tc !== s.lastTint) { s.lastTint = tc; try { s.tint.set(tc || '#FFE9C4'); } catch (x) { s.tint.set('#FFE9C4'); } hemi.color.copy(new Color('#FFE9C4').lerp(s.tint, .5)); }

    // the shop's own lights follow its opening hours
    const op = s.open;
    shopLight.intensity = (4 + 22 * op) * s.dim;
    roomM.emissiveIntensity = .15 + .55 * op;
    kM.opacity = .35 + .65 * op;
    crystalM.color.setScalar(.35 + .65 * op).multiply(new Color('#FFF1CF'));
    dlM.color.setRGB(.3 + .7 * op, .28 + .67 * op, .22 + .6 * op);
    cones.forEach(c => { c.material.uniforms.u.value = op * s.dim; });
    spill.material.uniforms.u.value = (.25 + .75 * op) * s.dim;
    soffitLight.intensity = (1 + 6 * op) * s.dim;

    // camera: a slow breath, and a turn toward the pointer
    const d = camera.userData.dist || 22;
    const az = s.az, el = .1 + s.el;
    camera.position.set(Math.sin(az) * d, target.y - 3.4 + Math.sin(el) * d * .4, Math.cos(az) * d);
    camera.lookAt(target);

    if (t - screenT > .08) { screenT = t; drawScreens(t, st); }
  }

  /* ---------- loop ---------- */
  let raf = 0, last = 0, t0 = performance.now(), visible = true, dead = false, frames = 0;
  const samples = []; let judged = false;
  function frame(now) {
    raf = 0; if (dead || !visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 31) return;                                 // ~30 fps is plenty for light that glides
    const dt = last ? Math.min(.1, (now - last) / 1000) : .016;
    // the speed check: the median frame over 48 frames, or over what ~4 s gave if frames are that slow
    if (last && !opts.noWatch && samples.length < 48 && now - t0 > 1500) samples.push(now - last);
    last = now;
    step((now - t0) / 1000, dt);
    renderer.render(scene, camera);
    if (!frames++ && opts.onReady) opts.onReady();
    if (!judged && (samples.length === 48 || (samples.length >= 6 && now - t0 > 5500))) {
      judged = true;
      const sorted = samples.slice().sort((a, b) => a - b), m = sorted[sorted.length >> 1];
      if (m > 48 && opts.onSlow) { stop(); opts.onSlow(m); }
    }
  }
  function go() { if (opts.still) return;   // a still is one deterministic frame: no loop
    if (!raf && !dead && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() {
    dead = true; cancelAnimationFrame(raf); raf = 0; if (ro) ro.disconnect(); if (io) io.disconnect();
    document.removeEventListener('visibilitychange', go);
    renderer.dispose(); pmrem.dispose(); env.dispose();
    try { renderer.forceContextLoss(); } catch (e) {}
    cv.remove();
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); if (opts.onSlow) opts.onSlow(-1); });

  host.appendChild(cv);
  const ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(host);
  const io = window.IntersectionObserver ? new IntersectionObserver(([en]) => { visible = en.isIntersecting; go(); }) : null; if (io) io.observe(host);
  document.addEventListener('visibilitychange', go);
  size();

  // text on canvases waits for the web fonts, so the sign is drawn in the right letters
  const fontsReady = document.fonts && document.fonts.load
    ? Promise.race([Promise.all(['italic 500 40px "Cormorant Garamond"', '400 40px Marcellus', '700 20px Jost'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1800))])
    : Promise.resolve();
  fontsReady.then(() => { drawScript(); drawInside(); want(); });

  // a single still frame (for the poster image), or the live loop
  if (opts.still) {
    return fontsReady.then(() => new Promise(r => setTimeout(r, 400))).then(() => {
      step(opts.still.t || 2.2, 1); for (let i = 0; i < 60; i++) step(opts.still.t || 2.2, .05);
      renderer.render(scene, camera); return { canvas: cv, stop };
    });
  }
  go();
  return { stop, canvas: cv };
}
