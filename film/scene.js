/* ==========================================================================
   Not for the locker: the homepage's 3D, in three.js.

   locker(canvas)  A wall of bank lockers. Number 132 (the shop's address) stands open; behind it
                   a lotus in gold, enamel and pearls. set(p) runs the film, p 0 → 1: the camera
                   goes through the door, the bud opens. The canvas is transparent, so the page's
                   own colour (and its type) is what lies behind the wall.
   jhumka(canvas)  A bell earring on a real pendulum. push(v) swings it.

   Both are drawings made for the site, not products. Build: film/build.mjs. Stills: film/stills.mjs.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Color, Vector2, Vector3, Quaternion,
  BufferGeometry, Float32BufferAttribute, PlaneGeometry, BoxGeometry, SphereGeometry, IcosahedronGeometry, TorusGeometry,
  CylinderGeometry, LatheGeometry, TubeGeometry, CatmullRomCurve3, CanvasTexture, SRGBColorSpace, NoColorSpace,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial, PMREMGenerator, DirectionalLight, PointLight,
  NeutralToneMapping, BackSide, DoubleSide, MathUtils,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const { lerp, clamp, smoothstep } = MathUtils;
const ramp = (p, a, b) => smoothstep(p, a, b);
const PINK = '#D4006C';

/* ---------- shared: renderer, light, materials ---------- */
function stage(canvas, { fov, dpr }) {
  const r = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!dpr });
  r.toneMapping = NeutralToneMapping; r.outputColorSpace = SRGBColorSpace; r.setClearColor(0, 0);
  const s = new Scene(), cam = new PerspectiveCamera(fov, 1, .05, 60);
  s.environment = new PMREMGenerator(r).fromScene(room(), .03).texture;
  let ratio = dpr || Math.min(devicePixelRatio || 1, 2), w = 0, h = 0;
  const fit = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H || (W === w && H === h)) return false;
    w = W; h = H; r.setPixelRatio(ratio); r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); return true;
  };
  const coarser = () => { if (dpr || ratio <= 1) return false; ratio = Math.max(1, ratio * .7); w = 0; return true; };
  return { r, s, cam, fit, coarser };
}
// what the gold reflects: a bright studio with a pink floor
function room() {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(20, 32, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float t=p.y*.5+.5;vec3 c=mix(vec3(.34,.03,.14),vec3(.2,.12,.08),smoothstep(.2,.55,t));c=mix(c,vec3(.6,.5,.4),smoothstep(.55,1.,t));gl_FragColor=vec4(c,1.);}',
  })));
  const box = (w, h, x, y, z, k, hex = '#FFF6E6') => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k), side: DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(10, 5, 2, 4, 14, 1.5); box(9, 2.5, 0, 10, 4, 6); box(1.6, 11, -10, 2, 4, 6); box(1.4, 9, 10, 0, 3, 3.6, '#FFDCA8'); box(6, 3, 0, 4, -11, 2);
  return s;
}
const goldMat = (hex = '#FFD98F', rough = .2) => new MeshStandardMaterial({ color: hex, metalness: 1, roughness: rough, envMapIntensity: 1.15 });
const pearlMat = () => new MeshPhysicalMaterial({ color: '#FFF6EA', roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .15, sheen: 1, sheenColor: new Color('#FFC4DA'), sheenRoughness: .4 });
const gemMat = hex => new MeshPhysicalMaterial({ color: hex, roughness: .05, metalness: .25, clearcoat: 1, flatShading: true, envMapIntensity: 2 });
function paint(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.anisotropy = 8; return t;
}
const sphere = (r, d = 2) => new IcosahedronGeometry(r, d);
const at = (g, x, y, z) => g.translate(x, y, z);

/* ---------- the lotus ----------
   A petal is a cupped, pointed surface: u across, v base → tip, bulging away from the flower's axis (+z).
   It opens by turning on a hinge at its base. */
