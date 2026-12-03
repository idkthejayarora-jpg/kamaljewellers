/* ==========================================================================
   KJFX · the black & gold motion layer for the public pages (Studio never loads it)

   What it does
     · Hero: a ribbon of molten gold satin drawn in WebGL, on devices that can afford it.
       Everyone else gets the CSS version in home.css (.blob / .silk: transform-only loops).
     · Reveals [data-r] as they scroll in (data-r="2" staggers by 2 × 90ms).
     · Fills [data-sparkle="N"] with N twinkles (half on .lite, none on .rm).
     · Pauses every CSS loop inside [data-loop] while it is off-screen (.off).
     · A faint gold halo follows the cursor (desktop mouse, full tier only).
     · One light for the hero: the pointer (or a finger) moves it, and both the satin's shine and
       the emblem's key light come from where it is. Idle, it drifts by itself.
     · The emblem (the KJ lotus as a gold medallion) in the hero: everyone first gets the still
       (logo-3d.webp) turned into a CSS coin you can drag, swipe or tap round. On a device with a
       real GPU and no Save-Data, the WebGL medallion (logo3d.js, built from logo3d/) loads once the
       page is idle and takes over from wherever the coin was; if it renders too slowly, the CSS coin
       comes back. The festival theme tints its light.
     · The floating nav turns to glass once the page scrolls (.nav.scrolled).

   Tiers (html classes, see home.css)
     full   default
     .lite  set by the head script (≤4 GB memory, ≤4 cores, Save-Data, ?lite=1), by
            Studio → Motion: Calm, or here when the hero renders slower than ~22 fps.
            The satin goes CSS; the emblem stays WebGL if the GPU is real (it is small and cheap).
     .rm    prefers-reduced-motion, or Studio → Motion: Off: the coin never turns by itself,
            only when you turn it, and it comes to rest facing you
   ?fx=gl forces WebGL (skips the speed check), ?fx=css forces the CSS hero and the CSS coin.
   ========================================================================== */
