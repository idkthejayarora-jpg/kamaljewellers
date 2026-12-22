/* ==========================================================================
   The Kamal Jewellers emblem in three.js: the lotus and KJ of the logo, struck as a gold medallion.

   Front  the lotus in raised, polished gold (each piece traced from logo.png, domed and layered so
          the light runs across them), the logo's own KJ, its
          ring of gold dust as flecks set into black enamel, a milgrain edge, a rounded gold bezel.
   Back   a small lotus over KAMAL JEWELLERS and SADAR BAZAR · DELHI.

   It answers to:
     · the page's light (KJFX.lightAt): the key light and the studio reflections follow the pointer
       or finger, so the gold flares where you point; the festival theme tints that light
     · a drag or swipe: it spins with your hand and coasts to a stop; a tap flicks it round
     · idle, it turns by itself, slowing as it faces you

   Build: see build.mjs (bundled with three.js into /logo3d.js). Poster stills: poster.mjs.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, ExtrudeGeometry, LatheGeometry, CylinderGeometry,
  TorusGeometry, SphereGeometry, IcosahedronGeometry, PlaneGeometry, Vector2, Color, Object3D, CanvasTexture,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial, InstancedMesh, PMREMGenerator,
  DirectionalLight, NeutralToneMapping, SRGBColorSpace, NoColorSpace, BackSide, DoubleSide, MathUtils,
  BufferGeometry, Float32BufferAttribute, Points, AdditiveBlending, RepeatWrapping, ShapeUtils,
} from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { toCreasedNormals, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import GLYPHS from './bodoni-glyphs.json';

const PX = 0.00414;               // one pixel of logo.png (500 × 500), in scene units: the dust ring's edge (215 px) at r .89
const FACE = 0.05;                // the enamel faces sit at z = ±FACE
const RIM = 1.0;                  // bezel centre radius

// a small seeded random, so every visitor (and the poster) gets the same dust
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

/* ---------- materials ---------- */
function golds() {
  const g = (hex, rough, extra = {}) => new MeshStandardMaterial({ color: new Color(hex), metalness: 1, roughness: rough, ...extra });
  return {
    // a pale, bright gold (closer to 22 ct than to brass): yellow in the body, near-white where it catches the light
    bright: g('#FFEDC6', .12),            // the crown petal, bulb, KJ
    gold: g('#FFE4AC', .16),
    deep: g('#FBDA9C', .22),              // outer petals and wings: a touch warmer, a touch softer
    dust: g('#FFF0CC', .15),
    bezel: g('#FFE8B8', .1),
  };
}

// fine sunburst lines, as on a watch dial: the black catches the light in rays
function sunburst() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), img = g.createImageData(n, n), r = rng(7);
  const jitter = new Float32Array(2048); for (let i = 0; i < 2048; i++) jitter[i] = r();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - n / 2, dy = y - n / 2, a = Math.atan2(dy, dx);
    const k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 2048) % 2048;
    const v = (jitter[k] - .5) * .55;                       // tilt each ray a little across its width
    const tx = -Math.sin(a), ty = Math.cos(a);
    const i = (y * n + x) * 4;
    img.data[i] = (tx * v * .5 + .5) * 255; img.data[i + 1] = (ty * v * .5 + .5) * 255; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; return t;
}

/* ---------- the studio the gold reflects: a dark warm room with softboxes ---------- */
function studio() {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(20, 32, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float t=p.y*.5+.5;gl_FragColor=vec4(mix(vec3(.012,.009,.005),vec3(.17,.135,.085),smoothstep(.3,1.,t)),1.);}',
  })));
  const box = (w, h, x, y, z, k, hex = '#FFF4E0') => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k), side: DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(14, 9, 0, 1.5, 14, 1.45, '#FFF3E0');      // a broad, soft panel behind the camera: what flat gold faces see
  box(9, 2.2, 0, 9, 5, 7);                    // overhead strip, a little in front
  box(1.8, 11, -9, 1.5, 4, 5.5);              // tall softbox, left
  box(1.5, 9, 9.5, -.5, 3, 3.4, '#FFE2B0');     // warm strip, right
  box(6, 1.2, 0, -8, 6, 1.7, '#FFDCA4');      // low bounce card
  box(5, 5, 1, 3, -10, 2.2);                  // behind: lights the bezel's far edge
  return s;
}

/* ---------- the lotus, traced from logo.png ----------
   Each piece is an outline in logo.png's own pixels (500 × 500, y down): x, y, x, y … round the edge,
   within .15 px of the original. The side pieces are drawn once and mirrored. ax is the piece's spine (base → tip), along
   which it arches a little; z lifts it clear of the piece beneath; h is how high its dome rises. */
