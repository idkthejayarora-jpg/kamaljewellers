/* ==========================================================================
   The bank has enough jewellery: the homepage's 3D, in three.js.

   Phones get a lighter build of the same pieces (lite: fewer triangles, smaller textures, simpler lacquer),
   and any device that falls behind draws fewer pixels until it keeps up.

   locker(canvas)  A wall of bank lockers. Number 132 (the shop's address) stands open; behind it
                   a lotus in white porcelain, veined and set in gold. set(p, q) runs the film. p 0 → 1: the
                   camera goes through the door, the flower opens, gold leaf drifts out around it. q 0 → 1: the
                   flower flips up to face us and makes room for the next section, which scrolls in over it. The canvas is transparent, so the page's
                   own colour (and its type) is what lies behind the wall. tone(true) turns the wall and the flower brown and gold for wholesale.
   jhumka(canvas)  A bell earring on a real pendulum. push(v) swings it.

   Both are drawings made for the site, not products. Build: film/build.mjs. Stills: film/stills.mjs.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Color, Matrix4, Vector2, Vector3, Quaternion,
  BufferGeometry, Float32BufferAttribute, PlaneGeometry, BoxGeometry, SphereGeometry, IcosahedronGeometry, TorusGeometry,
  CylinderGeometry, LatheGeometry, TubeGeometry, CatmullRomCurve3, CanvasTexture, SRGBColorSpace, NoColorSpace,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial, PMREMGenerator, DirectionalLight, HemisphereLight, PointLight,
  NeutralToneMapping, BackSide, DoubleSide, MathUtils,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const { lerp, clamp, smoothstep } = MathUtils;
const ramp = (p, a, b) => smoothstep(p, a, b);
let lite = false;      // set by the page before anything is built
const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };   // the same flower for everyone

/* ---------- shared: renderer, light, materials ---------- */
function stage(canvas, { fov, dpr }) {
  const r = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!dpr });
  r.toneMapping = NeutralToneMapping; r.outputColorSpace = SRGBColorSpace; r.setClearColor(0, 0);
  const s = new Scene(), cam = new PerspectiveCamera(fov, 1, .05, 60);
  s.environment = new PMREMGenerator(r).fromScene(room(), .03).texture;
  let ratio = dpr || Math.min(devicePixelRatio || 1, lite ? 1.75 : 2), w = 0, h = 0;
  const fit = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H || (W === w && H === h)) return false;
    w = W; h = H; r.setPixelRatio(ratio); r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); return true;
  };
  const coarser = () => { if (dpr || ratio <= .8) return false; ratio = Math.max(.8, ratio * .8); w = 0; return true; };
  return { r, s, cam, fit, coarser, sparkle: () => new PMREMGenerator(r).fromScene(counter(), .004).texture };
}
// what the gold reflects: a white studio with a dark, warm floor, so the metal has something to be bright against
function room() {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(20, 32, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float t=p.y*.5+.5;vec3 c=mix(vec3(.30,.16,.07),vec3(.16,.09,.045),smoothstep(.15,.5,t));c=mix(c,vec3(.82,.74,.68),smoothstep(.52,.95,t));gl_FragColor=vec4(c,1.);}',
  })));
  const box = (w, h, x, y, z, k, hex = '#FFF6E6') => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k), side: DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(10, 5, 2, 4, 14, 1.5); box(9, 2.5, 0, 10, 4, 6); box(1.6, 11, -10, 2, 4, 6); box(1.4, 9, 10, 0, 3, 3.6, '#FFDCA8'); box(6, 3, 0, 4, -11, 2);
  return s;
}
// what the flower's gold reflects: a jeweller's counter, dark at eye level with many small hard lamps, so it
// flashes as it turns. The light is neutral: the gold brings the colour
function counter() {
  const s = new Scene(), rand = rng(8);
  s.add(new Mesh(new SphereGeometry(20, 32, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float t=p.y*.5+.5;vec3 c=mix(vec3(.80,.62,.41),vec3(.10,.06,.022),smoothstep(.08,.44,t));c=mix(c,vec3(.95,.93,.9),smoothstep(.56,.97,t));gl_FragColor=vec4(c,1.);}',
  })));
  const lamp = (w, h, a, e, k, hex) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k), side: DoubleSide })); m.position.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(13); m.lookAt(0, 0, 0); s.add(m); };
  for (let i = 0; i < 9; i++) lamp(.9, 10, i / 9 * 6.2832 + .2, .3 + rand() * .3, 7, i % 3 ? '#FFFFFF' : '#FFF0D2');
  for (let i = 0; i < 26; i++) lamp(1, 1, rand() * 6.2832, rand() * 1.3 - .15, 13, '#FFFFFF');
  lamp(8, 3, 1.4, .8, 9, '#FFFFFF'); lamp(8, 2.4, 3.6, .55, 8, '#FFFFFF'); lamp(8, 2.4, 5.6, .5, 8, '#FFFFFF'); lamp(5, 5, 0, 1.45, 5, '#FFFFFF');
  return s;
}
const goldMat = (hex = '#FFD98F', rough = .2) => new MeshStandardMaterial({ color: hex, metalness: 1, roughness: rough, envMapIntensity: 1.15 });
const pearlMat = () => new MeshPhysicalMaterial({ color: '#FFF6EA', roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .15, sheen: 1, sheenColor: new Color('#F6DCC8'), sheenRoughness: .4 });
const gemMat = hex => new MeshPhysicalMaterial({ color: hex, roughness: .05, metalness: .25, clearcoat: 1, flatShading: true, envMapIntensity: 2 });
function paint(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.anisotropy = 8; return t;
}
const sphere = (r, d = 2) => { const g = new IcosahedronGeometry(r, lite ? Math.max(0, d - 1) : d); if (lite) { const a = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < a.count; i++) n.setXYZ(i, a.getX(i) / r, a.getY(i) / r, a.getZ(i) / r); } return g; };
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
  const U = lite ? 14 : 26, V = lite ? 28 : 48, pos = [], uv = [], idx = [];
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const u = i / U * 2 - 1, v = j / V, p = petalPoint(P, u, v);
    p.z += (.012 * Math.sin(v * 17 + P.w * 40 + u * 2) * u * u + .02 * Math.exp(-u * u * 60) * Math.sin(Math.PI * v)) * P.l;      // a live edge and a soft keel
    pos.push(p.x, p.y, p.z); uv.push(i / U, v);
    if (i < U && j < V) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const bare = g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