(function () {
'use strict';
const D = document, H = D.documentElement, W = window;
const q = location.search;
const force = (q.match(/[?&]fx=(gl|css)\b/) || [])[1] || '';
const mq = s => !!(W.matchMedia && W.matchMedia(s).matches);
const reduced = mq('(prefers-reduced-motion: reduce)');
const fine = mq('(hover: hover) and (pointer: fine)');
const tier = () => (H.classList.contains('rm') || reduced ? 'rm' : H.classList.contains('lite') ? 'lite' : 'full');

/* ---------- the CSS hero (also the backdrop while WebGL warms up) ---------- */
const SILK = `<svg class="silk" viewBox="0 0 1200 800" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="kjSilk" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0" stop-color="#7A5A1E" stop-opacity="0"/><stop offset=".3" stop-color="#E2C073"/><stop offset=".48" stop-color="#FFF6DA"/>
    <stop offset=".62" stop-color="#DDB766"/><stop offset=".85" stop-color="#A98035"/><stop offset="1" stop-color="#7A5A1E" stop-opacity="0"/></linearGradient></defs>
  <g fill="none" stroke="url(#kjSilk)" stroke-linecap="round">
    <path d="M-80 760 C 260 560 520 700 820 430 S 1160 120 1300 60" stroke-width="190" opacity=".16"/>
    <path d="M-80 730 C 260 530 520 670 820 400 S 1160 90 1300 30" stroke-width="80" opacity=".3"/>
    <path d="M-80 712 C 270 520 530 655 830 385 S 1170 80 1300 20" stroke-width="22" opacity=".55"/>
    <path d="M-80 700 C 280 512 540 645 840 375 S 1180 72 1300 12" stroke-width="3" opacity=".95"/>
  </g></svg>`;
const BLOBS = '<i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i>';

/* ---------- a real GPU? Chrome falls back to software WebGL when the GPU is blocklisted: that runs
   the satin and the emblem at a few frames a second, so software renderers get the CSS hero and the CSS coin ---------- */
let gpu;
function gpuOK() {
  if (gpu !== undefined) return gpu;
  gpu = false;
  try {
    const gl = D.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (gl) {
      const x = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''));
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
  } catch (e) {}
  return gpu;
}
// the speed check: after a warm-up, the median frame over 48 frames, or over what ~4 s gave if frames are that slow
function watch(limit, onSlow) {
  const samples = [], t0 = performance.now(); let done = false;
  return (now, dt) => {
    if (done || now - t0 < 1200) return;
    samples.push(dt);
    if (samples.length < 48 && !(samples.length >= 6 && now - t0 > 5200)) return;
    done = true;
    const s = samples.sort((a, b) => a - b), m = s[s.length >> 1];
    if (m > limit) onSlow(m);
  };
}

/* ---------- the hero's light: one pointer, shared by everything that shines ---------- */
const light = { cx: 0, cy: 0, active: false, at: 0 };
let lightT = 0;
// where the light is, relative to an element: 0 at its centre, ±1 at its edges (further out beyond them)
function lightAt(el) {
  if (!light.active) return { x: 0, y: 0, active: false };
  const r = el.getBoundingClientRect();
  return { x: (light.cx - r.left - r.width / 2) / (r.width / 2 || 1), y: (r.top + r.height / 2 - light.cy) / (r.height / 2 || 1), active: true };
}
function trackLight(sec) {
  if (sec.dataset.lightOn) return; sec.dataset.lightOn = '1';
  const set = e => {
    light.cx = e.clientX; light.cy = e.clientY; light.active = true;
    clearTimeout(lightT); lightT = setTimeout(() => { light.active = false; }, e.pointerType === 'mouse' ? 4000 : 2400);
  };
  sec.addEventListener('pointermove', set, { passive: true });
  sec.addEventListener('pointerdown', set, { passive: true });
  sec.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') light.active = false; });
}

/* ---------- WebGL molten satin ---------- */
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `#extension GL_OES_standard_derivatives : enable
precision mediump float;
uniform vec2 R;uniform float T;uniform vec2 M;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);
  for(int i=0;i<4;i++){v+=a*n(p);p=r*p*2.03;a*=.5;}return v;}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
  float t=T;
  // two layers of warp: the sash bends like poured metal instead of lying straight
  vec2 qv=vec2(fbm(p*1.1+vec2(t*.03,0.)),fbm(p*1.1+vec2(4.1,1.7)-t*.025));
  float w=fbm(p*1.3+qv*1.7+vec2(t*.02,-t*.015));
  // the sash: lower left to upper right, wandering with the noise
  float c=p.y-(p.x*.5-.02)-.5*(w-.5)-.07*sin(p.x*1.8+t*.17);
  float band=1.-smoothstep(.07,.36,abs(c));
  float thin=1.-smoothstep(.004,.03,abs(p.y-(-p.x*.28+.3)-.12*(w-.5)));
  // satin folds run along the sash; their height gives the light something to catch
  float hgt=sin(c*15.+w*7.+t*.3)*.5+.5;
  hgt=hgt*.82+.18*fbm(p*3.4-t*.02);
  vec3 nr=normalize(vec3(-dFdx(hgt)*R.y*.09,-dFdy(hgt)*R.y*.09,1.));
  vec3 L=normalize(vec3(-.35+M.x*.5,.55+M.y*.35,.75));
  float d=max(dot(nr,L),0.);
  float s=pow(max(dot(nr,normalize(L+vec3(0.,0.,1.))),0.),38.);
  vec3 col=mix(vec3(.13,.085,.025),vec3(.95,.72,.32),d*d);
  col+=vec3(1.,.85,.56)*s*1.15;
  col*=band;
  col+=vec3(1.,.87,.56)*thin*(.35+.65*s);
  // embers: a little gold dust in the dark
  float e=h(floor(gl_FragCoord.xy*.5)+floor(t*.6));
  col+=vec3(1.,.84,.52)*step(.9985,e)*(1.-band)*.6;
  // keep the gold away from the words: the left of a wide hero, the bottom of a tall one
  vec2 uv=gl_FragCoord.xy/R;
  float keep=R.x>R.y*1.1 ? smoothstep(.12,.7,uv.x) : smoothstep(.22,.85,uv.y);
  col*=mix(.22,1.,keep);
  col*=1.-.42*length(uv-vec2(.72,.5));
  gl_FragColor=vec4(col,1.);
}`;

function glHero(host) {
  const cv = D.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return null;
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T'), uM = gl.getUniformLocation(pr, 'M');
  host.appendChild(cv);

  // ~300k pixels whatever the screen: the satin is soft, so the browser's upscale costs nothing visible
  const BUDGET = 300000;
  function size() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    const k = Math.min(1, Math.sqrt(BUDGET / (w * h)));
    cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    gl.viewport(0, 0, cv.width, cv.height);
  }
  size();
  const ro = W.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(host);

  let raf = 0, last = 0, t0 = performance.now(), visible = true, dead = false;
  let mx = 0, my = 0;
  // slower than ~22 fps: this device gets the CSS hero
  const check = force !== 'gl' ? watch(46, () => { stop(); H.classList.add('lite'); }) : null;
  let warm = 0;
  function draw(now) {
    raf = 0;
    if (dead || !visible || D.hidden || held) return;
    raf = requestAnimationFrame(draw);
    if (now - last < 30) return;                 // ~30 fps: the satin moves slowly; the battery thanks us
    if (last && check) check(now, now - last);
    if (dead) return;
    last = now;
    const L = lightAt(host), tx = Math.max(-.5, Math.min(.5, L.x * .5)), ty = Math.max(-.5, Math.min(.5, L.y * .5));
    mx += (tx - mx) * .05; my += (ty - my) * .05;
    gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, (now - t0) / 1000); gl.uniform2f(uM, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!warm++) { host.classList.add('gl'); setTimeout(() => { if (!dead) host.classList.add('glx'); }, 2000); }
  }
  const go = () => { if (!raf && !dead && visible && !D.hidden && !held) { last = 0; raf = requestAnimationFrame(draw); } };
  wakes.push(go);
  function stop() {
    dead = true; cancelAnimationFrame(raf); raf = 0;
    host.classList.remove('gl', 'glx'); if (ro) ro.disconnect();
    try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {}
    cv.remove();
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; go(); }).observe(host);
  D.addEventListener('visibilitychange', go);
  go();
  return { stop };
}