const AXIS = 248.8;
const PIECES = [
  // outer petals: flared tips, curving in to the base
  { d: [216.9,250.6,206.1,248.6,197.9,246.5,190.1,243.7,184.1,241,177.7,237,171.9,232.1,167.5,227.3,165,223.7,163.4,220.9,160.5,214,159.1,209.6,158,203.6,157.4,196.3,157.3,189,157.5,181.5,158.1,172.5,160,151.6,160.1,146,159.8,141.1,159.1,136.8,158,133.1,156.2,129.9,153.2,126.4,153.1,126,153.4,125.6,156.8,125.2,161.6,125.2,166.7,125.7,171.2,126.6,175,127.8,181.4,130.6,185.1,132.5,186.7,134,186.8,135.4,186.7,138.1,185.6,147.1,181.2,171.5,179.4,183.1,178.9,188.1,178.6,196.2,178.8,203.5,179.2,207.6,180.7,214.2,182.4,219.6,185,225.1,188.2,230,192.2,234.6,194.9,237,197.9,239.4,201.1,241.6,204.5,243.6,211.4,246.8,221.5,250.3,221.7,250.7,220.8,251],
    ax: [[219, 250], [165, 125]], m: 'deep', z: 0, h: 5, arch: 2.5, mirror: true },
  // the wings under the cup
  { d: [176.5,299.7,171,298.2,168.3,297,165.8,295.6,161.1,292.1,156.3,287.3,151.3,280.8,147.1,273.8,144.4,268.2,141.3,260.7,141,259.4,141.1,258.8,141.6,258.8,142.5,259.3,147.1,263.3,151.1,266.3,154.4,268.4,157.6,270,161,271.4,164.6,272.4,168.1,273,171.6,273,174.7,272.8,177.7,272.3,180.8,271.4,184.1,270.2,189.8,267.6,198.2,262.9,203.3,260.3,209.1,257.9,214.5,256.1,219.3,255,223.8,254.7,232.6,254.8,234.1,255,235,255.5,235,255.8,234.7,255.9,228.4,257.2,223.1,259.1,218.9,261.5,214.9,264.7,212.1,267.8,209.6,271,202,284.2,199.3,288.2,196.3,291.9,193.1,294.7,189.3,297.1,184.7,298.9,181.1,299.6],
    ax: [[232, 259], [141, 256]], m: 'deep', z: 0, h: 4.5, arch: 1.5, mirror: true },
  // inner petals
  { d: [234.2,251.1,223.7,248.4,218.2,246.5,209.7,242.8,206.4,240.9,203.4,239,198.2,234.6,195.7,232,193.7,229.5,191.8,226.8,190.1,224,188.7,221,187.6,218,186.2,212.8,185.3,206.1,185,198.8,185.2,192.2,186.2,184.4,187.8,174.7,194.6,144.7,195.7,137,196.1,130.9,195.6,125.1,195,122.7,194.3,120.6,193.3,118.8,192.2,117.4,190.6,115.8,187.9,113.9,187.8,113.5,188,113.3,192.6,113.1,198.1,113.5,203.1,114.3,207.9,115.7,213.1,117.8,218.5,120.5,225.3,124.9,226.4,125.8,227,126.7,227.1,127.6,226.8,128.9,221.9,140.2,218.1,150.4,214.2,162.9,212.4,170.2,209.9,182.6,209,189.6,208.5,198.4,208.7,207.8,209.5,215.3,210.7,221,213.3,228.4,216.4,234.7,218.1,237.5,220.1,240.1,222.2,242.3,224.5,244.3,226.7,245.9,229.3,247.5,232,248.8,235.3,250.1,236.6,250.9,236.7,251.3,236.5,251.3],
    ax: [[236, 250], [197, 113]], m: 'gold', z: 4.5, h: 5.5, arch: 2.5, mirror: true },
  // the centre petal: pointed crown, round foot
  { d: [242.3,250.1,239,249.6,235.5,248.5,232.2,247,229,244.9,226,242.4,223.4,239.6,221.1,236.5,219.1,232.9,217.7,229.8,216.5,226.4,215.6,222.9,215,219.3,214.7,209.9,215,195.9,215.4,191.1,218.8,174,222.6,161.1,226.9,149,232.8,135.5,238.4,124.8,242.1,118.6,245.5,113.3,247.9,110.2,248.7,109.4,249.2,109.3,250.1,110.1,251.5,111.8,255.5,117.5,259.1,123.5,263.3,131.2,267.5,140.1,270.9,148.1,273.6,155.1,276.6,164,280.1,176.6,282.7,191.3,283.6,199.5,283.7,215.2,282.9,220.7,282,224.7,280.9,228.6,279.5,232.2,277.9,235.5,276,238.5,273.8,241.2,271.4,243.5,268.9,245.4,266,247.1,262.9,248.4,259.4,249.5,252,250.1],
    ax: [[249, 250], [249, 109]], m: 'bright', z: 9, h: 7, arch: 3 },
  // the bulb
  { d: [246.4,319.8,241.7,316.3,230.2,309,225.3,305.6,220.2,301.3,216.1,297.1,214.3,294.6,212.7,292.2,211.4,289.7,210.5,287,210,284.5,209.8,282,209.9,279.5,210.4,276.9,211.4,274,212.8,271.1,214.6,268.3,216.6,266.1,219.1,263.9,222.1,261.9,225.2,260.2,228.9,258.6,236,256.3,243.8,255.5,248.9,255.4,254,255.6,258.8,256.2,262.6,257,268.5,259,273.8,261.7,278.2,264.9,281.8,268.6,283.3,270.6,284.4,272.6,285.3,274.7,285.9,276.8,286.2,279.1,286.3,281.4,286.1,283.8,285.7,286,284.1,290.4,281.6,294.7,278.3,298.8,274,302.9,268.3,307.3,253.8,316.6,248.6,320.5,247.6,320.8],
    ax: [[249, 320], [249, 251]], m: 'bright', z: 4.5, h: 7.5, arch: 1 },
];
// the logo's own K and J
const KJ = [[228.3,403.9,225.2,402.6,223.3,401.1,221.1,398.6,219.1,395.5,217.5,392.5,215.7,387.4,214.2,381.5,213.7,376.5,213.4,375.5,212.9,375.1,212.3,375.3,211.5,376.4,202.5,391.1,196.5,400.5,195.2,402.1,194.3,402.6,193.4,402.8,192,402.7,190.7,402.3,188.2,400.5,187.1,398.5,187.1,397.5,188.3,395.5,201.6,375.5,201.8,374.5,201.3,372.9,201.3,371.5,202,369.3,203.6,367.6,204.8,367,206.2,366.8,207.6,365.4,209.6,362.6,212.6,356.6,215.5,350.1,217.8,343.1,218.1,340.7,218.1,338,217.9,336.7,217.3,335.9,215.6,334.8,213.6,334.4,212,334.6,208.1,335.9,205.2,337.6,201.9,340,198.4,343.1,195.3,346.3,191.5,351.4,190.1,354.1,189.4,356.4,189.2,358.4,189.6,360.4,190.6,361.8,192.7,363.4,192.4,364.4,191.1,365.3,188.4,365.9,185.4,365.6,183,364.4,181.3,362.8,180.1,360.7,179.5,358.1,179.6,355.1,180.3,351.8,182.8,346.6,186,342.3,191.1,337.3,196.3,333.5,202.6,330.3,208.1,328.6,211.1,328.2,214.1,328.2,216.8,328.5,219.1,329.1,222,330.7,224.2,333.3,225.4,336.4,225.8,340.8,225.5,343.9,224.8,347.8,222.1,355.9,218.1,364.8,218.1,365.7,218.7,365.7,222.8,363.3,227.8,359.8,232.3,356.2,236.7,352,241.9,346.2,246.5,339.6,249.3,334.1,251.3,328.8,252.1,328.2,253.1,328,255.7,328.4,257.5,329.3,258.8,330.9,259,332.5,258.8,334.9,257.8,338.1,256,342.1,252.2,348.1,246.9,354.3,240.4,360.2,236.7,363.1,232.7,365.7,224.2,370.5,223.4,371.6,224,378.3,225.1,383.2,226.4,387.4,228.1,391.4,230.4,394.8,232.5,397,234.2,398,237.3,398.2,238,398.8,237.9,399.4,237.2,400.6,234.5,402.6,231.3,403.8,229.6,404],
  [277.9,402.3,275.6,401.5,273.4,400.4,271.1,398.7,268.7,396.5,257.3,383.4,255.6,381,255.2,379.4,255.4,377.8,256.1,376.1,257.4,374.3,259,372.4,260.8,370.8,262.6,369.7,264.1,369.2,265.3,369.2,267.4,371.1,277.4,382.7,281.2,386.4,283.4,388,285.1,388.7,285.8,388.5,286.6,387,288.3,382.4,289.7,377.5,291,370.9,291.4,366.4,291.5,360.5,291.1,354.4,290.3,349.5,288.9,344,288.4,343.1,287.4,343,275.6,344.4,273.2,344.3,272.3,343.7,272,342.5,272.2,340.7,272.9,338.8,274.1,336.9,276,335.3,278.1,334.1,280.4,333.3,293.9,331,315.5,329.1,316.8,330.7,316.6,332.9,315.4,336.4,313.4,339.2,311.5,340.7,309.3,341.9,302.6,342.2,301.6,342.5,301.1,343.1,302,348.2,302.4,353.5,302.4,360.2,302.1,365.9,300.9,373,299,380.5,297.5,385,295.7,389.1,291,396.3,289.4,398.1,287.3,399.9,284.6,401.7,282.6,402.6,280.5,402.7]];
