/* ==========================================================================
   KJFX · the black & gold motion layer for the public pages (Studio never loads it)

   What it does
     · Hero: a ribbon of molten gold satin drawn in WebGL, on devices that can afford it, with a sheen
       that slides along it. Everyone else gets the CSS version in home.css (.blob / .silk: transform-only loops).
     · Sunlight over the hero ([data-sun]): a beam from the top right with dust drifting through it, lit
       where the light catches it; the emblem's rim flares as it turns. The pointer or a finger stirs the
       dust, a tap scatters it, scrolling pushes it. One still frame with reduced motion, without a real
       GPU, on Studio → Motion: Calm/Off, or if it runs slow.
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
  // a sheen sliding down the sash every 22 s, brightest on the folds, like light run along silk
  float u=p.x*.89+p.y*.45, sw=fract(t*.045)*3.2-1.6;
  col+=vec3(1.,.9,.7)*exp(-pow((u-sw)*7.,2.))*(.4+s*2.)*.6;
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
  art.kjSpin = () => coin.state();       // where the coin is turned to: sunlight() flares its rim from it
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
        art.kjSpin = () => coin.state();
      };
      // the hand-over: the medallion copies the coin every frame until it is drawn and no finger is
      // on the coin, then the coin stops and fades, so the turn carries on without a jump
      const takeOver = () => {
        if (coin.dragging()) { setTimeout(takeOver, 120); return; }
        handed = true; art.classList.add('live'); sec.classList.add('l3d');
        if (m && m.state) art.kjSpin = () => m.state();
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

/* ---------- sunlight: a beam from the top right, and dust drifting through it ----------
   One Canvas 2D layer over the satin and the emblem, under the words. The sun is far away, so its rays
   run side by side: a soft band with brighter shafts and darker gaps, drawn once in the beam's own frame
   and laid across the hero twice, each copy breathing and leaning toward the pointer on its own, which
   makes the shafts shimmer. Dust drifts through it, shows only where the light catches it, fades in and
   out, and now and then a speck turns and glints; the nearest specks are soft out-of-focus discs. The
   emblem's rim flares where it faces the light as the coin turns. A finger or the pointer stirs the dust
   like a hand through sunlight, a tap scatters it, scrolling pushes it, and tilting an Android phone leans
   the beam (no permission prompt there; iPhones skip the tilt). Reduced motion, or no real GPU: one still
   frame. Fewer specks at 30 fps on .lite; held while the game is open; asleep off-screen. */