const heroes = [];
// the hidden game (game.js) holds the hero's loops while it is open: nothing behind it spends the GPU,
// and the speed checks don't mistake the game's frames for a slow phone
let held = false; const wakes = [];
W.addEventListener('kj:game', e => { held = !!e.detail; if (!held) wakes.forEach(f => f()); });
function hero(host) {
  if (host.dataset.fxOn) return; host.dataset.fxOn = '1';
  if (host.parentElement) trackLight(host.parentElement);
  host.insertAdjacentHTML('afterbegin', BLOBS + SILK);
  const t = tier();
  const wantGL = force === 'gl' || (force !== 'css' && t === 'full' && gpuOK());
  if (!wantGL || t === 'rm') return;
  const start = () => { const g = glHero(host); if (g) heroes.push(g); };
  // after the page has painted, so the shader compile never delays the first view
  if (D.readyState === 'complete') setTimeout(start, 120); else W.addEventListener('load', () => setTimeout(start, 120), { once: true });
}

/* ---------- the emblem ---------- */
const TINT = { lamp: '#FFB060', rose: '#FF9EC0', harvest: '#FFC070', evergreen: '#B8F0C8' };
const BASE = .55;                       // its own turn, rad/s, as the WebGL one

/* The CSS coin: the front still and the back still on two faces of a 3D-transformed box, a stack of
   gold discs for its rim, a slab for when it is edge-on, and a sheen that sweeps as it turns. It
   answers to a drag (with a fling), a tap (a flick round) and, once settled, turns by itself. */