const width = v => Math.pow(v, .62) * Math.pow(1 - Math.pow(v, 2.7), .85) * 1.22 + .16 * (1 - v);
function petalPoint(P, u, v) {
  const x = u * width(v) * P.w;
  return new Vector3(x, v * P.l * (1 - .05 * u * u), P.l * (.2 * Math.sin(Math.PI * v * .94) + .05 * Math.pow(v, 7)) - P.cup * x * x / P.w);
}
function petalGeometry(P) {
  const U = 16, V = 30, pos = [], uv = [], idx = [];
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const p = petalPoint(P, i / U * 2 - 1, j / V); pos.push(p.x, p.y, p.z); uv.push(i / U, j / V);
    if (i < U && j < V) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function petalGold(P) {      // the rim, a row of gold grains outside it, a stone's collar
  const edge = [], N = 26;
  for (let i = 0; i <= N; i++) edge.push(petalPoint(P, -1, .03 + .97 * i / N));
  for (let i = N - 1; i >= 0; i--) edge.push(petalPoint(P, 1, .03 + .97 * i / N));
  const curve = new CatmullRomCurve3(edge), parts = [new TubeGeometry(curve, 90, .015, 6)];
  for (const q of curve.getSpacedPoints(76).slice(6, 71)) parts.push(at(sphere(.0165, 1), q.x * 1.035, q.y + .008, q.z));
  const clean = parts.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; });
  return mergeGeometries(clean);
}
const VEINS = [-.72, -.48, -.24, 0, .24, .48, .72];
function enamelMaps(tip, mid, base) {
  const veins = (g, w, h, style, lw) => {
    g.strokeStyle = style; g.lineCap = 'round';
    VEINS.forEach(u => { g.lineWidth = lw * (u ? .8 : 1.25); g.beginPath(); g.moveTo(w * (.5 + u * .5), h); g.lineTo(w * (.5 + u * .5), h * (.12 + Math.abs(u) * .32)); g.stroke(); });
  };
  return {
    map: paint(512, 1024, (g, w, h) => {
      const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, tip); l.addColorStop(.3, mid); l.addColorStop(.72, base); l.addColorStop(1, '#FFF3D2');
      g.fillStyle = l; g.fillRect(0, 0, w, h); veins(g, w, h, '#F3BE5C', 6);
    }),
    metalnessMap: paint(256, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); veins(g, w, h, '#fff', 3.4); }, false),
  };
}
function lotus() {
  const root = new Group(), petals = [], gold = goldMat(), pearl = pearlMat();
  const enamel = (t, m, b) => new MeshPhysicalMaterial({ ...enamelMaps(t, m, b), metalness: 1, roughness: .3, clearcoat: 1, clearcoatRoughness: .08, side: DoubleSide, envMapIntensity: .8 });
  const LAYERS = [
    { n: 6, w: .33, l: 1.32, cup: .95, r: .1, shut: -.1, open: .34, late: .3, m: enamel('#F0559F', '#FBA9CC', '#FFE9EE'), gem: '#FFFFFF' },
    { n: 8, w: .40, l: 1.52, cup: .85, r: .14, shut: -.075, open: .78, late: .16, m: enamel('#E8317F', '#F98DBB', '#FFE3EA'), gem: '#0FA06A' },
    { n: 8, w: .42, l: 1.6, cup: .7, r: .18, shut: -.05, open: 1.2, late: 0, m: enamel('#D31470', '#F573AC', '#FFD9E4'), gem: '#FFFFFF' },
  ];
  LAYERS.forEach((L, k) => {
    const face = petalGeometry(L), rim = petalGold(L);
    const v = .5, c = petalPoint(L, 0, v), t = petalPoint(L, 0, v + .02).sub(petalPoint(L, 0, v - .02)).normalize();
    const inward = new Vector3(1, 0, 0).cross(t).normalize().negate();
    const stone = new Mesh(new SphereGeometry(.085, 9, 6).scale(.72, 1.25, .5), gemMat(L.gem));
    const collar = new Mesh(new TorusGeometry(.088, .017, 8, 28).scale(.74, 1.27, 1), gold);
    const seat = new Group(); seat.add(stone, collar); seat.position.copy(c).addScaledVector(inward, .02);
    seat.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), inward);
    const tip = petalPoint(L, 0, 1);
    for (let i = 0; i < L.n; i++) {
      const spin = new Group(), hinge = new Group();
      spin.rotation.y = (i + (k % 2) * .5) / L.n * Math.PI * 2 + (k === 2 ? .2 : 0);
      hinge.position.z = L.r; hinge.add(new Mesh(face, L.m), new Mesh(rim, gold), seat.clone());
      const drop = new Mesh(sphere(.042, 3), pearl); drop.position.copy(tip).add(new Vector3(0, .035, 0)); hinge.add(drop);
      spin.add(hinge); root.add(spin); petals.push({ hinge, L, i });
    }
  });
  // the seed pod, set with pearls, in a ring of gold stamens
  const heart = new Group();
  heart.add(new Mesh(new LatheGeometry([[0, 0], [.08, 0], [.13, .14], [.27, .36], [.285, .4], [.26, .425], [0, .43]].map(a => new Vector2(...a)), 48), goldMat('#FFD27A', .24)));
  const beads = [at(sphere(.045, 2), 0, .44, 0)];
  [[6, .11, .034], [12, .205, .03]].forEach(([n, r, s]) => { for (let i = 0; i < n; i++) beads.push(at(sphere(s, 2), Math.cos(i / n * 6.2832) * r, .44, Math.sin(i / n * 6.2832) * r)); });
  heart.add(new Mesh(mergeGeometries(beads), pearl));
  const wires = [], ends = [];
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2, o = i % 2 ? .44 : .52, y = i % 2 ? .5 : .4, P = (r, h) => new Vector3(Math.cos(a) * r, h, Math.sin(a) * r);
    wires.push(new TubeGeometry(new CatmullRomCurve3([P(.1, .05), P(.3, .2), P(o, y)]), 8, .0065, 5)); const e = P(o, y); ends.push(at(sphere(.02, 1), e.x, e.y, e.z));
  }
  heart.add(new Mesh(mergeGeometries(wires), gold), new Mesh(mergeGeometries(ends), gold)); root.add(heart);
  root.add(new Mesh(new SphereGeometry(.24, 32, 16).scale(1, .62, 1), gold));
  return {
    root,
    open(k, t) {
      petals.forEach(({ hinge, L, i }) => {
        const own = ramp(k, L.late + (i % 3) * .05, .72 + L.late * .9);
        hinge.rotation.x = lerp(L.shut, L.open, own) + Math.sin(t * .9 + i * 1.7 + L.w * 9) * .012 * own;
      });
      const h = lerp(.45, 1, ramp(k, .2, .8)); heart.scale.setScalar(h);
    },
  };
}