// logo.png pixels → the emblem's own units (pixels, centred, y up)
const px = (x, y, flip) => new Vector2((flip ? 2 * AXIS - x : x) - 250, 250 - y);

/* A piece in relief: its outline triangulated, the triangles split until no edge is longer than ~5 px,
   then every point raised by its distance from the edge (a quarter-round profile), so each piece is
   domed like pressed metal, with a soft ridge down its middle. A short wall runs down from the edge
   to the enamel, so nothing floats when the medallion turns. */
function relief(outline, { h, wall, ax, arch = 0, maxEdge = 5 }) {
  if (ShapeUtils.isClockWise(outline)) outline = outline.slice().reverse();
  const P = outline.map(v => [v.x, v.y]), nB = P.length;
  const area = t => (P[t[1]][0] - P[t[0]][0]) * (P[t[2]][1] - P[t[0]][1]) - (P[t[2]][0] - P[t[0]][0]) * (P[t[1]][1] - P[t[0]][1]);
  let T = ShapeUtils.triangulateShape(outline, []).map(t => (area(t) < 0 ? [t[0], t[2], t[1]] : t.slice()));
  // split the longest edge of every long triangle; a neighbour shares the same midpoint, so no cracks
  const key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), mids = new Map();
  const len2 = (a, b) => (P[a][0] - P[b][0]) ** 2 + (P[a][1] - P[b][1]) ** 2;
  const mid = (a, b) => {
    const k = key(a, b); let i = mids.get(k);
    if (i === undefined) { i = P.length; P.push([(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]); mids.set(k, i); }
    return i;
  };
  for (let pass = 0; pass < 14; pass++) {
    const marked = new Set();
    for (const t of T) {
      let best = -1, bl = maxEdge * maxEdge;
      for (let k = 0; k < 3; k++) { const l = len2(t[k], t[(k + 1) % 3]); if (l > bl) { bl = l; best = k; } }
      if (best >= 0) marked.add(key(t[best], t[(best + 1) % 3]));
    }
    if (!marked.size) break;
    const out = [];
    for (const t of T) {
      const s = [0, 1, 2].map(k => marked.has(key(t[k], t[(k + 1) % 3]))), n = s[0] + s[1] + s[2];
      if (!n) { out.push(t); continue; }
      if (n === 3) { const [a, b, c] = t, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); continue; }
      if (n === 1) { const k = s.indexOf(true), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], ab = mid(a, b); out.push([a, ab, c], [ab, b, c]); continue; }
      const k = s.indexOf(false), a = t[(k + 1) % 3], b = t[(k + 2) % 3], c = t[k], ab = mid(a, b), bc = mid(b, c);
      out.push([ab, b, bc], [a, ab, bc], [a, bc, c]);
    }
    T = out;
  }
  // the height comes from a smooth field on a pixel grid, not from the mesh: the signed distance to
  // the outline, softened with a blur, then shaped to a quarter-round at the edge. Sampled at every
  // point, with normals from the field's own slope, the gold swells evenly however the triangles fall.
  const nV = P.length;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < nB; i++) { x0 = Math.min(x0, P[i][0]); x1 = Math.max(x1, P[i][0]); y0 = Math.min(y0, P[i][1]); y1 = Math.max(y1, P[i][1]); }
  const C = 2, pad = 6, gx = x0 - pad, gy = y0 - pad, W = Math.ceil((x1 - x0 + pad * 2) / C) + 1, Hh = Math.ceil((y1 - y0 + pad * 2) / C) + 1;
  let F = new Float32Array(W * Hh);
  for (let cy = 0; cy < Hh; cy++) for (let cx = 0; cx < W; cx++) {
    const x = gx + cx * C, y = gy + cy * C;
    let d = Infinity, inside = false;
    for (let j = 0, k = nB - 1; j < nB; k = j++) {
      const [ax0, ay0] = P[k], [bx, by] = P[j], ex = bx - ax0, ey = by - ay0;
      if ((ay0 > y) !== (by > y) && x < ax0 + ((y - ay0) * ex) / ey) inside = !inside;
      const u = Math.max(0, Math.min(1, ((x - ax0) * ex + (y - ay0) * ey) / (ex * ex + ey * ey || 1)));
      d = Math.min(d, Math.hypot(x - ax0 - u * ex, y - ay0 - u * ey));
    }
    F[cy * W + cx] = inside ? d : -d;
  }
  // two passes of a 5-cell box blur each way ≈ a soft gaussian; a linear ramp (the edge) survives it unmoved
  const blur = () => {
    const o = new Float32Array(F.length);
    for (let cy = 0; cy < Hh; cy++) for (let cx = 0; cx < W; cx++) { let sum = 0; for (let k = -2; k <= 2; k++) sum += F[cy * W + Math.max(0, Math.min(W - 1, cx + k))]; o[cy * W + cx] = sum / 5; }
    F = new Float32Array(F.length);
    for (let cy = 0; cy < Hh; cy++) for (let cx = 0; cx < W; cx++) { let sum = 0; for (let k = -2; k <= 2; k++) sum += o[Math.max(0, Math.min(Hh - 1, cy + k)) * W + cx]; F[cy * W + cx] = sum / 5; }
  };
  blur(); blur();
  let fMax = 0; for (const v of F) fMax = Math.max(fMax, v);
  const field = (x, y) => {
    const fx = Math.max(0, Math.min(W - 1.001, (x - gx) / C)), fy = Math.max(0, Math.min(Hh - 1.001, (y - gy) / C));
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, i = iy * W + ix;
    return (F[i] * (1 - tx) + F[i + 1] * tx) * (1 - ty) + (F[i + W] * (1 - tx) + F[i + W + 1] * tx) * ty;
  };
  const b0 = ax[0], tip = ax[1], ux = tip.x - b0.x, uy = tip.y - b0.y, al = Math.hypot(ux, uy) || 1;
  const lift = (x, y) => { const t = Math.max(0, Math.min(1, ((x - b0.x) * ux + (y - b0.y) * uy) / (al * al))); return arch * Math.sin(Math.PI * t) * (1 - .3 * t); };
  const height = (x, y) => { const t = Math.max(.012, Math.min(1, field(x, y) / fMax)); return h * Math.sqrt(1 - (1 - t) * (1 - t)) + lift(x, y); };
  const top = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), e = .5;
  for (let i = 0; i < nV; i++) {
    const [x, y] = P[i];
    top[i * 3] = x; top[i * 3 + 1] = y; top[i * 3 + 2] = height(x, y);
    const sx = (height(x + e, y) - height(x - e, y)) / (2 * e), sy = (height(x, y + e) - height(x, y - e)) / (2 * e), l = Math.hypot(sx, sy, 1);
    nrm[i * 3] = -sx / l; nrm[i * 3 + 1] = -sy / l; nrm[i * 3 + 2] = 1 / l;
  }
  const g1 = new BufferGeometry(); g1.setAttribute('position', new Float32BufferAttribute(top, 3)); g1.setAttribute('normal', new Float32BufferAttribute(nrm, 3)); g1.setIndex(T.flat());
  // the wall: the outline at its own height, down to below the enamel
  const wp = new Float32Array(nB * 6), wi = [];
  for (let i = 0; i < nB; i++) {
    const [x, y] = P[i], z = top[i * 3 + 2];
    wp.set([x, y, z, x, y, z - wall], i * 6);
    const j = (i + 1) % nB;
    wi.push(i * 2 + 1, j * 2 + 1, j * 2, i * 2 + 1, j * 2, i * 2);
  }
  const g2 = new BufferGeometry(); g2.setAttribute('position', new Float32BufferAttribute(wp, 3)); g2.setIndex(wi); g2.computeVertexNormals();
  return mergeGeometries([g1, g2]);
}
// the right-hand pieces are the left ones reflected across the lotus's axis
function mirror(src) {
  const g = src.clone(), p = g.attributes.position, n = g.attributes.normal, ix = g.index.array, X = 2 * (AXIS - 250);
  for (let i = 0; i < p.count; i++) { p.setX(i, X - p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  return g;
}
const outline = (d, flip) => Array.from({ length: d.length / 2 }, (_, i) => px(d[i * 2], d[i * 2 + 1], flip));
function monogram() {
  const geo = new ExtrudeGeometry(KJ.map(d => new Shape(outline(d))), { depth: 3, bevelEnabled: true, bevelThickness: 2, bevelSize: 1, bevelOffset: -1, bevelSegments: 3 });
  geo.deleteAttribute('uv');
  return toCreasedNormals(geo, .5);
}
function pieceGeo({ d, ax, h, z, arch }, flip = false) {
  const pts = outline(d, flip);
  return relief(pts, { h, wall: z + 3, arch, ax: [px(ax[0][0], ax[0][1], flip), px(ax[1][0], ax[1][1], flip)] });
}
function lotus(M, geos) {
  const g = new Group();
  PIECES.forEach((pc, i) => [false, true].forEach(flip => {
    if (flip && !pc.mirror) return;
    const l = geos[i] || (geos[i] = pieceGeo(pc, false));
    const geo = flip ? geos[i + 'r'] || (geos[i + 'r'] = mirror(l)) : l;
    const m = new Mesh(geo, M[pc.m]);
    m.position.z = pc.z; g.add(m);
  }));
  return g;
}

/* ---------- letters ---------- */
const FONTS = { caps: new Font(GLYPHS.caps) };
// a line of extruded letters, tracked and centred; sizes in logo.png pixels
function word(text, font, size, { track = 0, depth = 1, bevel = .5, div = 6 } = {}) {
  const shapes = [], adv = [];
  let x = 0;
  for (const ch of text) {
    const g = font.data.glyphs[ch] || font.data.glyphs[' '];
    const sc = size / font.data.resolution;
    if (ch !== ' ') font.generateShapes(ch, size).forEach(s => { s.userData = { dx: x }; shapes.push(s); });
    x += g.ha * sc + track * size;
    adv.push(x);
  }
  const w = x - track * size;
  const geo = new ExtrudeGeometry(shapes.map(s => {
    const o = new Shape(); const dx = s.userData.dx - w / 2;
    o.curves = []; o.holes = [];
    // copy the shape moved by dx
    const pts = s.extractPoints(div);
    const open = a => (a.length > 1 && a[0].distanceTo(a[a.length - 1]) < 1e-6 ? a.slice(0, -1) : a);
    o.setFromPoints(open(pts.shape).map(p => new Vector2(p.x + dx, p.y)));
    pts.holes.forEach(h => { const hs = new Shape(); hs.setFromPoints(open(h).map(p => new Vector2(p.x + dx, p.y))); o.holes.push(hs); });
    return o;
  }), { depth, curveSegments: 8, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .55, bevelSegments: 3 });
  geo.deleteAttribute('uv');
  return toCreasedNormals(geo, .5);
}

/* ---------- the medallion ----------
   Built as a list of small jobs, run a few at a time between frames, so even a slow phone never
   freezes for long while it is made. The back waits until the front is showing. */
function medallion(M) {
  const coin = new Group(), geos = {}, jobs = [], later = [];
  const a = .068;

  jobs.push(() => {
    // bezel: a rounded, flat-topped band (superellipse section) turned on a lathe
    const prof = [], b = .112, n = 4;
    for (let i = 0; i <= 56; i++) {
      const t = (i / 56) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      prof.push(new Vector2(RIM + a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)));
    }
    const bez = new LatheGeometry(prof, 180); bez.rotateX(Math.PI / 2);
    coin.add(new Mesh(bez, M.bezel));
    // enamel: lacquer over sunburst-brushed black metal, with its own dimmer copy of the room
    // (edge-on, black lacquer would otherwise flare white)
    const face = new CylinderGeometry(RIM - a + .01, RIM - a + .01, FACE * 2, 160, 1); face.rotateX(Math.PI / 2);
    M.enamel = new MeshPhysicalMaterial({ color: new Color('#16110B'), metalness: .85, roughness: .38, normalMap: sunburst(), normalScale: new Vector2(.32, .32),
      clearcoat: .4, clearcoatRoughness: .1, envMap: M.env, envMapIntensity: .3 });
    coin.add(new Mesh(face, M.enamel));
    // the inner step where the bezel meets the enamel: one bright line
    const step = new TorusGeometry(RIM - a + .004, .007, 8, 180);
    [FACE, -FACE].forEach(z => { const m = new Mesh(step, M.bright); m.position.z = z; coin.add(m); });
  });

  jobs.push(() => {
    // milgrain beads and the gold-dust ring, both sides
    const r = rng(1931), d = new Object3D();
    const BEADS = 132, beads = new InstancedMesh(new SphereGeometry(1, 10, 6), M.bright, BEADS * 2);
    for (let i = 0; i < BEADS * 2; i++) {
      const t = (i % BEADS) / BEADS * Math.PI * 2, z = i < BEADS ? FACE : -FACE;
      d.position.set(Math.cos(t) * .898, Math.sin(t) * .898, z); d.scale.setScalar(.0085); d.updateMatrix();
      beads.setMatrixAt(i, d.matrix);
    }
    coin.add(beads);
    const DUST = 760, dust = new InstancedMesh(new IcosahedronGeometry(1, 0), M.dust, DUST * 2);
    for (let i = 0; i < DUST * 2; i++) {
      // the logo's ring: a dense line at the edge, spraying sparser inward
      const fine = (i % DUST) < DUST * .5;
      const rad = fine ? .855 - Math.abs(r() - r()) * .05 : .87 - Math.pow(r(), 1.7) * .17;
      const t = r() * Math.PI * 2, z = i < DUST ? FACE : -FACE, s = (fine ? .0032 : .0026) + r() * (fine ? .0034 : .0062);
      d.position.set(Math.cos(t) * rad, Math.sin(t) * rad, z);
      d.rotation.set(r() * 6.3, r() * 6.3, r() * 6.3); d.scale.set(s, s, s * .7); d.updateMatrix();
      dust.setMatrixAt(i, d.matrix);
    }
    coin.add(dust);
  });

  // front: lotus + KJ, laid out in logo.png pixels
  const front = new Group(); front.position.z = FACE; front.scale.setScalar(PX); coin.add(front);
  PIECES.forEach((pc, i) => jobs.push(() => { geos[i] = pieceGeo(pc); }));
  jobs.push(() => front.add(lotus(M, geos)));
  jobs.push(() => {
front.add(new Mesh(monogram(), M.bright));
  });

  // back: a small lotus over the name
  const back = new Group(); back.position.z = -FACE; back.rotation.y = Math.PI; back.scale.setScalar(PX);
  const line = (text, size, y, track, depth, bevel, mat) => {
    const m = new Mesh(word(text, FONTS.caps, size, { track, depth, bevel, div: size > 40 ? 5 : size > 20 ? 4 : 2 }), mat);
    m.position.y = y; back.add(m);
  };
  later.push(() => { const small = lotus(M, geos); small.scale.set(.4, .4, .7); small.position.set(0, 82, 0); back.add(small); });
  later.push(() => line('KAMAL', 58, 2, .12, 2.6, 1.6, M.bright));
  later.push(() => {
    line('JEWELLERS', 29, -42, .3, 2, 1, M.gold);
    const rule = new Mesh(new CylinderGeometry(.9, .9, 84, 6), M.gold); rule.rotation.z = Math.PI / 2; rule.position.set(0, -62, 1); back.add(rule);
  });
  later.push(() => { line('SADAR BAZAR · DELHI', 17, -90, .26, 1.4, 0, M.deep); coin.add(back); });
  return { coin, jobs, later };
}

/* ---------- gold dust drifting round the medallion ---------- */
function halo() {
  const N = 130, r = rng(77), pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = r() * Math.PI * 2, rad = 1.12 + Math.pow(r(), 1.8) * .3;
    pos[i * 3] = Math.cos(t) * rad; pos[i * 3 + 1] = Math.sin(t) * rad; pos[i * 3 + 2] = (r() - .5) * .5; seed[i] = r();
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('seed', new Float32BufferAttribute(seed, 1));
  const m = new ShaderMaterial({
    uniforms: { T: { value: 0 }, S: { value: 1 }, A: { value: 1 } },
    vertexShader: `attribute float seed;uniform float T;uniform float S;varying float v;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
        v=pow(.5+.5*sin(T*(.6+seed*1.3)+seed*40.),3.);gl_PointSize=S*(1.2+seed*2.6)*(.5+v)*(6./-mv.z);}`,
    fragmentShader: `uniform float A;varying float v;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.82,.5)*smoothstep(.5,0.,d)*(.18+.82*v)*A,1.);}`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  return new Points(g, m);
}

export function mount(host, opts = {}) {
  const light = opts.still ? () => ({ x: opts.still.lx == null ? -.4 : opts.still.lx, y: opts.still.ly == null ? .55 : opts.still.ly, active: true })
    : opts.light || (() => ({ x: 0, y: 0, active: false }));
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: opts.still ? 'high-performance' : 'low-power', preserveDrawingBuffer: !!opts.still });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.outputColorSpace = SRGBColorSpace;
  const cv = renderer.domElement; cv.setAttribute('aria-hidden', 'true'); cv.className = 'logo3d';

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  let env = null;
  const M = golds();
  const lean = new Group(), spin = new Group();
  const { coin, jobs, later } = medallion(M);
  // first job: the studio the gold reflects
  jobs.unshift(() => {
    const room = studio();
    env = M.env = pmrem.fromScene(room, .03).texture;
    room.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    scene.environment = env;
    scene.environmentIntensity = 1.25;
  });
  spin.add(coin); lean.add(spin); scene.add(lean);
  const dustHalo = opts.still && opts.still.bare ? null : halo();
  if (dustHalo) scene.add(dustHalo);

  const key = new DirectionalLight('#FFF0D2', 2.4); scene.add(key);
  const rim = new DirectionalLight('#FFE0A8', 1.3); rim.position.set(-2, -1, -4); scene.add(rim);

  const camera = new PerspectiveCamera(24, 1, .1, 40);

  /* ---------- size ---------- */
  let w = 1, h = 1;
  function size() {
    w = host.clientWidth || 1; h = host.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fit = opts.fit || 1.2, tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, Math.max(fit / tan, fit / (tan * camera.aspect)));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    if (dustHalo) dustHalo.material.uniforms.S.value = h * Math.min(dpr, 2) / 520;
  }

  /* ---------- spin: your hand, then coasting, then its own slow turn ---------- */
  const s = { rot: opts.rot || 0, vel: 0, dir: 1, tilt: 0, lx: -.35, ly: .45, leanX: 0, leanY: 0, tint: '' };
  const BASE = opts.spin == null ? .55 : opts.spin;
  let drag = null;
  function down(e) {
    if (e.button > 0 || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), t0: performance.now(), moved: false };
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    host.classList.add('grabbing', 'spun');
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now(), k = Math.PI / Math.max(240, w) * 1.15;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, now - drag.t) / 1000;
    if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 6) drag.moved = true;
    s.rot += dx * k;
    s.vel += (dx * k / dt - s.vel) * .55;
    s.tilt = Math.max(-.5, Math.min(.5, s.tilt + dy * k * .5));
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = !drag.moved && performance.now() - drag.t0 < 350 && e.type === 'pointerup';
    if (performance.now() - drag.t > 90) s.vel *= .2;                // held still before letting go: no fling
    if (tap) s.vel = s.dir * 11;                                       // a tap flicks it round
    if (Math.abs(s.vel) > .05) s.dir = Math.sign(s.vel);
    drag = null; host.classList.remove('grabbing');
  }
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('lostpointercapture', up);

  function step(t, dt) {
    const L = light();
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const e = 1 - Math.exp(-dt * 4);
    if (!drag) {
      // its own turn lingers when the face (or the back) looks at you, and hurries through the edge
      const auto = s.dir * BASE * (.3 + .7 * Math.abs(Math.sin(s.rot)));
      s.vel += (auto - s.vel) * (1 - Math.exp(-dt * (Math.abs(s.vel) > BASE * 1.5 ? .9 : 2.2)));
      s.rot += s.vel * dt;
      s.tilt += (0 - s.tilt) * (1 - Math.exp(-dt * 2.5));
    }
    // the light: the pointer, or a slow drift when nobody is pointing
    const tx = L.active ? cl(L.x, -1.4, 1.4) : -.45 + Math.sin(t * .27) * .35;
    const ty = L.active ? cl(L.y, -1.2, 1.4) : .5 + Math.sin(t * .19) * .2;
    s.lx += (tx - s.lx) * e; s.ly += (ty - s.ly) * e;
    key.position.set(s.lx * 3, s.ly * 3 + .4, 3.2);
    scene.environmentRotation.set(-s.ly * .35, s.lx * .8, 0);
    // the festival theme tints the key light
    const tc = opts.tint ? opts.tint() : '';
    if (tc !== s.tint) { s.tint = tc; key.color.set('#FFF0D2'); if (tc) try { key.color.lerp(new Color(tc), .45); } catch (x) {} }
    // a slight lean toward a hovering pointer
    s.leanY += ((L.active && !drag ? cl(L.x, -1, 1) * .22 : 0) - s.leanY) * e;
    s.leanX += ((L.active && !drag ? -cl(L.y, -1, 1) * .16 : 0) - s.leanX) * e;
    spin.rotation.y = s.rot;
    lean.rotation.set(s.tilt + s.leanX, s.leanY, 0);
    if (dustHalo) { dustHalo.rotation.z = -t * .035; dustHalo.material.uniforms.T.value = t; }
  }

  /* ---------- loop ---------- */
  let raf = 0, last = 0, t0 = performance.now(), visible = true, dead = false, frames = 0;
  const samples = []; let judged = false;
  const minGap = opts.fps ? 1000 / opts.fps - 2 : 0;
  function frame(now) {
    raf = 0; if (dead || !visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (minGap && last && now - last < minGap) return;
    const dt = last ? Math.min(.1, (now - last) / 1000) : .016;
    // the speed check: the median frame over 60 frames, or over what ~4 s gave if frames are that slow
    if (last && !opts.noWatch && samples.length < 60 && now - t0 > 1200) samples.push(now - last);
    last = now;
    // until the page hands over, the CSS coin is the one people see and touch: start from wherever it is
    const f = opts.follow && opts.follow();
    if (f) { s.rot = f.rot; s.vel = f.vel; s.dir = f.dir; s.tilt = f.tilt; }
    step((now - t0) / 1000, dt);
    renderer.render(scene, camera);
    if (!frames++) {
      if (opts.onReady) opts.onReady();
      const next = () => { if (!dead && later.length) { later.shift()(); setTimeout(next, 30); } };
      setTimeout(next, 60);
    }
    if (!judged && (samples.length === 60 || (samples.length >= 6 && now - t0 > 5200))) {
      judged = true;
      const sorted = samples.slice().sort((a, b) => a - b), m = sorted[sorted.length >> 1];
      if (m > (opts.slowMs || 40) && opts.onSlow) { stop(); opts.onSlow(m); }
    }
  }
  // the build: a few jobs per task until the front is done, then the loop starts
  let built = false;
  function work() {
    if (dead) return;
    const t = performance.now();
    while (jobs.length && performance.now() - t < 14) jobs.shift()();
    if (jobs.length) { setTimeout(work, 0); return; }
    // compile the shaders off the main thread where the browser can, then start
    const start = () => { if (dead) return; built = true; t0 = performance.now(); go(); };
    if (renderer.compileAsync && !opts.still) renderer.compileAsync(scene, camera).then(start, start); else start();
  }
  function go() {
    if (opts.still || !built) return;
    if (!raf && !dead && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
  }
  function stop() {
    if (dead) return;
    dead = true; cancelAnimationFrame(raf); raf = 0; if (ro) ro.disconnect(); if (io) io.disconnect();
    document.removeEventListener('visibilitychange', go);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    Object.values(M).forEach(m => m && m.dispose && m.dispose());
    renderer.dispose(); pmrem.dispose(); if (env) env.dispose();
    try { renderer.forceContextLoss(); } catch (e) {}
    cv.remove(); host.classList.remove('grabbing');
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); if (opts.onSlow) opts.onSlow(-1); });

  host.appendChild(cv);
  const ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(host);
  const io = window.IntersectionObserver ? new IntersectionObserver(([en]) => { visible = en.isIntersecting; go(); }) : null; if (io) io.observe(host);
  document.addEventListener('visibilitychange', go);
  size();

  if (opts.still) {
    // one deterministic frame for the poster: no smoothing, the light exactly where the still asks
    const st = opts.still;
    while (jobs.length) jobs.shift()();
    while (later.length) later.shift()();
    s.lx = st.lx == null ? -.4 : st.lx; s.ly = st.ly == null ? .55 : st.ly; s.rot = st.rot || 0;
    step(st.t || 1.5, 0);
    renderer.render(scene, camera);
    return Promise.resolve({ canvas: cv, stop, scene });
  }
  work();
  return {
    stop, canvas: cv,
    angle: () => s.rot,
    state: () => ({ rot: s.rot, vel: s.vel, dir: s.dir, tilt: s.tilt }),
    // for a keyboard or a button: give it a turn
    flick(dir = 1) { s.dir = dir; s.vel = dir * 11; },
  };
}