function cssCoin(art) {
  const face = art.querySelector('.coin-face');
  const box = D.createElement('div'); box.className = 'coin'; box.setAttribute('aria-hidden', 'true');
  const turn = D.createElement('div'); turn.className = 'coin-turn';
  let html = '<i class="coin-slab"></i>';
  for (let i = 0; i < 9; i++) html += `<i class="coin-edge" style="--k:${(i / 4 - 1).toFixed(2)}"></i>`;
  turn.innerHTML = html + '<img class="coin-back" alt="" decoding="async"><i class="coin-sheen"></i>';
  art.insertBefore(box, face); box.appendChild(turn); turn.insertBefore(face, turn.firstChild);
  const back = turn.querySelector('.coin-back'), sheen = turn.querySelector('.coin-sheen');
  const loadBack = () => { if (!back.getAttribute('src')) { if (art.dataset.backSet) { back.sizes = face.sizes; back.srcset = art.dataset.backSet; } back.src = art.dataset.back; } };
  const s = { ry: 0, vel: 0, dir: 1, tilt: 0 };
  let drag = null, raf = 0, last = 0, spin = false, on = true, vis = true;
  const size = () => { const w = box.offsetWidth || 1; box.style.setProperty('--w', w + 'px'); box.style.perspective = (w * 2.35).toFixed(0) + 'px'; };
  function paint() {
    turn.style.transform = `rotateX(${s.tilt.toFixed(4)}rad) rotateY(${s.ry.toFixed(4)}rad)`;
    const L = lightAt(art);
    sheen.style.setProperty('--sx', (50 + Math.sin(s.ry) * 70 + (L.active ? Math.max(-1, Math.min(1, L.x)) * 18 : 0)).toFixed(1) + '%');
  }
  function frame(now) {
    raf = 0; if (!on || !vis || held || D.hidden) { last = 0; return; }
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    let rest = false;
    if (!drag) {
      if (spin) {
        // its own turn lingers when a face looks at you and hurries through the edge
        const auto = s.dir * BASE * (.3 + .7 * Math.abs(Math.sin(s.ry)));
        s.vel += (auto - s.vel) * (1 - Math.exp(-dt * (Math.abs(s.vel) > BASE * 1.5 ? .9 : 2.2)));
      } else if (Math.abs(s.vel) < 2) {
        // not turning by itself: come to rest facing you (front or back), like a coin settling
        const goal = Math.round(s.ry / Math.PI) * Math.PI;
        s.vel += ((goal - s.ry) * 14 - s.vel * 6) * dt;
        rest = Math.abs(goal - s.ry) < .002 && Math.abs(s.vel) < .01 && Math.abs(s.tilt) < .002;
      } else s.vel *= Math.exp(-dt * 1.6);
      s.ry += s.vel * dt;
      s.tilt += -s.tilt * (1 - Math.exp(-dt * 2.5));
    }
    paint();
    if (!rest || drag) raf = requestAnimationFrame(frame); else last = 0;
  }
  const kick = () => { if (!raf && on && vis) raf = requestAnimationFrame(frame); };
  wakes.push(kick);
  box.addEventListener('pointerdown', e => {
    if (e.button > 0 || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), t0: performance.now(), moved: false };
    try { box.setPointerCapture(e.pointerId); } catch (x) {}
    art.classList.add('grabbing', 'spun'); loadBack(); kick();
  });
  box.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now(), k = Math.PI / Math.max(240, box.offsetWidth) * 1.15;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, now - drag.t) / 1000;
    if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 6) drag.moved = true;
    s.ry += dx * k; s.vel += (dx * k / dt - s.vel) * .55;
    s.tilt = Math.max(-.5, Math.min(.5, s.tilt + dy * k * .5));
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
  });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = !drag.moved && performance.now() - drag.t0 < 350 && e.type === 'pointerup';
    if (performance.now() - drag.t > 90) s.vel *= .2;
    if (tap && tier() !== 'rm') s.vel = s.dir * 11;
    if (Math.abs(s.vel) > .05) s.dir = Math.sign(s.vel);
    drag = null; art.classList.remove('grabbing'); kick();
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('lostpointercapture', up);
  if (W.IntersectionObserver) new IntersectionObserver(([en]) => { vis = en.isIntersecting; kick(); }).observe(art);
  D.addEventListener('visibilitychange', kick);
  if (W.ResizeObserver) new ResizeObserver(size).observe(box); size();
  paint();
  return {
    state: () => ({ rot: s.ry, vel: s.vel, dir: s.dir, tilt: s.tilt }),
    dragging: () => !!drag,
    // the WebGL medallion took over
    pause() { on = false; cancelAnimationFrame(raf); raf = 0; },
    // this coin is the one: show its back, and (unless motion is reduced) let it turn by itself.
    // from: where the WebGL one had got to, when it hands back
    settle(from) {
      if (from) { s.ry = from.rot; s.vel = from.vel; s.dir = from.dir || 1; s.tilt = from.tilt || 0; }
      on = true; spin = tier() !== 'rm'; loadBack(); kick();
    },
  };
}