function petalGold(P) {      // a drawn wire round the edge and a row of fine granulation outside it
  const edge = [], N = 34, side = (u, v) => { const p = petalPoint(P, u, v); p.z += .012 * Math.sin(v * 17 + P.w * 40 + u * 2) * P.l; return p; };
  for (let i = 0; i <= N; i++) edge.push(side(-1, .03 + .97 * i / N));
  for (let i = N - 1; i >= 0; i--) edge.push(side(1, .03 + .97 * i / N));
  const curve = new CatmullRomCurve3(edge), parts = [new TubeGeometry(curve, lite ? 80 : 130, .0185, lite ? 6 : 10)], n = lite ? 92 : 132;
  curve.getSpacedPoints(n).slice(9, n - 8).forEach((q, i) => parts.push(at(sphere((i % 6 ? .0085 : .0135) * (lite ? 1.15 : 1), 1), q.x * 1.05, q.y + .008, q.z)));
  return mergeGeometries(parts.map(bare));
}
/* The petal's surface, painted once per layer: porcelain, a fan of fine gold veins that fork towards the
   edge, mended cracks, and gilding along the margins and up from the foot. The same strokes drive the metal and the relief. */
function porcelain(seed, tip, mid, base, foot = '#F6DFB4', onlyMap = false) {      // the same seed always draws the same veins, so a second colour fits the first one's relief
  const rand = rng(seed), strokes = [], flakes = [], W = 1024, H = 2048;
  const vein = (x, y, a, len, lw, depth) => {
    const pts = [[x, y]]; let n = Math.round(len / 26);
    for (let i = 0; i < n; i++) { a += (rand() - .5) * .07 + (x - W / 2) / W * .012; x += Math.sin(a) * 26; y -= Math.cos(a) * 26; pts.push([x, y]);
      if (depth && i > 5 && rand() < .09) vein(x, y, a + (rand() < .5 ? -1 : 1) * (.22 + rand() * .2), len * (1 - i / n) * .62, lw * .6, depth - 1); }
    strokes.push([pts, lw]);
  };
  for (let i = 0; i < 11; i++) { const u = (i - 5) / 5; vein(W / 2 + u * W * .4, H, u * .1, H * (.92 - Math.abs(u) * .36), i === 5 ? 9 : 5.4 - Math.abs(u) * 1.6, 1); }
  for (let k = 0; k < 4; k++) {      // cracks, mended in gold
    let x = rand() < .5 ? 0 : W, y = H * (.12 + rand() * .6), a = x ? -1.2 : 1.2; const pts = [[x, y]];
    for (let i = 0; i < 9 + rand() * 9; i++) { a += (rand() - .5) * 1.15; const l = 24 + rand() * 60; x += Math.sin(a) * l; y -= Math.cos(a) * l; pts.push([x, y]); if (rand() < .3) strokes.push([[[x, y], [x + (rand() - .5) * 130, y + (rand() - .5) * 130]], 2.4]); }
    strokes.push([pts, 5 + rand() * 4]);
  }
  for (let i = 0; i < 260; i++) { const d = Math.pow(rand(), 1.6); flakes.push([rand() * W, H * .8 - d * H * .42, (2 + rand() * 11) * (1.15 - d), rand() * 6.3, rand()]); }
  // gilding: a polished band along each margin, and the foot dipped in gold, licking up the veins
  const gilt = g => {
    const w1 = y => W * (.062 + .012 * Math.sin(y * .011 + seed) + .007 * Math.sin(y * .037 + seed * 2));
    [0, 1].forEach(side => { g.beginPath(); g.moveTo(side * W, 0); for (let y = 0; y <= H; y += 32) g.lineTo(side ? W - w1(y + 700) : w1(y), y); g.lineTo(side * W, H); g.closePath(); g.fill(); });
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) { const u = x / W * 2 - 1, q = Math.abs(Math.cos(u * 5.5 * Math.PI * .8)); g.lineTo(x, H * (1 - .17 - (.05 + .17 * Math.pow(q, 5)) * (1.25 - u * u) - .07 * (1 - u * u))); } g.lineTo(W, H); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, H * .05); g.quadraticCurveTo(W * .5, H * .1, W, H * .05); g.lineTo(W, 0); g.closePath(); g.fill();
  };
  const K = lite ? .5 : 1, gold = (g, k, line, leaf) => {
    g.save(); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = line;
    strokes.forEach(([p, lw]) => { g.lineWidth = lw; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); });
    g.fillStyle = leaf; gilt(g); flakes.forEach(([x, y, r, a, q]) => { g.beginPath(); for (let i = 0; i < 5; i++) { const t = a + i * 1.257, m = r * (.5 + ((q * 97 * (i + 1)) % 1) * .8); g.lineTo(x + Math.cos(t) * m, y + Math.sin(t) * m); } g.fill(); });
    g.restore();
  };
  const map = paint(W * K, H * K, (g, w, h) => {
      const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, tip); l.addColorStop(.28, mid); l.addColorStop(.75, base); l.addColorStop(1, foot); g.fillStyle = l; g.fillRect(0, 0, w, h);
      g.lineWidth = 1; for (let i = 0; i < 150; i++) { const x = rand() * w; g.strokeStyle = onlyMap ? (i % 2 ? 'rgba(30,12,2,.16)' : 'rgba(255,196,120,.10)') : i % 2 ? 'rgba(196,150,120,.09)' : 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(w / 2 + (x - w / 2) * .8, h); g.quadraticCurveTo(x, h * .5, w / 2 + (x - w / 2) * 1.02, 0); g.stroke(); }
      gold(g, K, '#DB9C34', '#FAC65A');
    });
  if (onlyMap) return map;
  return {
    map,
    // green is roughness, blue is metal: the leaf is polished, the porcelain stays soft
    orm: paint(512 * K, 1024 * K, (g, w, h) => { g.fillStyle = 'rgb(0,255,0)'; g.fillRect(0, 0, w, h); gold(g, .5 * K, 'rgb(0,110,235)', 'rgb(0,74,255)'); }, false),
    bumpMap: paint(512 * K, 1024 * K, (g, w, h) => { g.fillStyle = '#555'; g.fillRect(0, 0, w, h); gold(g, .5 * K, '#fff', '#ccc'); }, false),
  };
}
function lotus(sparkle) {
  const root = new Group(), petals = [], turn = new Matrix4(), lean = new Matrix4(), pearl = pearlMat(), shiny = [];
  const shine = (m, k) => { m.envMap = sparkle; m.envMapIntensity = k; shiny.push(m); return m; }, gold = shine(goldMat('#FBC95F', .12), 1.35);
  const clay = (seed, t, m, b) => {
    const { map, orm, bumpMap } = porcelain(seed, t, m, b), base = { map, roughnessMap: orm, metalnessMap: orm, bumpMap, metalness: 1, roughness: .42, bumpScale: 1.1, side: DoubleSide, emissive: '#FFF4E8', emissiveMap: map, emissiveIntensity: .24 };
    return shine(lite ? new MeshStandardMaterial(base) : new MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: .05 }), .92);
  };
  const inner = clay(11, '#F6DACF', '#FFF4EC', '#FFFDF8'), outer = clay(29, '#F3D3C8', '#FFF1E9', '#FFFDF9');
  const LAYERS = [
    { n: 5, w: .27, l: 1.12, cup: 1.05, r: .07, shut: -.12, open: .2, late: .34, m: inner },
    { n: 7, w: .33, l: 1.32, cup: .95, r: .1, shut: -.1, open: .46, late: .25, m: inner },
    { n: 8, w: .38, l: 1.48, cup: .85, r: .13, shut: -.08, open: .76, late: .16, m: outer },
    { n: 9, w: .41, l: 1.58, cup: .75, r: .16, shut: -.06, open: 1.05, late: .08, m: outer },
    { n: 10, w: .40, l: 1.62, cup: .62, r: .19, shut: -.045, open: 1.36, late: 0, m: outer },
  ];
  // wholesale: the same petals in chestnut lacquer. Painted the first time they are needed
  let ivory = null, brown = null;
  const dye = shop => {
    if (shop && !brown) { ivory = [inner.map, outer.map]; brown = [porcelain(11, '#6B3B1D', '#4E2811', '#5C3216', '#C98F3C', true), porcelain(29, '#613418', '#44220E', '#532C13', '#C98F3C', true)]; }
    if (!brown) return; [inner, outer].forEach((m, i) => { m.map = m.emissiveMap = (shop ? brown : ivory)[i]; m.emissive.set(shop ? '#FFD9A8' : '#FFF4E8'); m.emissiveIntensity = shop ? .3 : .24; m.envMapIntensity = shop ? .5 : .92; });
  };
  const white = gemMat('#FFFDF6'), honey = gemMat('#F3C98B');
  LAYERS.forEach((L, k) => {
    // everything a petal carries is merged by material and drawn as instances, one per petal
    const metal = [petalGold(L)], stones = [[], []], m4 = new Matrix4();
    [[.5, .062, 0], [.63, .04, 1], [.725, .027, 0]].forEach(([v, size, m]) => {      // three graduated stones down the keel, each in a collar of grains
      const c = petalPoint(L, 0, v), t = petalPoint(L, 0, v + .02).sub(petalPoint(L, 0, v - .02)).normalize(), inward = new Vector3(1, 0, 0).cross(t).normalize().negate(), n = lite ? 14 : 22;
      m4.makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), inward)).setPosition(c.addScaledVector(inward, .004));
      stones[m].push(bare(new SphereGeometry(size, 10, 7).scale(.74, 1.3, .55)).applyMatrix4(m4));
      metal.push(bare(new TorusGeometry(size * 1.06, size * .15, lite ? 5 : 8, lite ? 18 : 30).scale(.76, 1.31, 1)).applyMatrix4(m4));
      for (let i = 0; i < n; i++) metal.push(bare(at(sphere(size * .13, 1), Math.cos(i / n * 6.2832) * size, Math.sin(i / n * 6.2832) * size * 1.62, 0)).applyMatrix4(m4));
    });
    const tip = petalPoint(L, 0, 1); metal.push(bare(at(sphere(.017, 2), tip.x, tip.y + .012, tip.z)));
    const parts = [[petalGeometry(L), L.m], [mergeGeometries(metal), gold], [mergeGeometries(stones[0]), white], [stones[1][0], honey], [at(sphere(.028, 3), tip.x, tip.y + .046, tip.z), pearl]]
      .map(([g, m]) => { const e = new InstancedMesh(g, m, L.n); e.frustumCulled = false; root.add(e); return e; });
    petals.push({ L, k, parts });
  });
  // the seed pod: fluted gold, a pearl in every cell, two tiers of stamens around it
  const heart = new Group(), pod = new LatheGeometry([[0, 0], [.08, 0], [.12, .12], [.2, .26], [.27, .37], [.285, .4], [.27, .425], [.255, .415], [0, .42]].map(a => new Vector2(...a)), lite ? 72 : 96), q = pod.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), y = q.getY(i), f = y < .39 && y > .02 ? 1 + .05 * Math.cos(Math.atan2(z, x) * 24) : 1; q.setX(i, x * f); q.setZ(i, z * f); }
  pod.computeVertexNormals(); heart.add(new Mesh(pod, shine(goldMat('#F8C357', .16), 1.3)));
  const beads = [at(sphere(.034, 2), 0, .435, 0)], cells = [at(new TorusGeometry(.042, .007, 6, 20).rotateX(Math.PI / 2), 0, .424, 0)];
  [[7, .1, .028], [14, .195, .025]].forEach(([n, r, s]) => { for (let i = 0; i < n; i++) { const x = Math.cos(i / n * 6.2832) * r, z = Math.sin(i / n * 6.2832) * r; beads.push(at(sphere(s, 2), x, .435, z)); cells.push(at(new TorusGeometry(s * 1.25, .006, 6, 18).rotateX(Math.PI / 2), x, .424, z)); } });
  heart.add(new Mesh(mergeGeometries(beads), pearl), new Mesh(mergeGeometries(cells), gold));
  const wires = [], ends = [], rand = rng(5);
  const S = lite ? 60 : 96; for (let i = 0; i < S; i++) {
    const a = i / S * Math.PI * 2 + rand() * .05, o = .36 + (i % 3) * .07 + rand() * .03, y = .56 - (i % 3) * .07 + rand() * .05, P = (r, h) => new Vector3(Math.cos(a) * r, h, Math.sin(a) * r);
    wires.push(new TubeGeometry(new CatmullRomCurve3([P(.1, .05), P(.29, .2), P(o, y)]), 9, .0046, lite ? 3 : 5)); const e = P(o, y); ends.push(at(new SphereGeometry(.0125, 8, 8).scale(1, 2.3, 1).rotateZ(-Math.cos(a) * .4).rotateX(Math.sin(a) * .4), e.x, e.y, e.z));
  }
  heart.add(new Mesh(mergeGeometries(wires), gold), new Mesh(mergeGeometries(ends), gold)); root.add(heart);
  const foot = new SphereGeometry(.25, lite ? 54 : 72, lite ? 12 : 24).scale(1, .6, 1), fq = foot.attributes.position;
  for (let i = 0; i < fq.count; i++) { const f = 1 + .035 * Math.cos(Math.atan2(fq.getZ(i), fq.getX(i)) * 18); fq.setX(i, fq.getX(i) * f); fq.setZ(i, fq.getZ(i) * f); } foot.computeVertexNormals();
  root.add(new Mesh(foot, gold));
  // glints: a small star now and then on a petal's tip, always facing us
  const star = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: paint(128, 128, (g, w) => { const c = w / 2, l = g.createRadialGradient(c, c, 0, c, c, c * .5); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.25, 'rgba(255,244,214,.75)'); l.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = l; g.fillRect(0, 0, w, w);
    g.fillStyle = '#FFFDF4'; [0, 1].forEach(q => { g.beginPath(); [[0, -1], [.045, 0], [0, 1], [-.045, 0]].forEach(([x, y]) => g.lineTo(c + (q ? y : x) * c, c + (q ? x : y) * c)); g.fill(); }); }) });
  const G = 13, glint = new InstancedMesh(new PlaneGeometry(1, 1), star, G), face = new Quaternion(), scale = new Vector3(), spot = new Vector3(), tips = LAYERS.map(L => petalPoint(L, 0, 1).add(new Vector3(0, .03, .02))); glint.frustumCulled = false; glint.renderOrder = 5; root.add(glint);
  return {
    root, shiny, glint, dye,
    open(k, t, cam) {
      face.copy(root.quaternion).invert().multiply(cam.quaternion);
      petals.forEach(({ L, k: n, parts }) => {
        for (let i = 0; i < L.n; i++) {
          const own = ramp(k, L.late + (i % 3) * .04, .72 + L.late * .8);
          turn.makeRotationY((i + (n % 2) * .5) / L.n * Math.PI * 2 + n * .13);
          lean.makeRotationX(lerp(L.shut, L.open, own) + Math.sin(t * .9 + i * 1.7 + L.w * 9) * .01 * own).setPosition(0, 0, L.r);
          turn.multiply(lean); parts.forEach(e => e.setMatrixAt(i, turn));
          const g = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4].findIndex((L2, j) => L2 === n && (j * 3 + n) % L.n === i);
          if (g >= 0) glint.setMatrixAt(g, lean.compose(spot.copy(tips[n]).applyMatrix4(turn), face, scale.setScalar(.004 + .34 * Math.pow(Math.max(0, Math.sin(t * (.55 + g * .037) + g * 2.4)), 26))));
        }
        parts.forEach(e => { e.instanceMatrix.needsUpdate = true; });
      });
      glint.instanceMatrix.needsUpdate = true;
      heart.scale.setScalar(lerp(.45, 1, ramp(k, .2, .8)));
    },
  };
}