const TAU = Math.PI * 2;
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = r => (r() + r() + r() - 1.5) / .5;     // roughly normal, within ±3
function sunlight(sec) {
  if (sec.dataset.sunOn) return; sec.dataset.sunOn = '1';
  let still = tier() === 'rm' || (!force && !gpuOK());
  const cv = D.createElement('canvas'); cv.className = 'hero-light'; cv.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d'); if (!g) return;
  const fxEl = sec.querySelector('.fx'); sec.insertBefore(cv, fxEl ? fxEl.nextSibling : sec.firstChild);
  const art = sec.querySelector('.hero-art');
  const SUN = '255,226,170';
  let lite = tier() !== 'full', w = 0, h = 0, dpr = 1;
  // the beam: a pivot far up it (off-screen), its direction, half-width, and where it enters and leaves
  let P = { x: 0, y: 0 }, axis = 0, Wb = 1, aIn = 0, aOut = 1, texA = null, texB = null;
  let motes = [], lean = 0, gust = 0;

  const sprite = (s, paint) => { const c = D.createElement('canvas'); c.width = c.height = s; paint(c.getContext('2d'), s / 2); return c; };
  const DOT = sprite(32, (b, r) => {
    const gr = b.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(255,250,236,1)'); gr.addColorStop(.22, 'rgba(255,232,186,.8)'); gr.addColorStop(.55, 'rgba(255,210,140,.16)'); gr.addColorStop(1, 'rgba(255,210,140,0)');
    b.fillStyle = gr; b.fillRect(0, 0, 2 * r, 2 * r);
  });
  // out of focus: an even disc, a little brighter at its rim, as a lens draws a near speck
  const BOKEH = sprite(64, (b, r) => {
    const gr = b.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(255,228,180,.42)'); gr.addColorStop(.74, 'rgba(255,228,180,.48)'); gr.addColorStop(.88, 'rgba(255,240,210,.72)'); gr.addColorStop(1, 'rgba(255,240,210,0)');
    b.fillStyle = gr; b.beginPath(); b.arc(r, r, r, 0, TAU); b.fill();
  });
  // a glint: a hot core and two thin rays, the level one longer
  const STAR = sprite(128, (b, r) => {
    b.globalCompositeOperation = 'lighter';
    const core = b.createRadialGradient(r, r, 0, r, r, r * .32);
    core.addColorStop(0, 'rgba(255,255,250,1)'); core.addColorStop(.28, 'rgba(255,240,206,.6)'); core.addColorStop(1, 'rgba(255,218,156,0)');
    b.fillStyle = core; b.fillRect(0, 0, 2 * r, 2 * r);
    const ray = (level, len, thick, a) => {
      const gr = level ? b.createLinearGradient(r - len, 0, r + len, 0) : b.createLinearGradient(0, r - len, 0, r + len);
      gr.addColorStop(0, 'rgba(255,228,176,0)'); gr.addColorStop(.5, `rgba(255,252,240,${a})`); gr.addColorStop(1, 'rgba(255,228,176,0)');
      b.fillStyle = gr;
      if (level) b.fillRect(r - len, r - thick / 2, 2 * len, thick); else b.fillRect(r - thick / 2, r - len, thick, 2 * len);
    };
    ray(true, r, 2.4, .95); ray(true, r * .5, 7, .35); ray(false, r * .55, 2, .8);
  });
  // where the light comes in: a warm haze
  const GLOW = sprite(128, (b, r) => {
    const gr = b.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, `rgba(${SUN},.5)`); gr.addColorStop(.35, `rgba(${SUN},.18)`); gr.addColorStop(1, `rgba(${SUN},0)`);
    b.fillStyle = gr; b.fillRect(0, 0, 2 * r, 2 * r);
  });

  /* the beam, in its own frame: x runs down the beam (a few hundred pixels, stretched: nothing in it changes
     along its length but the fade), y across it at full size so the shafts stay crisp */
  function beamTex(seed) {
    const TW = 256, TH = Math.ceil(Wb * 3), m = TH / 2, c = D.createElement('canvas');
    c.width = TW; c.height = TH;
    const b = c.getContext('2d'), rnd = mulberry(seed);
    const band = (y, half, a, profile) => {               // a soft stripe across the beam
      const gr = b.createLinearGradient(0, y - half, 0, y + half);
      profile.forEach(([s, k]) => gr.addColorStop(s, `rgba(${SUN},${a * k})`));
      b.fillStyle = gr; b.fillRect(0, y - half, TW, 2 * half);
    };
    const SOFT = [[0, 0], [.2, .1], [.35, .45], [.5, 1], [.65, .45], [.8, .1], [1, 0]];
    b.globalCompositeOperation = 'lighter';
    band(m, Wb * 1.4, .13, SOFT);                        // the body of the light
    band(m, Wb * .55, .07, SOFT);                        // its brighter heart
    for (let i = 0; i < 26; i++) {                       // shafts
      const y = m + gauss(rnd) * Wb * .38, half = 1 + rnd() * rnd() * 16;
      band(y, half, (.03 + rnd() * .09) * Math.exp(-(((y - m) / (Wb * .75)) ** 2)), SOFT);
    }
    b.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) {                        // and the gaps between them
      const y = m + gauss(rnd) * Wb * .4, half = 3 + rnd() * 14;
      band(y, half, .25 + rnd() * .35, SOFT);
    }
    // bright where it comes in, thinning as it goes, gone by the far side
    b.globalCompositeOperation = 'destination-in';
    const len = aOut - aIn + 160, fade = b.createLinearGradient(0, 0, TW, 0);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(80 / len, 'rgba(0,0,0,1)');
    fade.addColorStop(.5, 'rgba(0,0,0,.5)'); fade.addColorStop(.82, 'rgba(0,0,0,.2)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = fade; b.fillRect(0, 0, TW, TH);
    return c;
  }
  // a point in the beam's frame: how far down it, and how far across
  const frameOf = (x, y, rot) => { const dx = x - P.x, dy = y - P.y, c = Math.cos(axis + rot), s = Math.sin(axis + rot); return [dx * c + dy * s, dy * c - dx * s]; };
  // how much light falls on a point (matches the drawn beam closely enough)
  const lit = (x, y, rot) => {
    const [a, c] = frameOf(x, y, rot), k = (a - aIn) / (aOut - aIn);
    if (k > 1) return 0;
    return Math.exp(-((c / (Wb * .62)) ** 2)) * (k < 0 ? 1 : (1 - k) * (.45 + .55 * (1 - k)));
  };

  function spawn(p, fresh) {
    const k = Math.random();
    p.z = k < .6 ? Math.random() * .4 : k < .91 ? .4 + Math.random() * .4 : .8 + Math.random() * .2;
    p.r = p.z < .4 ? .5 + Math.random() * .8 : p.z < .8 ? 1.1 + Math.random() * 1.3 : 7 + Math.random() * 15;
    p.sp = p.z < .4 ? .45 : p.z < .8 ? 1 : 1.7;
    p.x = Math.random() * w; p.y = Math.random() * h;
    if (Math.random() < .62) {                           // most where the light can find them
      const a = aIn + Math.random() ** 1.4 * (aOut - aIn) * .9, c = gauss(Math.random) * Wb * .5;
      const cs = Math.cos(axis), sn = Math.sin(axis), x = P.x + a * cs - c * sn, y = P.y + a * sn + c * cs;
      if (x > -20 && x < w + 20 && y > -20 && y < h + 20) { p.x = x; p.y = y; }
    }
    p.vx = 0; p.vy = 0; p.ph = Math.random() * TAU; p.rate = .25 + Math.random() * .6; p.flash = 0;
    p.glints = p.z >= .4 && p.z < .8;
    p.life = 7 + Math.random() * 13; p.age = fresh ? Math.random() * p.life : 0;
    return p;
  }
  let lw = 0, lh = 0, E = { x: 0, y: 0 }, navBot = 0;
  function layout() {
    const r = sec.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width; h = r.height;
    dpr = Math.min(W.devicePixelRatio || 1, lite ? 1 : 1.5);
    // the nav floats over the hero (fixed, clear at the top of the page): no specks behind its words
    const nav = D.querySelector('.nav'), nr = nav && getComputedStyle(nav).position === 'fixed' && nav.getBoundingClientRect();
    navBot = nr && nr.height ? nr.bottom : 0;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    // through the emblem, from high on the right: steeper on a phone, where the emblem sits up top
    let tx = w * .62, ty = h * .45;
    if (art) { const a = art.getBoundingClientRect(); if (a.width) { tx = a.left - r.left + a.width * .42; ty = a.top - r.top + a.height * .52; } }
    const diag = Math.hypot(w, h);
    axis = w > h ? 2.2 : 2.02;
    P = { x: tx - Math.cos(axis) * diag * 1.6, y: ty - Math.sin(axis) * diag * 1.6 };
    Wb = Math.max(100, Math.min(300, Math.min(w, h) * (w > h ? .27 : .4)));
    const ends = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => frameOf(x, y, 0)[0]);
    aIn = Math.min(...ends); aOut = Math.max(...ends);
    E = { x: P.x + Math.cos(axis) * (aIn + Wb * .3), y: P.y + Math.sin(axis) * (aIn + Wb * .3) };
    texA = beamTex(7); texB = lite ? null : beamTex(29);
    const n = Math.round(Math.max(70, Math.min(240, w * h / 2600)) * (lite ? .45 : 1));
    if (lw) motes.forEach(p => { p.x *= w / lw; p.y *= h / lh; });
    while (motes.length < n) motes.push(spawn({}, true));
    if (motes.length > n) motes.length = n;
    motes.sort((a, b) => a.z - b.z);
    lw = w; lh = h;
  }

  /* the hand in the light */
  const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0, on: 0 };
  const moveTo = (cx, cy) => {
    if (still) return;
    const r = sec.getBoundingClientRect(), x = cx - r.left, y = cy - r.top, now = performance.now();
    if (ptr.t && now - ptr.t < 120 && now > ptr.t) {
      const k = 1000 / Math.max(8, now - ptr.t);
      ptr.vx += ((x - ptr.x) * k - ptr.vx) * .5; ptr.vy += ((y - ptr.y) * k - ptr.vy) * .5;
    }
    ptr.x = x; ptr.y = y; ptr.t = now; ptr.on = 1; wake();
  };
  const reachR = () => Math.max(90, Math.min(200, Math.min(w, h) * .3));
  function scatter() {
    const R = reachR() * 1.25;
    for (const p of motes) {
      const dx = p.x - ptr.x, dy = p.y - ptr.y, d = Math.hypot(dx, dy) || 1;
      if (d > R) continue;
      const f = (1 - d / R) ** 2;
      p.vx += dx / d * 340 * f * p.sp; p.vy += dy / d * 340 * f * p.sp;
      if (p.z < .8) p.flash = Math.max(p.flash, f * 1.2);
    }
  }
  const tilt = { x: 0, y: 0, b0: null };
  if (!still) {
    // touch: touchmove keeps coming while the page scrolls; pointer events stop at the first scroll
    sec.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') moveTo(e.clientX, e.clientY); }, { passive: true });
    sec.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) moveTo(t.clientX, t.clientY); }, { passive: true });
    sec.addEventListener('pointerdown', e => { if (still) return; ptr.t = 0; moveTo(e.clientX, e.clientY); scatter(); }, { passive: true });
    let lastY = W.scrollY;
    W.addEventListener('scroll', () => { const y = W.scrollY; if (visible) gust += y - lastY; lastY = y; }, { passive: true });
    if (!fine && W.DeviceOrientationEvent && typeof W.DeviceOrientationEvent.requestPermission !== 'function') {
      W.addEventListener('deviceorientation', e => {
        if (e.gamma == null || e.beta == null || !visible) return;
        if (tilt.b0 == null) tilt.b0 = e.beta;
        tilt.b0 += (e.beta - tilt.b0) * .004;           // drifts back to however the phone is held
        tilt.x += (Math.max(-1, Math.min(1, e.gamma / 25)) - tilt.x) * .08;
        tilt.y += (Math.max(-1, Math.min(1, (e.beta - tilt.b0) / 25)) - tilt.y) * .08;
      }, { passive: true });
    }
  }

  /* the emblem's rim: 32 points round the bevel, lit where they face halfway between the light and us */
  const RIM = .44, Lv = { x: .5, y: .65, z: .6 };
  function rim(rot, sr) {
    if (!art || !art.kjSpin) return;
    const st = art.kjSpin(); if (!st) return;
    const a = art.getBoundingClientRect(); if (!a.width) return;
    const cx = a.left - sr.left + a.width / 2, cy = a.top - sr.top + a.height / 2, R = a.width * RIM;
    // from the sun, or toward the pointer while it is about (as the coin's own light does)
    const L = lightAt(art), ux = Math.cos(axis + rot), uy = Math.sin(axis + rot);
    const want = L.active ? { x: Math.max(-1.6, Math.min(1.6, L.x)) * .7, y: Math.max(-1.6, Math.min(1.6, L.y)) * .7, z: .75 } : { x: -ux * .8 + tilt.x * .3, y: uy * .8, z: .6 };
    Lv.x += (want.x - Lv.x) * .12; Lv.y += (want.y - Lv.y) * .12; Lv.z += (want.z - Lv.z) * .12;
    const ll = Math.hypot(Lv.x, Lv.y, Lv.z), hx = Lv.x / ll, hy = Lv.y / ll, hz = Lv.z / ll + 1, hl = Math.hypot(hx, hy, hz);
    const t = st.rot || 0, ct = Math.cos(t), stt = Math.sin(t), face = ct >= 0 ? 1 : -1;
    let s1 = 0, s2 = 0, i1 = -1, i2 = -1;
    for (let i = 0; i < 32; i++) {
      const th = i / 32 * TAU, c = Math.cos(th), s = Math.sin(th);
      const nx = .62 * c * ct + .78 * stt * face, ny = .62 * s, nz = -.62 * c * stt + .78 * ct * face;
      const v = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl) ** 40;
      if (v > s1) { if (i1 >= 0 && Math.abs(i - i1) > 3) { s2 = s1; i2 = i1; } s1 = v; i1 = i; }
      else if (v > s2 && Math.abs(i - i1) > 3) { s2 = v; i2 = i; }
    }
    for (const [v, i] of [[s1, i1], [s2 * .7, i2]]) {
      if (i < 0 || v < .12) continue;
      const th = i / 32 * TAU, x = cx + R * Math.cos(th) * ct, y = cy - R * Math.sin(th);
      const size = R * (.28 + .5 * v) * (1 + .3 * ptr.on);
      g.globalAlpha = Math.min(1, v * (.85 + .3 * ptr.on));
      g.drawImage(STAR, x - size, y - size, size * 2, size * 2);
    }
  }

  let raf = 0, last = 0, visible = true, warm = 0;
  const t0 = performance.now();
  // too slow: fewer specks at 30 fps first, then one still frame
  const check = force !== 'gl' && !still ? watch(40, () => { if (lite) freeze(); else { lite = true; layout(); } }) : null;
  function frame(now) {
    raf = 0;
    if (!visible || D.hidden || held) { last = 0; return; }
    if (!still) raf = requestAnimationFrame(frame);
    if (lite && last && now - last < 30) return;
    if (last && check) check(now, now - last);
    const dt = still ? 0 : last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    if (!lite && tier() !== 'full') { lite = true; layout(); }
    if (!w) { layout(); if (!w) return; }
    const t = (now - t0) / 1000, sr = sec.getBoundingClientRect();
    // the beam leans toward the hand (and the phone's tilt), and breathes; rot is radians about the far pivot
    ptr.on = Math.max(0, ptr.on - dt * .45);
    const decay = Math.exp(-dt * 5); ptr.vx *= decay; ptr.vy *= decay;
    const want = ptr.on ? (ptr.x / w - .6) * -.05 * Math.min(1, ptr.on * 2) : 0;
    lean += (want + tilt.x * .025 - lean) * (1 - Math.exp(-dt * 2));
    const rotA = lean + .006 * Math.sin(t * .07), rotB = lean - .005 * Math.sin(t * .05 + 1);
    const B = .85 + .25 * ptr.on;
    // the dust
    const R = reachR(), R2 = R * R, stir = Math.abs(ptr.vx) + Math.abs(ptr.vy) > 6, damp = Math.exp(-dt * 1.5);
    const pull = Math.min(1, dt * 6), push = gust * .3; gust = 0;
    for (const p of motes) {
      p.age += dt; if (p.age > p.life) spawn(p);
      const fx = 7 * Math.sin(p.y * .011 + t * .21 + p.ph) + 4 * Math.sin((p.x + p.y) * .006 - t * .13);
      const fy = -5 + 5 * Math.cos(p.x * .009 - t * .17 + p.ph * .5);
      if (stir) {
        const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / R) ** 2 * (.5 + p.z * .7);
          p.vx += (ptr.vx * .7 - p.vx) * f * pull + dx / d * 90 * f * dt;
          p.vy += (ptr.vy * .7 - p.vy) * f * pull + dy / d * 90 * f * dt;
        }
      }
      p.vx = Math.max(-900, Math.min(900, p.vx * damp + tilt.x * 26 * p.sp * dt));
      p.vy = Math.max(-900, Math.min(900, p.vy * damp + tilt.y * 18 * p.sp * dt));
      p.x += (fx * p.sp + p.vx) * dt; p.y += (fy * p.sp + p.vy) * dt - push * p.z;
      if (p.x < -40) p.x += w + 80; else if (p.x > w + 40) p.x -= w + 80;
      if (p.y < -40) p.y += h + 80; else if (p.y > h + 40) p.y -= h + 80;
      p.flash = Math.max(0, p.flash - dt * 1.4);
    }
    // draw
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const beam = (tex, rot, a) => {
      if (!tex) return;
      g.save(); g.translate(P.x, P.y); g.rotate(axis + rot); g.globalAlpha = a;
      g.drawImage(tex, aIn - 80, -Wb * 1.5, aOut - aIn + 160, Wb * 3); g.restore();
    };
    beam(texA, rotA, (.7 + .3 * Math.sin(t * .23)) * B * (texB ? .6 : 1));
    beam(texB, rotB, (.7 + .3 * Math.sin(t * .17 + 2.1)) * B * .6);
    const gs = Math.min(w, h) * .75, navB = navBot - sr.top; g.globalAlpha = .55 * B;
    g.drawImage(GLOW, E.x - gs, E.y - gs, gs * 2, gs * 2);
    for (const p of motes) {
      const L = lit(p.x, p.y, rotA), env = Math.max(0, Math.min(1, p.age / 1.8, (p.life - p.age) / 1.8, (p.y - navB) / 70));
      let a = p.z >= .8 ? .012 + L * .2 : (p.z < .4 ? .04 : .05) + L * (p.z < .4 ? .6 : 1);
      let gl = p.flash;
      if (p.glints) { const s = Math.sin(t * p.rate + p.ph); if (s > .94) gl = Math.max(gl, ((s - .94) / .06) ** 2 * L * 1.3); }
      gl *= env; a = Math.min(1, a * env + gl * .7);
      if (a < .012) continue;
      g.globalAlpha = a;
      const s = p.z >= .8 ? p.r * 2 : p.r * 5;
      g.drawImage(p.z >= .8 ? BOKEH : DOT, p.x - s / 2, p.y - s / 2, s, s);
      if (gl > .12) { const ss = (6 + p.r * 5) * Math.min(1, gl); g.globalAlpha = Math.min(1, gl); g.drawImage(STAR, p.x - ss, p.y - ss, ss * 2, ss * 2); }
    }
    if (!still) rim(rotA, sr);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (!warm++) cv.classList.add('on');
  }
  const wake = () => { if (!raf && visible && !D.hidden && !held) { last = 0; raf = requestAnimationFrame(frame); } };
  const io = W.IntersectionObserver ? new IntersectionObserver(([en]) => { visible = en.isIntersecting; wake(); }) : null; if (io) io.observe(sec);
  let rT = 0;
  const ro = W.ResizeObserver ? new ResizeObserver(() => { clearTimeout(rT); rT = setTimeout(() => { layout(); if (still) wake(); }, 120); }) : null; if (ro) ro.observe(sec);
  // Studio's calm/off, or the emblem finding the device slow: keep the light, stop the motion
  const freeze = () => { if (still) return; still = true; cancelAnimationFrame(raf); raf = 0; wake(); };
  heroes.push({ stop: freeze }); wakes.push(wake);
  layout(); wake();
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
  root.querySelectorAll('.hero[data-sun]').forEach(sunlight);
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