function emblem(art) {
  if (art.dataset.emOn) return; art.dataset.emOn = '1';
  const sec = art.closest('.hero') || art.parentElement;
  trackLight(sec);
  art.classList.add('can-spin');
  const coin = cssCoin(art);
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const gl = () => force === 'gl' || (force !== 'css' && tier() !== 'rm' && !saveData && gpuOK());
  if (!gl()) { coin.settle(); return; }
  const begin = () => {
    if (!gl()) { coin.settle(); return; }
    const sc = D.createElement('script'); sc.src = art.dataset.logo3d; sc.async = true;
    sc.onerror = () => coin.settle();
    sc.onload = () => {
      if (!W.KJLogo3D || !gl()) { coin.settle(); return; }
      let m = null, handed = false;
      const back = () => {
        const st = handed && m && m.state ? m.state() : null;
        handed = false; art.classList.remove('live'); sec.classList.remove('l3d'); coin.settle(st);
      };
      // the hand-over: the medallion copies the coin every frame until it is drawn and no finger is
      // on the coin, then the coin stops and fades, so the turn carries on without a jump
      const takeOver = () => {
        if (coin.dragging()) { setTimeout(takeOver, 120); return; }
        handed = true; art.classList.add('live'); sec.classList.add('l3d');
        // both run the same turn, so the coin keeps pace under the fade, then stops
        setTimeout(() => { if (handed) coin.pause(); }, 800);
      };
      m = W.KJLogo3D.mount(art, {
        light: () => lightAt(art),
        tint: () => TINT[sec.dataset.festival] || '',
        follow: () => handed ? null : coin.state(),
        hold: () => held,
        maxDpr: tier() === 'full' ? 2 : 1.5,
        fps: 60,                         // 120 Hz screens would otherwise draw it twice as often for nothing
        noWatch: force === 'gl',
        onReady: takeOver,
        onSlow: () => { back(); if (!force) H.classList.add('lite'); heroes.forEach(h => h.stop()); }
      });
      heroes.push({ stop() { if (m) { m.stop(); back(); } } });
      wakes.push(() => { if (m && m.wake) m.wake(); });
    };
    D.head.appendChild(sc);
  };
  // the medallion is ~145 KB gzipped: it waits until the page has loaded and the browser is idle
  const idle = () => (W.requestIdleCallback ? W.requestIdleCallback(begin, { timeout: 2500 }) : setTimeout(begin, 600));
  if (D.readyState === 'complete') idle(); else W.addEventListener('load', idle, { once: true });
}

/* ---------- the hidden game: tap the emblem (or the nav logo) seven times, quickly ----------
   From the third tap a whisper under the emblem counts down; game.js loads then, so it is ready by
   the seventh. A drag, or a pause of a second, starts the count again. */
const TAPS = 7;
function egg(art) {
  const src = art.dataset.game;
  if (!src || art.dataset.eggOn) return; art.dataset.eggOn = '1';
  let n = 0, last = 0, down = null, note = null, fade = 0, loading = null;
  const load = () => loading || (loading = new Promise((ok, no) => {
    if (W.KJGame) { ok(); return; }
    const sc = D.createElement('script'); sc.src = src; sc.async = true;
    sc.onload = ok; sc.onerror = () => { loading = null; sc.remove(); no(); };
    D.head.appendChild(sc);
  }));
  const say = t => {
    if (!note) { note = D.createElement('span'); note.className = 'egg-note'; note.setAttribute('aria-hidden', 'true'); art.appendChild(note); }
    note.textContent = t; note.classList.toggle('on', !!t);
    clearTimeout(fade); if (t) fade = setTimeout(() => note.classList.remove('on'), 1200);
  };
  const tap = () => {
    const now = performance.now();
    n = now - last < 1000 ? n + 1 : 1; last = now;
    if (n >= TAPS) { n = 0; say(''); load().then(() => W.KJGame && W.KJGame.open(), () => {}); }
    else if (n >= 3) { load().catch(() => {}); say(TAPS - n === 1 ? 'One more\u2026' : (TAPS - n) + ' more\u2026'); }
  };
  // capture: the coin and the WebGL canvas both hold the pointer while it is down
  const watch = el => {
    el.addEventListener('pointerdown', e => { if (e.isPrimary) down = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
    el.addEventListener('pointerup', e => {
      const d = down; down = null;
      if (!d || !e.isPrimary) return;
      if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 12 || performance.now() - d.t > 450) { n = 0; return; }
      tap();
    }, true);
  };
  watch(art);
  const brand = D.querySelector('.nav .brand'); if (brand) watch(brand);
}

/* ---------- scroll: the floating nav turns to glass ---------- */
function scrolling() {
  const nav = D.getElementById('nav');
  let raf = 0;
  const paint = () => {
    raf = 0;
    const y = W.scrollY || 0;
    if (nav) nav.classList.toggle('scrolled', y > 40);
  };
  W.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
  paint();
}

/* ---------- reveals, sparkles, loop pausing ---------- */
const rIO = W.IntersectionObserver ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); rIO.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px', threshold: .08 }) : null;
const lIO = W.IntersectionObserver ? new IntersectionObserver(es => es.forEach(e => {
  e.target.classList.toggle('off', !e.isIntersecting);
}), { rootMargin: '120px 0px' }) : null;