/* ---------- the wall of lockers ---------- */
const CW = 1.5, CH = 1, HALF = 1.5;    // one locker; number 132 takes up two by three of them
function plateTexture(nums, cols, rows) {
  return paint(cols * 128, rows * 64, (g, w, h) => {
    g.fillStyle = '#E9C06C'; g.fillRect(0, 0, w, h); g.fillStyle = '#2B0A1B'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 44px "Rozha One", Georgia, serif';
    nums.forEach((n, i) => g.fillText(n, (i % cols + .5) * 128, (Math.floor(i / cols) + .54) * 64));
  });
}
function lockers() {
  const root = new Group(), o = new Object3D();
  const steel = new MeshStandardMaterial({ color: '#4B1431', metalness: .62, roughness: .42, envMapIntensity: .5 });
  const dark = new MeshStandardMaterial({ color: '#16030D', metalness: .3, roughness: .8, envMapIntensity: .2 });
  const brass = goldMat('#E2B45C', .32);
  const cells = [];
  for (let j = 7; j >= -7; j--) for (let i = -9; i < 9; i++) if (!(Math.abs(j) <= 1 && (i === 0 || i === -1))) cells.push([(i + .5) * CW, j * CH]);
  const put = (geo, mat, dx, dy, dz) => {
    const m = new InstancedMesh(geo, mat, cells.length);
    cells.forEach(([x, y], i) => { o.position.set(x + dx, y + dy, dz); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); root.add(m); return m;
  };
  put(new RoundedBoxGeometry(CW - .07, CH - .07, .16, 3, .035), steel, 0, 0, 0);
  const disc = new CylinderGeometry(.075, .085, .05, 28).rotateX(Math.PI / 2);
  put(disc, brass, .4, -.08, .09); put(disc, brass, .4, -.29, .09);
  const slot = new BoxGeometry(.018, .07, .02); put(slot, dark, .4, -.08, .112); put(slot, dark, .4, -.29, .112);
  // number plates: one mesh, one texture
  const cols = 16, rows = Math.ceil(cells.length / cols);
  const plates = cells.map(([x, y], i) => {
    const g = new PlaneGeometry(.4, .2), a = g.attributes.uv, cx = i % cols, cy = rows - 1 - Math.floor(i / cols);
    for (let k = 0; k < 4; k++) a.setXY(k, (cx + a.getX(k)) / cols, (cy + a.getY(k)) / rows);
    return at(g, x - .42, y + .26, .083);
  });
  // 1 … 268 running along the wall, stepping over 132
  root.add(new Mesh(mergeGeometries(plates), new MeshStandardMaterial({ map: plateTexture(cells.map((_, i) => String(i < 131 ? i + 1 : i + 2)), cols, rows), metalness: .55, roughness: .4 })));
  // the wall behind the little doors, and the open locker's own box
  const slab = (w, h, d, x, y, z, m = dark) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); root.add(b); return b; };
  slab(14, 18, .1, -7 - HALF, 0, -.1); slab(14, 18, .1, 7 + HALF, 0, -.1); slab(3, 8, .1, 0, 4 + HALF, -.1); slab(3, 8, .1, 0, -4 - HALF, -.1);
  const glow = new MeshStandardMaterial({ color: '#FF4FA6', emissive: PINK, emissiveIntensity: .55, roughness: .5, metalness: .2 });
  [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(([x, y]) => slab(x ? .05 : 3, y ? .05 : 3, 1.3, x * HALF, y * HALF, -.7, glow));
  [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(([x, y]) => slab(x ? .07 : 3.07, y ? .07 : 3.07, .24, x * HALF, y * HALF, 0, brass));
  // the door of number 132, hung on its right-hand side
  const door = new Group(), leaf = new Group(); door.position.set(HALF - .03, 0, .09); leaf.position.x = -HALF + .03; door.add(leaf); root.add(door);
  const add = (g, m, x, y, z) => { const e = new Mesh(g, m); e.position.set(x, y, z); leaf.add(e); return e; };
  add(new RoundedBoxGeometry(2.9, 2.9, .2, 4, .05), steel, 0, 0, 0);
  add(new RoundedBoxGeometry(2.5, 2.5, .06, 3, .025), new MeshStandardMaterial({ color: '#8E1C58', metalness: .5, roughness: .36 }), 0, 0, -.1);
  add(new PlaneGeometry(.9, .45), new MeshStandardMaterial({ map: plateTexture(['132'], 1, 1), metalness: .55, roughness: .35 }), -.82, .98, .104);
  add(new PlaneGeometry(1.3, .65).rotateY(Math.PI), new MeshStandardMaterial({ map: plateTexture(['132'], 1, 1), metalness: .55, roughness: .35 }), 0, .55, -.134);
  add(new TorusGeometry(.34, .04, 14, 56), brass, 0, 0, .27);
  add(new CylinderGeometry(.1, .13, .22, 32).rotateX(Math.PI / 2), brass, 0, 0, .19);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2, s = add(new CylinderGeometry(.022, .022, .36, 12), brass, Math.cos(a) * .18, Math.sin(a) * .18, .27); s.rotation.z = a - Math.PI / 2; add(sphere(.055, 3), brass, Math.cos(a) * .4, Math.sin(a) * .4, .27); }
  [-.9, 0, .9].forEach(y => { const b = add(new CylinderGeometry(.06, .06, .2, 20), brass, -1.5, y, -.02); b.rotation.z = Math.PI / 2; });
  [-1, 1].forEach(y => { const b = new Mesh(new CylinderGeometry(.065, .065, .5, 20), brass); b.position.set(.03, y, 0); door.add(b); });
  return { root, door };
}

