/* Kamal Jewellers · the hidden game.
   Tap the hero emblem seven times, quickly, and fx.js loads this file (nobody else pays for it).
   Catch the falling stones in the jewellery box: each one flies up and is strung onto your necklace.
   The gold lotus is worth five; tarnish costs a life. Forty seconds, three lives.
   Canvas 2D, every stone drawn in code (no images). Stores only your best score, in this browser;
   Studio's stats count one tap when the game opens and one with the necklace you made. */
(() => {
  if (window.KJGame) return;
  const D = document, W = window, TAU = Math.PI * 2;
  const ROUND = 40, LIVES = 3;
  const GOLD = ['#FFF6DA', '#F0D592', '#D4AE5E', '#A98035', '#7A5A1E'];
  const STONES = ['ruby', 'emerald', 'sapphire', 'pearl', 'kundan'];
  const RANKS = [[70, 'Bridal set'], [45, 'Kundan set'], [25, 'Festive haar'], [10, 'Party wear'], [0, 'A simple chain']];
  const touch = matchMedia('(hover: none)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mem = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  const track = l => { try { if (W.kjTrack) W.kjTrack('tap', l); } catch (e) {} };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- the stones: each drawn once per size into a small canvas ---------- */
  let dpr = 1;
  const cache = new Map();
  const gold = (g, r) => {
    const l = g.createLinearGradient(-r, -r, r, r);
    l.addColorStop(0, GOLD[0]); l.addColorStop(.35, GOLD[1]); l.addColorStop(.62, GOLD[2]); l.addColorStop(1, GOLD[4]);
    return l;
  };
  const poly = (g, n, r, rot) => {
    g.beginPath();
    for (let i = 0; i < n; i++) { const a = rot + i * TAU / n; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath();
  };
  const rrect = (g, x, y, w, h, r) => {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  };
  // a cut stone in a gold collet, seen from above: octagonal crown, table, facet lines, a glint
  const cut = ([a, b, c]) => (g, r) => {
    g.beginPath(); g.arc(0, 0, r * 1.08, 0, TAU); g.fillStyle = gold(g, r); g.fill();
    const rot = Math.PI / 8;
    poly(g, 8, r * .9, rot);
    const body = g.createLinearGradient(-r, -r, r, r);
    body.addColorStop(0, a); body.addColorStop(.45, b); body.addColorStop(1, c);
    g.fillStyle = body; g.fill();
    poly(g, 8, r * .5, rot);
    const top = g.createRadialGradient(-r * .15, -r * .2, 0, 0, 0, r * .6);
    top.addColorStop(0, a); top.addColorStop(1, b);
    g.fillStyle = top; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = Math.max(.6, r * .05); g.stroke();
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const t = rot + i * Math.PI / 4;
      g.moveTo(Math.cos(t) * r * .9, Math.sin(t) * r * .9); g.lineTo(Math.cos(t) * r * .5, Math.sin(t) * r * .5);
    }
    g.stroke();
    g.beginPath(); g.ellipse(-r * .3, -r * .34, r * .2, r * .11, -.7, 0, TAU); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
  };
  const DRAW = {
    ruby: cut(['#FF8A96', '#C8183A', '#4D0313']),
    emerald: cut(['#8DF2BE', '#14A061', '#03371E']),
    sapphire: cut(['#A9C6FF', '#2A55D0', '#0A1652']),
    pearl(g, r) {
      g.beginPath(); g.arc(0, 0, r, 0, TAU);
      const p = g.createRadialGradient(-r * .35, -r * .4, r * .05, 0, 0, r);
      p.addColorStop(0, '#FFFFFF'); p.addColorStop(.35, '#F6EEE2'); p.addColorStop(.8, '#CDBFAE'); p.addColorStop(1, '#8E8273');
      g.fillStyle = p; g.fill();
      g.beginPath(); g.arc(0, 0, r * .74, .4, 2.1); g.strokeStyle = 'rgba(255,186,206,.32)'; g.lineWidth = r * .14; g.stroke();
    },
    // an uncut polki stone in a gold kundan setting
    kundan(g, r) {
      rrect(g, -r, -r * .86, r * 2, r * 1.72, r * .5); g.fillStyle = gold(g, r); g.fill();
      g.strokeStyle = GOLD[4]; g.lineWidth = Math.max(.6, r * .06); g.stroke();
      rrect(g, -r * .62, -r * .5, r * 1.24, r, r * .3);
      const s = g.createLinearGradient(-r, -r, r, r);
      s.addColorStop(0, '#FFFFFF'); s.addColorStop(.5, '#E6EEF1'); s.addColorStop(1, '#A9BCC4');
      g.fillStyle = s; g.fill();
      g.strokeStyle = 'rgba(110,130,140,.5)'; g.lineWidth = Math.max(.5, r * .045);
      g.beginPath(); g.moveTo(-r * .62, -r * .1); g.lineTo(-r * .1, -r * .5); g.lineTo(r * .3, 0); g.lineTo(r * .62, -r * .25);
      g.moveTo(-r * .1, -r * .5); g.lineTo(-r * .22, r * .5); g.stroke();
    },
    // the KJ lotus on a gold coin: the bonus, and the pendant
    lotus(g, r) {
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = gold(g, r); g.fill();
      g.lineWidth = r * .09; g.strokeStyle = GOLD[3]; g.stroke();
      g.fillStyle = '#2A1D08';
      const petal = (rot, len, wid) => {
        g.save(); g.translate(0, r * .34); g.rotate(rot);
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(wid, -len * .55, 0, -len); g.quadraticCurveTo(-wid, -len * .55, 0, 0); g.fill();
        g.restore();
      };
      petal(0, r * .95, r * .34); petal(-.62, r * .8, r * .3); petal(.62, r * .8, r * .3); petal(-1.22, r * .58, r * .24); petal(1.22, r * .58, r * .24);
      g.beginPath(); g.ellipse(0, r * .44, r * .52, r * .1, 0, 0, TAU); g.fill();
    },
    tarnish(g, r) {
      const k = [1, .82, .97, .78, .93, .86, 1.02, .8, .95, .84];
      g.beginPath();
      k.forEach((m, i) => { const a = i / k.length * TAU; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * m, Math.sin(a) * r * m); });
      g.closePath();
      const t = g.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r);
      t.addColorStop(0, '#9A957C'); t.addColorStop(.55, '#575342'); t.addColorStop(1, '#2A281F');
      g.fillStyle = t; g.fill(); g.strokeStyle = 'rgba(214,204,170,.4)'; g.lineWidth = Math.max(1, r * .07); g.stroke();
      g.fillStyle = 'rgba(110,170,132,.7)';
      [[.3, -.2, .18], [-.35, .3, .14], [.1, .45, .1], [-.15, -.45, .09]].forEach(([x, y, s]) => { g.beginPath(); g.arc(x * r, y * r, s * r, 0, TAU); g.fill(); });
    },
  };
  function sprite(kind, r) {
    r = Math.max(2, Math.round(r * 2) / 2);
    const key = kind + r;
    let cv = cache.get(key);
    if (!cv) {
      const s = Math.ceil(r * 2.5 * dpr);
      cv = D.createElement('canvas'); cv.width = cv.height = s;
      const g = cv.getContext('2d'); g.scale(dpr, dpr); g.translate(s / dpr / 2, s / dpr / 2);
      DRAW[kind](g, r);
      cache.set(key, cv);
    }
    return cv;
  }
  const stamp = (g, kind, x, y, r, rot) => {
    const cv = sprite(kind, r), s = cv.width / dpr;
    if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(cv, -s / 2, -s / 2, s, s); g.restore(); }
    else g.drawImage(cv, x - s / 2, y - s / 2, s, s);
  };
  // the legend and the lives: a sharp still of a stone, drawn outside the size cache
  const icon = kind => { const o = dpr; dpr = 2; const url = sprite(kind, 11).toDataURL(); cache.delete(kind + 11); dpr = o; return url; };

  /* ---------- the dialog ---------- */
  const CSS = `
.kjg{position:fixed;inset:0;margin:auto;width:min(440px,100vw);height:min(780px,100vh);height:min(780px,100dvh);max-width:100vw;max-height:100dvh;padding:0;border:1px solid rgba(240,213,146,.26);border-radius:18px;background:#070605;color:#F4EAD6;overflow:hidden;font-family:Manrope,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
.kjg::backdrop{background:rgba(0,0,0,.8)}
@media(max-width:520px),(max-height:620px){.kjg{width:100vw;height:100vh;height:100dvh;border:0;border-radius:0}}
.kjg-in{display:flex;flex-direction:column;height:100%}
.kjg-bar{display:grid;grid-template-columns:1fr auto 1fr auto;align-items:center;gap:12px;padding:12px 14px;padding-top:max(12px,env(safe-area-inset-top));border-bottom:1px solid rgba(240,213,146,.12)}
.kjg-lives{display:flex;gap:6px}.kjg-lives img{width:20px;height:20px;transition:opacity .3s,filter .3s}.kjg-lives img.lost{opacity:.22;filter:grayscale(1)}
.kjg-score{font:600 22px/1 'Bodoni Moda',serif;color:#F0D592;min-width:3ch;text-align:center}.kjg-score small{font:700 11px/1 Manrope,sans-serif;color:#FFF6DA;margin-left:6px;vertical-align:middle}
.kjg-time{justify-self:end;font:600 14px/1 Manrope,sans-serif;font-variant-numeric:tabular-nums;color:#E8DCC2}.kjg-time.low{color:#FF9A8A}
.kjg-x{width:36px;height:36px;display:grid;place-items:center;border:1px solid rgba(240,213,146,.22);border-radius:10px;background:none;color:#F0D592;cursor:pointer}.kjg-x svg{width:16px;height:16px}
.kjg-stage{position:relative;flex:1;min-height:0;padding-bottom:env(safe-area-inset-bottom);outline:none}
.kjg canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:none}
.kjg-card{position:absolute;left:0;right:0;bottom:0;padding:22px 22px max(22px,env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(7,6,5,0),rgba(7,6,5,.92) 22%,#070605);text-align:center}
.kjg-card[hidden]{display:none}
.kjg-card.mid{top:0;display:flex;flex-direction:column;justify-content:center;background:rgba(7,6,5,.86)}
.kjg-kick{margin:0 0 6px;font:600 12px/1.4 Manrope,sans-serif;letter-spacing:.08em;color:#D4AE5E}
.kjg-card h2{margin:0 0 10px;font:500 clamp(30px,8vw,40px)/1.05 'Bodoni Moda',serif;color:#FFF6DA}
.kjg-card p{margin:0 auto 14px;max-width:32ch;font:400 15px/1.55 Manrope,sans-serif;color:#D9CDB4}
.kjg-legend{display:flex;justify-content:center;gap:18px;margin:0 0 16px;padding:0;list-style:none;font:600 13px/1 Manrope,sans-serif;color:#F4EAD6}
.kjg-legend li{display:flex;align-items:center;gap:6px}.kjg-legend img{width:22px;height:22px}.kjg-legend img+img{margin-left:-8px}
.kjg-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.kjg-b{min-height:46px;padding:0 22px;border-radius:10px;border:1px solid rgba(240,213,146,.35);background:none;color:#F4EAD6;font:600 15px/1 Manrope,sans-serif;cursor:pointer}
.kjg-b.gold{border:0;background:linear-gradient(180deg,#F7E2A6,#D4AE5E);color:#1A1206}
.kjg-b:focus-visible,.kjg-x:focus-visible{outline:2px solid #F0D592;outline-offset:2px}
.kjg-help{margin:12px 0 0!important;font-size:12px!important;color:#9E927C!important}
.kjg-on body *{animation-play-state:paused!important}`;
  const X = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>';

  let dlg, cv, ctx, ui = {}, built = false;
  function build() {
    if (built) return; built = true;
    const st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st);
    dpr = Math.min(W.devicePixelRatio || 1, D.documentElement.classList.contains('lite') ? 1.5 : 2);
    const lotus = icon('lotus');
    dlg = D.createElement('dialog'); dlg.className = 'kjg'; dlg.setAttribute('aria-label', 'String a necklace, a game');
    dlg.innerHTML = `<div class="kjg-in">
  <div class="kjg-bar">
    <span class="kjg-lives" role="img" aria-label="3 lives">${`<img src="${lotus}" alt="">`.repeat(LIVES)}</span>
    <span class="kjg-score">0</span>
    <span class="kjg-time">0:${ROUND}</span>
    <button class="kjg-x" type="button" aria-label="Close the game">${X}</button>
  </div>
  <div class="kjg-stage" tabindex="-1">
    <canvas aria-hidden="true"></canvas>
    <div class="kjg-card mid" data-c="intro">
      <p class="kjg-kick">You found the hidden game</p>
      <h2>String a necklace</h2>
      <p>Catch the falling stones in the box. Each one goes on your necklace.</p>
      <ul class="kjg-legend">
        <li><img src="${icon('ruby')}" alt=""><img src="${icon('pearl')}" alt=""><img src="${icon('emerald')}" alt="">+1</li>
        <li><img src="${lotus}" alt="">+5</li>
        <li><img src="${icon('tarnish')}" alt="">Tarnish: lose a life</li>
      </ul>
      <div class="kjg-btns"><button class="kjg-b gold" type="button" data-go>Start</button></div>
      <p class="kjg-help">${ROUND} seconds, ${LIVES} lives. ${touch ? 'Drag anywhere to move the box.' : 'Move the mouse, or use the arrow keys.'}</p>
    </div>
    <div class="kjg-card mid" data-c="pause" hidden>
      <h2>Paused</h2>
      <div class="kjg-btns"><button class="kjg-b gold" type="button" data-resume>Resume</button></div>
    </div>
    <div class="kjg-card" data-c="over" hidden>
      <p class="kjg-kick" data-rank></p>
      <h2 data-count></h2>
      <p data-line></p>
      <div class="kjg-btns"><button class="kjg-b gold" type="button" data-go>Play again</button><button class="kjg-b" type="button" data-see>See the real pieces</button></div>
    </div>
  </div>
</div>`;
    D.body.appendChild(dlg);
    const q = s => dlg.querySelector(s);
    cv = q('canvas'); ctx = cv.getContext('2d');
    ui = { lives: [...dlg.querySelectorAll('.kjg-lives img')], livesBox: q('.kjg-lives'), score: q('.kjg-score'), time: q('.kjg-time'),
      intro: q('[data-c=intro]'), pause: q('[data-c=pause]'), over: q('[data-c=over]'),
      rank: q('[data-rank]'), count: q('[data-count]'), line: q('[data-line]'), stage: q('.kjg-stage') };
    q('.kjg-x').addEventListener('click', () => close());
    dlg.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', start));
    q('[data-resume]').addEventListener('click', resume);
    q('[data-see]').addEventListener('click', () => close(() => {
      const el = D.getElementById('catalogue') || D.getElementById('collections');
      if (el) el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    }));
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    // drag: a finger moves the box by how far it moves (so the thumb needn't cover it); a mouse leads it
    let drag = null;
    cv.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') { aim = e.offsetX; return; }
      drag = { id: e.pointerId, x: e.clientX, from: aim };
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { aim = e.offsetX; return; }
      if (drag && e.pointerId === drag.id) aim = drag.from + (e.clientX - drag.x) * 1.15;
    });
    const end = e => { if (drag && e.pointerId === drag.id) drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    W.addEventListener('keydown', e => {
      if (!isOpen) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = 1;
      else if (e.key === 'ArrowRight' || e.key === 'd') keys.r = 1;
      else return;
      e.preventDefault();
    });
    W.addEventListener('keyup', e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = 0;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.r = 0;
    });
    D.addEventListener('visibilitychange', () => { if (D.hidden && state === 'play') pause(); });
    W.addEventListener('popstate', () => {
      if (!pushed) return;
      pushed = false;
      if (isOpen) shut();
      // after the browser has put the page back where it was
      const f = after; after = null; if (f) setTimeout(f, 60);
    });
    if (W.ResizeObserver) new ResizeObserver(size).observe(ui.stage); else W.addEventListener('resize', size);
  }

  /* ---------- state ---------- */
  let isOpen = false, pushed = false, after = null, raf = 0, last = 0;
  let state = 'intro', w = 0, h = 0, aim = 0, keys = { l: 0, r: 0 };
  let box = { x: 0, w: 100, h: 36, top: 0, hurt: 0 }, items = [], strung = [], bits = [], floats = [];
  let score = 0, lives = LIVES, time = ROUND, combo = 0, spawnIn = 0, shake = 0, demoIn = 0, best = Number(mem.get('kj_game_best')) || 0;
  let geo = null, geoFrom = null, geoTo = null, geoT = 1, itemR = 16, bg = null;
  const shown = { score: -1, mult: -1, sec: -1, lives: -1 };
  let htmlOverflow = '';

  function size() {
    const r = ui.stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width; h = r.height;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    itemR = clamp(w * .046, 13, 22);
    box.w = clamp(w * .25, 84, 150); box.h = box.w * .36; box.top = h - box.h - Math.max(16, h * .03);
    if (!aim) aim = w / 2;
    box.x = clamp(box.x || w / 2, box.w / 2, w - box.w / 2);
    bg = ctx.createRadialGradient(w / 2, h * .1, 0, w / 2, h * .1, Math.max(w, h));
    bg.addColorStop(0, '#1C150A'); bg.addColorStop(.55, '#0A0806'); bg.addColorStop(1, '#040303');
    geo = state === 'over' || state === 'end' ? endGeo() : topGeo(); geoT = 1;
  }
  const topGeo = () => ({ cx: w / 2, y0: -4, w: w * .92, d: h * .12, rMax: itemR * .62, pend: itemR * 1.05 });
  const endGeo = () => ({ cx: w / 2, y0: h * .05, w: Math.min(w * .86, 470), d: h * .29, rMax: itemR * .95, pend: itemR * 1.6 });
  const mixGeo = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };

  /* ---------- the necklace: a hanging curve, stones strung outward from the lotus pendant ---------- */
  const at = (g, t) => ({ x: g.cx + (t - .5) * g.w, y: g.y0 + g.d * (1 - (2 * t - 1) ** 2) });
  function lengths(g) {
    const L = [0]; let p = at(g, 0);
    for (let i = 1; i <= 48; i++) { const q = at(g, i / 48); L.push(L[i - 1] + Math.hypot(q.x - p.x, q.y - p.y)); p = q; }
    return L;
  }
  function tAt(L, s) {
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] < s) lo = m; else hi = m; }
    const f = (s - L[lo]) / ((L[hi] - L[lo]) || 1);
    return (lo + clamp(f, 0, 1)) / (L.length - 1);
  }
  function necklace(g, dt) {
    const L = lengths(g), len = L[L.length - 1], n = strung.length;
    const r = clamp(len * .46 / (Math.ceil(n / 2) * 2.1 + 1.6), 3, g.rMax), step = r * 2.1, gap = Math.max(step * .8, g.pend * .5);
    // the chain
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) { const p = at(g, i / 48); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    ctx.lineWidth = 2.4; ctx.strokeStyle = GOLD[3]; ctx.stroke();
    ctx.setLineDash([2.5, 2.5]); ctx.lineWidth = 1.3; ctx.strokeStyle = GOLD[1]; ctx.stroke(); ctx.setLineDash([]);
    // the pendant, hanging from the lowest point
    const c = at(g, .5), py = c.y + g.pend * 1.15;
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, py - g.pend); ctx.lineWidth = 2; ctx.strokeStyle = GOLD[2]; ctx.stroke();
    stamp(ctx, 'lotus', c.x, py, g.pend);
    const k = 1 - Math.exp(-dt * 9);
    for (let j = 0; j < n; j++) {
      const side = j % 2 ? -1 : 1, s = clamp(len / 2 + side * (gap + Math.floor(j / 2) * step), r, len - r);
      const p = at(g, tAt(L, s)), o = strung[j];
      o.x += (p.x - o.x) * k; o.y += (p.y - o.y) * k; o.r += (r - o.r) * k;
      stamp(ctx, o.kind, o.x, o.y, o.r);
    }
  }

  /* ---------- the box ---------- */
  function drawBox() {
    const { x, w: bw, h: bh, top } = box, l = x - bw / 2, hurt = box.hurt > 0;
    ctx.save(); ctx.translate(l, top);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bw, 0); ctx.lineTo(bw * .95, bh); ctx.lineTo(bw * .05, bh); ctx.closePath();
    const body = ctx.createLinearGradient(0, 0, 0, bh);
    body.addColorStop(0, hurt ? '#55544C' : '#64142A'); body.addColorStop(1, hurt ? '#1C1C19' : '#1E0509');
    ctx.fillStyle = body; ctx.fill();
    const band = ctx.createLinearGradient(0, 0, bw, 0);
    band.addColorStop(0, GOLD[4]); band.addColorStop(.3, GOLD[1]); band.addColorStop(.5, GOLD[0]); band.addColorStop(.7, GOLD[2]); band.addColorStop(1, GOLD[4]);
    ctx.fillStyle = band;
    ctx.fillRect(bw * .03, bh * .62, bw * .94, Math.max(2, bh * .07));
    rrect(ctx, bw * .44, bh * .32, bw * .12, bh * .34, 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bw / 2, 0, bw / 2, bh * .26, 0, 0, TAU);
    ctx.fillStyle = hurt ? '#22221E' : '#2E0611'; ctx.fill();
    ctx.lineWidth = Math.max(2.5, bw * .035); ctx.strokeStyle = band; ctx.stroke();
    ctx.restore();
  }

  /* ---------- play ---------- */
  function reset() {
    items = []; strung = []; bits = []; floats = [];
    score = 0; lives = LIVES; time = ROUND; combo = 0; spawnIn = .6; shake = 0; box.hurt = 0;
    geo = topGeo(); geoT = 1;
  }
  function card(name) { for (const k of ['intro', 'pause', 'over']) ui[k].hidden = k !== name; }
  function start() {
    reset(); state = 'play'; card(null); aim = w / 2; box.x = w / 2;
    ui.stage.focus({ preventScroll: true });   // the card's button is gone; the arrow keys still work
    kick();
  }
  function pause() { state = 'pause'; card('pause'); ui.pause.querySelector('button').focus(); }
  function resume() { state = 'play'; card(null); last = 0; kick(); }
  function spawn(p) {
    const r = itemR * (.9 + Math.random() * .2);
    const roll = Math.random(), bad = .12 + .2 * p;
    const kind = roll < bad ? 'tarnish' : roll < bad + .045 ? 'lotus' : STONES[Math.floor(Math.random() * STONES.length)];
    items.push({ kind, r, x: r + 8 + Math.random() * (w - 2 * r - 16), y: -r, vy: h * (.3 + .34 * p) * (.88 + Math.random() * .28),
      ph: Math.random() * TAU, sway: (Math.random() - .5) * 18, rot: Math.random() * TAU, spin: (Math.random() - .5) * 2.4 });
  }
  function burst(x, y, colour, n) {
    if (still) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = 60 + Math.random() * 140;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: .45 + Math.random() * .3, c: colour, s: 1.5 + Math.random() * 2 });
    }
  }
  function float(x, y, text, c) { floats.push({ x, y, text, c, life: 0 }); }
  function caught(o) {
    if (state !== 'play') return;
    if (o.kind === 'tarnish') {
      lives--; combo = 0; box.hurt = .45; shake = still ? 0 : .3;
      burst(o.x, box.top, '#7A786A', 14); float(o.x, box.top - 18, 'Tarnished', '#B9B4A0');
      try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {}
      if (lives <= 0) over();
      return;
    }
    const mult = 1 + Math.min(2, Math.floor(combo / 6)), pts = o.kind === 'lotus' ? 5 * mult : mult;
    combo++; score += pts;
    strung.push({ kind: o.kind, x: o.x, y: box.top, r: o.r });
    burst(o.x, box.top, o.kind === 'lotus' ? GOLD[0] : GOLD[1], o.kind === 'lotus' ? 18 : 9);
    float(o.x, box.top - 16, '+' + pts, o.kind === 'lotus' ? GOLD[0] : GOLD[1]);
  }
  function over() {
    state = 'end';
    const newBest = score > best; if (newBest) { best = score; mem.set('kj_game_best', String(best)); }
    const rank = RANKS.find(([min]) => score >= min)[1];
    items = items.filter(o => o.kind !== 'tarnish');
    geoFrom = geo; geoTo = endGeo(); geoT = 0;
    ui.rank.textContent = rank;
    ui.count.textContent = strung.length === 1 ? '1 stone' : strung.length + ' stones';
    ui.line.textContent = `Score ${score}. ${newBest ? 'A new best!' : 'Best ' + best + '.'}`;
    track('game:' + rank);
    setTimeout(() => { if (state === 'end') { state = 'over'; card('over'); ui.over.querySelector('[data-go]').focus(); } }, 900);
  }
  function hud() {
    const mult = state === 'play' ? 1 + Math.min(2, Math.floor(combo / 6)) : 1, sec = Math.ceil(time);
    if (shown.score !== score || shown.mult !== mult) {
      ui.score.innerHTML = score + (mult > 1 ? `<small>×${mult}</small>` : '');
      shown.score = score; shown.mult = mult;
    }
    if (shown.sec !== sec) { ui.time.textContent = '0:' + String(sec).padStart(2, '0'); ui.time.classList.toggle('low', sec <= 10 && state === 'play'); shown.sec = sec; }
    if (shown.lives !== lives) {
      ui.lives.forEach((im, i) => im.classList.toggle('lost', i >= lives));
      ui.livesBox.setAttribute('aria-label', lives + (lives === 1 ? ' life' : ' lives')); shown.lives = lives;
    }
  }

  function frame(now) {
    raf = 0;
    if (!isOpen || D.hidden) { last = 0; return; }
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    if (!w) { size(); if (!w) { kick(); return; } }
    const playing = state === 'play';
    // the box
    if (keys.l || keys.r) aim += (keys.r - keys.l) * w * 1.25 * dt;
    aim = clamp(aim, box.w / 2, w - box.w / 2);
    if (playing || state === 'intro') box.x += (aim - box.x) * (1 - Math.exp(-dt * 20));
    box.hurt = Math.max(0, box.hurt - dt);
    if (playing) {
      time -= dt;
      const p = clamp(1 - time / ROUND, 0, 1);
      spawnIn -= dt;
      if (spawnIn <= 0) { spawn(p); spawnIn = (.78 - .4 * p) * (.75 + Math.random() * .5); }
      if (time <= 0) { time = 0; over(); }
    } else if (state === 'intro' && !still) {
      // a few stones drift past behind the card
      demoIn -= dt;
      if (demoIn <= 0) { spawn(0); const o = items[items.length - 1]; if (o.kind === 'tarnish') o.kind = 'pearl'; o.vy *= .45; demoIn = 1.1; }
    }
    // falling stones
    const lip = box.top;
    for (let i = items.length - 1; i >= 0; i--) {
      const o = items[i], py = o.y;
      o.y += o.vy * dt; o.ph += dt * 2.2; o.x += Math.cos(o.ph) * o.sway * dt; o.rot += o.spin * dt;
      if (state === 'play' && py < lip && o.y >= lip && Math.abs(o.x - box.x) <= box.w / 2 - o.r * .15) { items.splice(i, 1); caught(o); continue; }
      if (o.y - o.r > h) { items.splice(i, 1); if (state === 'play' && o.kind !== 'tarnish') combo = 0; }
    }
    // the end: the necklace comes down to the middle, larger
    if (geoT < 1) { geoT = Math.min(1, geoT + dt / .9); const e = 1 - (1 - geoT) ** 3; geo = mixGeo(geoFrom, geoTo, e); }
    shake = Math.max(0, shake - dt);
    // draw
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    if (shake) ctx.translate((Math.random() - .5) * 8 * shake / .3, (Math.random() - .5) * 8 * shake / .3);
    necklace(geo, dt);
    for (const o of items) stamp(ctx, o.kind, o.x, o.y, o.r, o.kind === 'pearl' ? 0 : o.rot);
    if (state !== 'over' && state !== 'end') drawBox();
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.life += dt; if (b.life >= b.max) { bits.splice(i, 1); continue; }
      b.vy += 380 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      ctx.globalAlpha = 1 - b.life / b.max; ctx.fillStyle = b.c; ctx.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = '700 15px Manrope, sans-serif';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.life += dt; if (f.life > .8) { floats.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - f.life / .8; ctx.fillStyle = f.c; ctx.fillText(f.text, f.x, f.y - f.life * 40);
    }
    ctx.globalAlpha = 1;
    hud();
    if (state !== 'pause') kick();
  }
  const kick = () => { if (!raf && isOpen) raf = requestAnimationFrame(frame); };

  /* ---------- open and close (the phone's back button closes it too) ---------- */
  function open() {
    build();
    if (isOpen) return;
    isOpen = true; state = 'intro'; reset(); card('intro'); items = []; demoIn = 0;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    htmlOverflow = D.documentElement.style.overflow; D.documentElement.style.overflow = 'hidden';
    D.documentElement.classList.add('kjg-on'); W.KJGameOpen = true;
    W.dispatchEvent(new CustomEvent('kj:game', { detail: true }));   // fx.js holds the hero's loops
    try { history.pushState({ kjg: 1 }, ''); pushed = true; } catch (e) {}
    w = 0; size(); last = 0; kick();
    ui.intro.querySelector('[data-go]').focus();
    track('game:open');
  }
  function shut() {
    isOpen = false; cancelAnimationFrame(raf); raf = 0; keys = { l: 0, r: 0 };
    if (dlg.open) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    D.documentElement.style.overflow = htmlOverflow; W.KJGameOpen = false;
    D.documentElement.classList.remove('kjg-on');
    W.dispatchEvent(new CustomEvent('kj:game', { detail: false }));
  }
  function close(then) {
    if (!isOpen) return;
    shut();
    if (pushed) { after = then || null; history.back(); } else if (then) then();
  }

  W.KJGame = { open, close };
})();