function sparkle(el) {
  const t = tier(); let n = Number(el.dataset.sparkle) || 6;
  if (t === 'rm') n = 0; else if (t === 'lite') n = Math.ceil(n / 2);
  let html = '';
  for (let i = 0; i < n; i++) {
    const r = () => Math.random();
    html += `<i style="--x:${(4 + r() * 92).toFixed(1)}%;--y:${(6 + r() * 88).toFixed(1)}%;--s:${(7 + r() * 12).toFixed(0)}px;--t:${(3 + r() * 3.5).toFixed(2)}s;--d:${(-r() * 6).toFixed(2)}s"></i>`;
  }
  el.innerHTML = html;
}

function decorate(root) {
  root = root || D;
  root.querySelectorAll('.fx[data-fx]').forEach(hero);
  root.querySelectorAll('.hero-art[data-logo3d]').forEach(emblem);
  root.querySelectorAll('.hero-art[data-game]').forEach(egg);
  root.querySelectorAll('[data-r]:not([data-rw])').forEach(el => {
    el.dataset.rw = '1';
    const k = Number(el.dataset.r); if (k) el.style.setProperty('--d', k * 90 + 'ms');
    // the hero is the first screen: it comes in on load, staggered, without waiting to be scrolled to
    if (!rIO || el.closest('.hero')) requestAnimationFrame(() => el.classList.add('in')); else rIO.observe(el);
  });
  root.querySelectorAll('[data-sparkle]:not([data-sw])').forEach(el => { el.dataset.sw = '1'; sparkle(el); });
  root.querySelectorAll('[data-loop]:not([data-lw])').forEach(el => { el.dataset.lw = '1'; if (lIO) lIO.observe(el); });
}

/* ---------- cursor halo ---------- */
function halo() {
  if (!fine || tier() !== 'full') return;
  const g = D.createElement('div'); g.className = 'cglow'; g.setAttribute('aria-hidden', 'true'); D.body.appendChild(g);
  let x = 0, y = 0, raf = 0;
  D.addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (tier() !== 'full') { g.remove(); return; } g.style.transform = `translate3d(${x}px,${y}px,0)`; g.classList.add('on'); });
  }, { passive: true });
  D.documentElement.addEventListener('pointerleave', () => g.classList.remove('on'));
}

/* ---------- Studio → Motion (store.js calls this with C.motion) ---------- */
function setLevel(m) {
  const lvl = m && m.level;
  if (lvl === 'off') { H.classList.add('rm'); heroes.forEach(h => h.stop()); }
  else if (lvl === 'calm') { H.classList.add('lite'); heroes.forEach(h => h.stop()); }
  // the reveal never waits on motion that is switched off
  if (lvl === 'off') D.querySelectorAll('[data-r]').forEach(el => el.classList.add('in'));
}

function boot() {
  // no GPU means the browser composites in software too: blur and glass cost as much as WebGL would
  if (tier() === 'full' && !force && !gpuOK()) H.classList.add('lite');
  decorate(D); halo(); scrolling();
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();

W.KJFX = { decorate, setLevel, tier };
})();