/* ---------- the frame loop both pieces share: runs only on screen, coarser if the device struggles ---------- */
function loop(canvas, st, draw, still) {
  if (still) { st.fit(); draw(0, 0); return { stop() {}, once() { st.fit(); draw(0, 0); } }; }
  let on = false, raf = 0, last = 0, t = 0, seen = 0; const times = [];
  const tick = now => {
    raf = on && !document.hidden ? requestAnimationFrame(tick) : 0;
    const gap = now - last, dt = Math.min(.05, gap / 1000 || .016); last = now; t += dt; st.fit(); draw(dt, t);
    if (++seen > 20 && gap < 500) times.push(gap);
    if (times.length === 50) { const m = times.sort((a, b) => a - b)[25]; times.length = 0; seen = 0; if (m > 24) st.coarser(); }
  };
  const go = () => { if (on && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }, { rootMargin: '15% 0px' }); io.observe(canvas);
  document.addEventListener('visibilitychange', go);
  return { stop() { on = false; io.disconnect(); } };
}

export function locker(canvas, opts = {}) {
  const st = stage(canvas, { fov: 35, dpr: opts.dpr }), { s, cam, r } = st;
  const wall = lockers(), flower = lotus(); s.add(wall.root, flower.root);
  const key = new DirectionalLight('#FFF1DC', 1.7); key.position.set(-4, 6, 8); s.add(key);
  const spill = new PointLight('#FF3D9E', 26, 9, 1.7); spill.position.set(0, 0, 1.1); s.add(spill);
  const fill = new PointLight('#FFE3C4', 9, 7, 1.6); fill.position.set(-.6, 1.2, -1.2); s.add(fill);
  let target = opts.p || 0, p = target, mx = 0, my = 0, tx = 0, ty = 0, intro = opts.intro && target < .02 ? 0 : 1;
  const look = new Vector3();
  const draw = (dt, t) => {
    p += (target - p) * (opts.still ? 1 : 1 - Math.exp(-dt * 9)); mx += (tx - mx) * Math.min(1, dt * 4); my += (ty - my) * Math.min(1, dt * 4);
    if (intro < 1) intro = Math.min(1, intro + dt / 2.1);
    const a = cam.aspect, tall = a < .85, swing = 1 - Math.pow(1 - intro, 3);
    wall.door.rotation.y = lerp(.16, tall ? 1.95 : 1.42, swing) + ramp(p, 0, .3) * (tall ? .1 : .6);      // hung on the right: turning brings its free edge to us
    // camera: in front of the wall with room for the headline, then through the door
    const z0 = tall ? Math.max(9.6, 4.15 / (2 * Math.tan(MathUtils.degToRad(17.5)) * a)) : Math.max(8.4, 13.2 / a), H0 = 2 * z0 * Math.tan(MathUtils.degToRad(17.5));
    const x0 = tall ? 0 : -H0 * a * .235, y0 = tall ? H0 * .2 : 0;
    const go = ramp(p, .04, .5), through = ramp(p, .5, 1), near = tall ? Math.min(5.4, 1.35 / a) : 1.5;
    cam.position.set(lerp(x0, 0, Math.min(1, go * 1.25)) + mx * .16 * (1 - go * .5), lerp(y0, 0, Math.min(1, go * 1.25)) + my * .1, lerp(z0, near, go) );
    look.set(lerp(x0, 0, Math.min(1, go * 1.25)), lerp(y0, 0, Math.min(1, go * 1.25)), -3); cam.lookAt(look);
    wall.root.visible = cam.position.z > -.1 && p < .7; if (tall && p > .46) wall.root.visible = false;
    flower.open(lerp(.47, 1, ramp(p, .2, .9)), t);
    const f = flower.root, big = tall ? .92 : 1.02;
    f.position.set(0, lerp(-1.02, tall ? -1.12 : -1.2, through), lerp(-1.75, -3.1, ramp(p, .1, .6)));
    f.rotation.set(lerp(.16, .6, ramp(p, .3, 1)) + my * .05, t * .12 + p * 2.2 + mx * .15, 0); f.scale.setScalar(lerp(1.12, big, ramp(p, .1, .6)));
    if (opts.bare) { f.position.y = -.5; cam.position.set(0, 0, 3); cam.lookAt(0, 0, -3); }      // the still of the flower alone
    spill.intensity = 26 * (.35 + .65 * swing) * (1 - ramp(p, .4, .6)); key.intensity = lerp(1.1, 2.3, go);
    r.render(s, cam);
  };
  const L = loop(canvas, st, draw, opts.still);
  if (!opts.still) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
  return { set(v) { target = clamp(v, 0, 1); if (opts.still) L.once(); }, stop: L.stop };
}