// gold leaf hanging in the air
function leaf(n) {
  const rand = rng(31), g = new PlaneGeometry(1, 1, 2, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { a.setZ(i, (rand() - .5) * .5); a.setX(i, a.getX(i) * (.6 + rand() * .7)); } g.computeVertexNormals();
  const m = new InstancedMesh(g, new MeshStandardMaterial({ color: '#F4C672', metalness: 1, roughness: .24, side: DoubleSide, envMapIntensity: 1.5 }), n), o = new Object3D(); m.frustumCulled = false;
  const bits = Array.from({ length: n }, () => ({ a: rand() * 6.283, y: rand() * 2 - 1, r: .5 + rand(), s: .008 + Math.pow(rand(), 4) * .05, w: rand() * 6.283, v: .3 + rand() }));
  return { m, move(k, t) { bits.forEach((b, i) => { const r = b.r * lerp(.75, 2.3, k), a2 = b.a + t * .05 * b.v; o.position.set(Math.cos(a2) * r, b.y * lerp(.7, b.y > 0 ? .85 : 1.7, k) + Math.sin(t * .4 * b.v + b.w) * .06, Math.sin(a2) * r); o.rotation.set(b.w + t * b.v * .7, b.w * 2 + t * .5 * b.v, 0); o.scale.setScalar(b.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } };
}

/* ---------- the wall of lockers ---------- */
const CW = 1.5, CH = 1, HALF = 1.5;    // one locker; number 132 takes up two by three of them
function plateTexture(nums, cols, rows) {
  return paint(cols * 128, rows * 64, (g, w, h) => {
    g.fillStyle = '#EFC988'; g.fillRect(0, 0, w, h); g.fillStyle = '#3A200E'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 44px "Rozha One", Georgia, serif';
    nums.forEach((n, i) => g.fillText(n, (i % cols + .5) * 128, (Math.floor(i / cols) + .54) * 64));
  });
}
function lockers() {
  const root = new Group(), o = new Object3D();
  const steel = lite ? new MeshStandardMaterial({ color: '#FFFAF4', metalness: 0, roughness: .3, envMapIntensity: .66 }) : new MeshPhysicalMaterial({ color: '#FFFAF4', metalness: 0, roughness: .36, clearcoat: .8, clearcoatRoughness: .16, envMapIntensity: .62 });
  const dark = new MeshStandardMaterial({ color: '#7A4E22', metalness: .8, roughness: .5, envMapIntensity: .5 });
  const brass = goldMat('#E2B45C', .32);
  const cells = [];
  for (let j = 7; j >= -7; j--) for (let i = -9; i < 9; i++) if (!(Math.abs(j) <= 1 && (i === 0 || i === -1))) cells.push([(i + .5) * CW, j * CH]);
  const put = (geo, mat, dx, dy, dz) => {
    const m = new InstancedMesh(geo, mat, cells.length);
    cells.forEach(([x, y], i) => { o.position.set(x + dx, y + dy, dz); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); root.add(m); return m;
  };
  put(new RoundedBoxGeometry(CW - .07, CH - .07, .16, lite ? 1 : 3, .035), steel, 0, 0, 0);
  // an engraved gold line let into each door
  const inlay = [[CW - .24, .009, 0, CH / 2 - .12], [CW - .24, .009, 0, -CH / 2 + .12], [.009, CH - .24, CW / 2 - .12, 0], [.009, CH - .24, -CW / 2 + .12, 0]].map(([w, h, x, y]) => at(new BoxGeometry(w, h, .006), x, y, 0));
  put(mergeGeometries(inlay), brass, 0, 0, .081);
  const disc = new CylinderGeometry(.075, .085, .05, lite ? 16 : 28).rotateX(Math.PI / 2);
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
  const glow = new MeshStandardMaterial({ color: '#F3C679', emissive: '#C98A34', emissiveIntensity: .5, roughness: .3, metalness: .95 });
  [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(([x, y]) => slab(x ? .05 : 3, y ? .05 : 3, 1.3, x * HALF, y * HALF, -.7, glow));
  [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(([x, y]) => slab(x ? .07 : 3.07, y ? .07 : 3.07, .24, x * HALF, y * HALF, 0, brass));
  // the door of number 132, hung on its right-hand side
  const door = new Group(), leaf = new Group(); door.position.set(HALF - .03, 0, .09); leaf.position.x = -HALF + .03; door.add(leaf); root.add(door);
  const add = (g, m, x, y, z) => { const e = new Mesh(g, m); e.position.set(x, y, z); leaf.add(e); return e; };
  add(new RoundedBoxGeometry(2.9, 2.9, .2, 4, .05), steel, 0, 0, 0);
  add(new RoundedBoxGeometry(2.5, 2.5, .06, 3, .025), new MeshStandardMaterial({ color: '#EFC47C', metalness: .95, roughness: .3 }), 0, 0, -.1);
  add(new PlaneGeometry(.9, .45), new MeshStandardMaterial({ map: plateTexture(['132'], 1, 1), metalness: .55, roughness: .35 }), -.82, .98, .104);
  add(new PlaneGeometry(1.3, .65).rotateY(Math.PI), new MeshStandardMaterial({ map: plateTexture(['132'], 1, 1), metalness: .55, roughness: .35 }), 0, .55, -.134);
  add(new TorusGeometry(.34, .04, 14, 56), brass, 0, 0, .27);
  add(new CylinderGeometry(.1, .13, .22, 32).rotateX(Math.PI / 2), brass, 0, 0, .19);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2, s = add(new CylinderGeometry(.022, .022, .36, 12), brass, Math.cos(a) * .18, Math.sin(a) * .18, .27); s.rotation.z = a - Math.PI / 2; add(sphere(.055, 3), brass, Math.cos(a) * .4, Math.sin(a) * .4, .27); }
  [-.9, 0, .9].forEach(y => { const b = add(new CylinderGeometry(.06, .06, .2, 20), brass, -1.5, y, -.02); b.rotation.z = Math.PI / 2; });
  [-1, 1].forEach(y => { const b = new Mesh(new CylinderGeometry(.065, .065, .5, 20), brass); b.position.set(.03, y, 0); door.add(b); });
  return { root, door, steel, dark, shell: s => { steel.color.set(s ? '#4A2A13' : '#FFFAF4'); dark.color.set(s ? '#1C0E05' : '#7A4E22'); steel.envMapIntensity = s ? 1.05 : .66; } };
}

/* ---------- the frame loop both pieces share ----------
   Runs only on screen. Shaders are compiled before the first frame, so scrolling never waits for them. If
   frames come late the canvas gets coarser. On phones it drops to half rate when nobody is scrolling. */
function loop(canvas, st, draw, still) {
  if (still) { st.fit(); draw(0, 0); return { ready: Promise.resolve(), wake() {}, stop() {}, once() { st.fit(); draw(0, 0); } }; }
  let on = false, raf = 0, last = 0, t = 0, seen = 0, busy = 0, skip = false, live = false; const times = [];
  const tick = now => {
    raf = on && live && !document.hidden ? requestAnimationFrame(tick) : 0;
    const idle = lite && now - busy > 1200; if (idle && (skip = !skip)) return;
    const gap = now - last, dt = Math.min(.05, gap / 1000 || .016); last = now; t += dt; st.fit(); draw(dt, t);
    if (idle) { times.length = 0; return; }
    if (++seen > 6 && gap < 400) times.push(gap);
    if (times.length === 24) { const m = times.sort((a, b) => a - b)[12]; times.length = 0; if (m > 21 && st.coarser()) seen = 0; }
  };
  const go = () => { if (on && live && !raf && !document.hidden) { last = busy = performance.now(); raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }, { rootMargin: '15% 0px' }); io.observe(canvas);
  document.addEventListener('visibilitychange', go);
  st.fit(); draw(0, 0, true);
  const ready = st.r.compileAsync(st.s, st.cam).catch(() => {}).then(() => { draw(0, 0); live = true; go(); });
  return { ready, wake() { busy = performance.now(); }, stop() { on = live = false; io.disconnect(); } };
}

export function locker(canvas, opts = {}) {
  lite = !!opts.lite;
  const st = stage(canvas, { fov: 35, dpr: opts.dpr }), { s, cam, r } = st;
  let shop = !!opts.shop;      // wholesale: the same wall in brown lacquer, under a warmer light
  const wall = lockers(), flower = lotus(st.sparkle()), dust = leaf(opts.still ? 320 : lite ? 110 : 240); s.add(wall.root, flower.root, dust.m);
  const key = new DirectionalLight('#FFFAF2', 1.7); key.position.set(-4, 6, 8); const sky = new HemisphereLight('#FFFFFF', '#FFE9D6', 1.25); s.add(key, sky);
  const tone = v => { shop = v; wall.shell(v); flower.dye(v); sky.intensity = v ? .95 : 1.25; sky.groundColor.set(v ? '#C98F4A' : '#FFE9D6'); key.color.set(v ? '#FFE6BE' : '#FFFAF2'); }; tone(shop);
  const spill = new PointLight('#FFF0DA', 5, 8, 1.7); spill.position.set(0, 0, 1.1); s.add(spill);
  const fill = new PointLight('#FFF0DC', 7, 7, 1.6); fill.position.set(-.6, 1.2, -1.2); s.add(fill);
  let target = opts.p || 0, target2 = opts.q || 0, q = target2, p = target, mx = 0, my = 0, tx = 0, ty = 0, intro = opts.intro && target < .02 ? 0 : 1;
  const look = new Vector3();
  const draw = (dt, t, dry) => {
    const ease = opts.still ? 1 : 1 - Math.exp(-dt * 11); p += (target - p) * ease; q += (target2 - q) * ease; mx += (tx - mx) * Math.min(1, dt * 4); my += (ty - my) * Math.min(1, dt * 4);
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
        const f = flower.root, big = tall ? .92 : 1.02;
    // the flip: the flower turns its face up to us and moves aside for the words, to the right on a wide
    // screen, to the top on a tall one, where it stays on as part of the next section
    const flip = ramp(q, 0, .62), D = near + 3.1, vh = 2 * D * Math.tan(MathUtils.degToRad(17.5)), vw = vh * a, hop = Math.sin(Math.PI * flip) * .22;
    f.position.set(lerp(0, tall ? 0 : vw * .285, flip), lerp(lerp(-.86, tall ? -1.12 : -1.2, through), tall ? vh * .235 : vh * .04, flip) + hop, lerp(-1.75, -3.1, ramp(p, .1, .6)));
    f.rotation.set(lerp(lerp(.16, .6, ramp(p, .3, 1)), 1.42, flip) + my * .05, t * .12 + p * 2.2 + flip * 1.5 + mx * .15, 0);
    f.scale.setScalar(lerp(lerp(.98, big, ramp(p, .1, .6)), tall ? Math.min(vw * .275, vh * .135) : Math.min(vw * .125, vh * .25), flip));
    flower.open(lerp(.42, 1, ramp(p, .2, .92)), t, cam); flower.glint.visible = !opts.still;
    flower.shiny.forEach(m => m.envMapRotation.set(0, t * .1 + p * 2.4 + flip * 2, 0));
    if (opts.bare) { f.position.y = -.5; cam.position.set(0, 0, 3); cam.lookAt(0, 0, -3); }      // the still of the flower alone
    dust.m.position.set(0, f.position.y + .7, f.position.z); dust.m.visible = !opts.bare; dust.move(ramp(p, .34, .9) + flip * .5, t);
    spill.intensity = 5 * (.35 + .65 * swing) * (1 - ramp(p, .4, .6)); key.intensity = lerp(1.35, 1.8, go);
    if (!dry) r.render(s, cam);
  };
  const L = loop(canvas, st, draw, opts.still);
  if (!opts.still) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
  return { ready: L.ready, tone(v) { tone(!!v); L.wake(); if (opts.still) L.once(); }, set(v, v2 = 0) { target = clamp(v, 0, 1); target2 = clamp(v2, 0, 1); L.wake(); if (opts.still) L.once(); }, stop: L.stop };
}

/* ---------- the jhumka ---------- */
function bell(sparkle) {
  const shine = (m, k) => { m.envMap = sparkle; m.envMapIntensity = k; return m; }, gold = shine(goldMat('#FBC95F', .13), 1.3), deep = shine(goldMat('#F3B84C', .2), 1.2), pearl = pearlMat();      // the lotus's gold
  const top = new Group(), swing = new Group(), drops = [];
  const add = (p, g, m, y = 0, z = 0) => { const e = new Mesh(g, m); e.position.set(0, y, z); p.add(e); return e; };
  const ring = (n, r, s, y, d = 2) => mergeGeometries(Array.from({ length: n }, (_, i) => at(sphere(s, d), Math.cos(i / n * 6.2832) * r, y, Math.sin(i / n * 6.2832) * r)));
  const face = (n, r, s) => mergeGeometries(Array.from({ length: n }, (_, i) => at(sphere(s, 2), Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r, .05)));
  // the stud: a small lotus face with a stone
  add(top, new CylinderGeometry(.36, .36, .07, 48).rotateX(Math.PI / 2), gold);
  for (let i = 0; i < 8; i++) { const e = add(top, new SphereGeometry(.1, 20, 12).scale(.62, 1.15, .4), new MeshPhysicalMaterial({ color: i % 2 ? '#E9BBAA' : '#FFF6EA', roughness: .2, clearcoat: 1 }), 0, .04), a = i / 8 * 6.2832; e.position.x = Math.cos(a) * .22; e.position.y = Math.sin(a) * .22; e.rotation.z = a - Math.PI / 2; }
  add(top, new SphereGeometry(.105, 9, 6).scale(1, 1, .6), gemMat('#FFFFFF'), 0, .06); add(top, new TorusGeometry(.115, .02, 8, 36), gold, 0, .05);
  add(top, face(26, .37, .036), pearl);
  add(top, new TorusGeometry(.07, .018, 10, 30), gold, -.45);
  // the bell hangs from the ring under the stud
  swing.position.y = -.5; top.add(swing);
  add(swing, new TorusGeometry(.07, .018, 10, 30).rotateY(Math.PI / 2), gold, -.06);
  add(swing, new SphereGeometry(.1, 28, 18), deep, -.2); add(swing, ring(14, .11, .024, -.29), gold);
  const prof = []; for (let i = 0; i <= 26; i++) { const k = i / 26, a = k * Math.PI * .5; prof.push(new Vector2(.09 + .69 * Math.pow(Math.sin(a), .85), -.3 - .74 * (1 - Math.cos(a)))); }
  prof.push(new Vector2(.82, -1.07), new Vector2(.8, -1.12), new Vector2(.73, -1.12));
  // the dome, drawn once for colour, metal and relief: lotus panels, scrolls, bands of beading
  const N = 16, art = (metal, clay, blush, line) => (g, w, h) => {
    g.fillStyle = metal; g.fillRect(0, 0, w, h); g.lineCap = 'round'; const s = w / N;
    const leaf = (x, k, y0, y1) => { g.beginPath(); g.moveTo(x, h * y0); g.bezierCurveTo(x - s * k * .62, h * (y0 + .13), x - s * k * .44, h * (y1 - .06), x, h * y1); g.bezierCurveTo(x + s * k * .44, h * (y1 - .06), x + s * k * .62, h * (y0 + .13), x, h * y0); };
    const dots = (y, n, r, f) => { g.fillStyle = f; for (let i = 0; i < n; i++) { g.beginPath(); g.arc((i + .5) / n * w, h * y, r, 0, 7); g.fill(); } };
    for (let i = 0; i < N; i++) {
      const x = (i + .5) * s; g.strokeStyle = line; g.fillStyle = clay; leaf(x, 1, .3, .8); g.fill(); g.lineWidth = 6; g.stroke();
      g.fillStyle = blush; leaf(x, .52, .42, .74); g.fill(); g.lineWidth = 4; g.stroke(); g.lineWidth = 2.5; [-.16, 0, .16].forEach(k => { g.beginPath(); g.moveTo(x + k * s * .3, h * .72); g.lineTo(x + k * s, h * .5); g.stroke(); });
      const y = i * s; g.lineWidth = 4; [1, -1].forEach(m => { g.beginPath(); g.arc(y + m * s * .11, h * .72, s * .1, 0, 5); g.stroke(); g.beginPath(); g.arc(y + m * s * .08, h * .6, s * .06, 0, 5); g.stroke(); });
      g.fillStyle = clay; g.beginPath(); g.arc(y, h * .82, s * .3, Math.PI, 0); g.fill(); g.stroke();
    }
    g.fillStyle = line; [.835, .885, .25, .2].forEach(y => g.fillRect(0, h * y, w, 5)); dots(.86, 96, 7, line); dots(.225, 64, 6, line); dots(.14, 48, 6, line);
  };
  add(swing, new LatheGeometry(prof.slice().reverse(), lite ? 80 : 128), shine(new MeshPhysicalMaterial({
    map: paint(lite ? 2048 : 4096, lite ? 512 : 1024, art('#F4C878', '#FFF6EC', '#EDC3B3', '#FFDFA0')), metalnessMap: paint(lite ? 1024 : 2048, lite ? 256 : 512, art('#fff', '#000', '#000', '#fff'), false), bumpMap: paint(lite ? 1024 : 2048, lite ? 256 : 512, art('#555', '#777', '#999', '#fff'), false), bumpScale: 2.5,
    metalness: 1, roughness: .25, clearcoat: .7, side: DoubleSide }), 1.05));
  add(swing, ring(46, .8, .03, -1.04), gold); add(swing, ring(40, .83, .043, -1.12), pearl);
  // pearls on wires, each with its own lag
  const bead = at(sphere(.062, 3), 0, -.2, 0), wire = mergeGeometries([new CylinderGeometry(.007, .007, .16, 6).translate(0, -.08, 0), at(sphere(.026, 2), 0, -.12, 0), at(sphere(.022, 2), 0, -.275, 0)].map(g => { const n = g.index ? g.toNonIndexed() : g; return n; }));
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, d = new Group(); d.position.set(Math.cos(a) * .76, -1.14, Math.sin(a) * .76); d.add(new Mesh(bead, pearl), new Mesh(wire, gold)); swing.add(d); drops.push(d); }
  const tongue = new Group(); tongue.position.y = -.75; swing.add(tongue); drops.push(tongue);
  tongue.add(new Mesh(new CylinderGeometry(.01, .01, .6, 6).translate(0, -.3, 0), gold), new Mesh(at(new SphereGeometry(.12, 28, 20).scale(1, 1.3, 1), 0, -.72, 0), pearl), new Mesh(at(sphere(.045, 3), 0, -.91, 0), gold));
  return { top, swing, drops };
}
export function jhumka(canvas, opts = {}) {
  lite = !!opts.lite;
  const st = stage(canvas, { fov: 28, dpr: opts.dpr }), { s, cam, r } = st, b = bell(st.sparkle()); s.add(b.top); b.top.position.y = 1.02;
  const key = new DirectionalLight('#FFF3E0', 2.2); key.position.set(-3, 5, 6); s.add(key);
  let a = opts.still ? -.1 : .3, v = 0, lag = 0, lv = 0, spin = .5, sv = 0;
  const draw = (dt, t, dry) => {
    const acc = -16 * Math.sin(a) - .75 * v; v += acc * dt; a += v * dt; if (Math.abs(a) > .85) { a = Math.sign(a) * .85; v *= -.3; }
    lv += (-70 * lag - 5 * lv - acc * 1.1) * dt; lag += lv * dt; sv *= Math.exp(-dt * 1.2); spin += (.16 + sv) * dt;
    b.swing.rotation.set(-.05, 0, a); b.top.rotation.z = a * .12;
    b.swing.children.forEach(c => { if (!b.drops.includes(c)) c.rotation.y = spin; });
    b.drops.forEach((d, i) => { d.rotation.z = clamp(-a * .55 + lag * (.9 + (i % 4) * .08), -.75, .75); d.rotation.x = Math.sin(t * 2 + i) * .02 + .05; });
    const need = Math.max(7.4, 5.2 / cam.aspect); cam.position.set(0, -.25, need); cam.lookAt(0, -.25, 0); if (!dry) r.render(s, cam);
  };
  const L = loop(canvas, st, draw, opts.still);
  return { ready: L.ready, push(k) { L.wake(); v = clamp(v + k, -5, 5); sv = clamp(sv + k * .5, -4, 4); }, get angle() { return a; }, stop: L.stop };
}