/* ---------- the jhumka ---------- */
function bell() {
  const gold = goldMat('#FFD48A', .2), deep = goldMat('#F2B550', .3), pearl = pearlMat();
  const top = new Group(), swing = new Group(), drops = [];
  const add = (p, g, m, y = 0, z = 0) => { const e = new Mesh(g, m); e.position.set(0, y, z); p.add(e); return e; };
  const ring = (n, r, s, y, d = 2) => mergeGeometries(Array.from({ length: n }, (_, i) => at(sphere(s, d), Math.cos(i / n * 6.2832) * r, y, Math.sin(i / n * 6.2832) * r)));
  const face = (n, r, s) => mergeGeometries(Array.from({ length: n }, (_, i) => at(sphere(s, 2), Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r, .05)));
  // the stud: a small lotus face with a stone
  add(top, new CylinderGeometry(.36, .36, .07, 48).rotateX(Math.PI / 2), gold);
  for (let i = 0; i < 8; i++) { const e = add(top, new SphereGeometry(.1, 20, 12).scale(.62, 1.15, .4), new MeshPhysicalMaterial({ color: i % 2 ? '#0D9A78' : PINK, roughness: .2, clearcoat: 1 }), 0, .04), a = i / 8 * 6.2832; e.position.x = Math.cos(a) * .22; e.position.y = Math.sin(a) * .22; e.rotation.z = a - Math.PI / 2; }
  add(top, new SphereGeometry(.105, 9, 6).scale(1, 1, .6), gemMat('#FFFFFF'), 0, .06); add(top, new TorusGeometry(.115, .02, 8, 36), gold, 0, .05);
  add(top, face(26, .37, .036), pearl);
  add(top, new TorusGeometry(.07, .018, 10, 30), gold, -.45);
  // the bell hangs from the ring under the stud
  swing.position.y = -.5; top.add(swing);
  add(swing, new TorusGeometry(.07, .018, 10, 30).rotateY(Math.PI / 2), gold, -.06);
  add(swing, new SphereGeometry(.1, 28, 18), deep, -.2); add(swing, ring(14, .11, .024, -.29), gold);
  const prof = []; for (let i = 0; i <= 26; i++) { const k = i / 26, a = k * Math.PI * .5; prof.push(new Vector2(.09 + .69 * Math.pow(Math.sin(a), .85), -.3 - .74 * (1 - Math.cos(a)))); }
  prof.push(new Vector2(.82, -1.07), new Vector2(.8, -1.12), new Vector2(.73, -1.12));
  // chased leaves in enamel run round the dome
  const N = 14, art = (bg, a, b, line) => (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < N; i++) {
      const x = (i + .5) / N * w, s = w / N * .43, leaf = (k, y0, y1) => { g.beginPath(); g.moveTo(x, h * y0); g.bezierCurveTo(x - s * k * 1.3, h * (y0 + .14), x - s * k, h * (y1 - .06), x, h * y1); g.bezierCurveTo(x + s * k, h * (y1 - .06), x + s * k * 1.3, h * (y0 + .14), x, h * y0); };
      g.fillStyle = i % 2 ? a : b; leaf(1, .3, .82); g.fill(); g.strokeStyle = line; g.lineWidth = 5; g.stroke(); g.fillStyle = bg; leaf(.38, .46, .74); g.fill();
    }
  };
  const flip = t => t;
  add(swing, new LatheGeometry(prof.slice().reverse(), 96), new MeshPhysicalMaterial({
    map: flip(paint(2048, 512, art('#FFD48A', PINK, '#0D9A78', '#FFE7B0'))), metalnessMap: paint(2048, 512, art('#fff', '#000', '#000', '#fff'), false),
    metalness: 1, roughness: .24, clearcoat: .6, side: DoubleSide, envMapIntensity: 1.1 }));
  add(swing, ring(46, .8, .03, -1.04), gold); add(swing, ring(40, .83, .043, -1.12), pearl);
  // pearls on wires, each with its own lag
  const bead = mergeGeometries([at(sphere(.062, 3), 0, -.2, 0)]), wire = mergeGeometries([new CylinderGeometry(.007, .007, .16, 6).translate(0, -.08, 0), at(sphere(.026, 2).toNonIndexed(), 0, -.12, 0), at(sphere(.022, 2).toNonIndexed(), 0, -.275, 0)].map(g => { const n = g.index ? g.toNonIndexed() : g; return n; }));
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, d = new Group(); d.position.set(Math.cos(a) * .76, -1.14, Math.sin(a) * .76); d.add(new Mesh(bead, pearl), new Mesh(wire, gold)); swing.add(d); drops.push(d); }
  const tongue = new Group(); tongue.position.y = -.75; swing.add(tongue); drops.push(tongue);
  tongue.add(new Mesh(new CylinderGeometry(.01, .01, .6, 6).translate(0, -.3, 0), gold), new Mesh(at(new SphereGeometry(.12, 28, 20).scale(1, 1.3, 1), 0, -.72, 0), pearl), new Mesh(at(sphere(.045, 3), 0, -.91, 0), gold));
  return { top, swing, drops };
}
export function jhumka(canvas, opts = {}) {
  const st = stage(canvas, { fov: 28, dpr: opts.dpr }), { s, cam, r } = st, b = bell(); s.add(b.top); b.top.position.y = 1.02;
  const key = new DirectionalLight('#FFF3E0', 2.2); key.position.set(-3, 5, 6); s.add(key);
  let a = opts.still ? -.1 : .3, v = 0, lag = 0, lv = 0, spin = .5, sv = 0;
  const draw = (dt, t) => {
    const acc = -16 * Math.sin(a) - .75 * v; v += acc * dt; a += v * dt; if (Math.abs(a) > .85) { a = Math.sign(a) * .85; v *= -.3; }
    lv += (-70 * lag - 5 * lv - acc * 1.1) * dt; lag += lv * dt; sv *= Math.exp(-dt * 1.2); spin += (.16 + sv) * dt;
    b.swing.rotation.set(-.05, 0, a); b.top.rotation.z = a * .12;
    b.swing.children.forEach(c => { if (!b.drops.includes(c)) c.rotation.y = spin; });
    b.drops.forEach((d, i) => { d.rotation.z = clamp(-a * .55 + lag * (.9 + (i % 4) * .08), -.75, .75); d.rotation.x = Math.sin(t * 2 + i) * .02 + .05; });
    const need = Math.max(7.4, 5.2 / cam.aspect); cam.position.set(0, -.25, need); cam.lookAt(0, -.25, 0); r.render(s, cam);
  };
  const L = loop(canvas, st, draw, opts.still);
  return { push(k) { v = clamp(v + k, -5, 5); sv = clamp(sv + k * .5, -4, 4); }, get angle() { return a; }, stop: L.stop };
}
