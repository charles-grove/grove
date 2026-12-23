import '@fontsource-variable/mona-sans/standard.css';
import '@fontsource-variable/source-serif-4/opsz-italic.css';
import './style.css';
import './desktop-text.css';
import tiles from './tiles.json';
import { living } from './living.js';

const still = matchMedia('(prefers-reduced-motion:reduce)').matches || location.search.includes('still');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const onView = (el, fn) => new IntersectionObserver(([e]) => fn(e.isIntersecting)).observe(el);

/* The wide layout needs a longer strip on the "94%" card: repeat some of its own columns. */
if (innerWidth >= 1200) {
  const s = tiles.strip, n = s.x.length - 1, rows = s.y.length - 1, add = 11, out = [];
  for (let r = 0; r < rows; r++) { const row = s.cells.slice(r * n, r * n + n - 1); out.push(...row, ...row.slice(12, 12 + add)); }
  s.x.pop(); for (let i = 0, w = 27.6; i < add; i++) s.x.push(s.x.at(-1) + w); s.cells = out;
}

/* ---------- Mosaic: every tile is data, drawn on canvas ---------- */
class Mosaic {
  constructor(cv, data = tiles[cv.dataset.m]) {
    this.cv = cv; this.d = data; this.c = cv.getContext('2d');
    this.cols = this.d.x.length - 1;
    this.live = new Map(); this.on = false; this.pass = -1;
    this.filled = this.d.cells.map((v, i) => v ? i : -1).filter(i => i >= 0);
    this.phase = this.filled.map(i => [i, this.wavePos(i)]).sort((a, b) => a[1] - b[1]);
    new ResizeObserver(() => this.size()).observe(cv);
    if (still) return;
    onView(cv, v => { this.on = v; if (v) this.loop(); });
    cv.parentElement.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(); this.poke((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
  }
  /* Where each tile sits in the repeating wave, 0..1. Each mosaic has its own direction. */
  wavePos(i) {
    const n = this.d.y.length - 1, c = (i % this.cols + .5) / this.cols, r = ((i / this.cols | 0) + .5) / n, j = Math.random() * .035;
    switch (this.cv.dataset.m) {
      case 'frame': return (Math.atan2((r - .5), (c - .5)) / (2 * Math.PI) + .5) * .96 + j;           // runs around the border
      case 'focus': return Math.hypot((c - .5), (r - .5)) / .71 * .96 + j;                            // ripples outward
      case 'strip': return c * .85 + r * .1 + j;                                                      // left to right
      case 'infra': return (c < .1 ? r * .5 : .5 + c * .46) + j;                                      // down, then along
      default: return r * .85 + c * .1 + j;                                                           // top to bottom
    }
  }
  wave(now) {
    const T = this.period || 5200, f = (now % T) / T * 1.08, from = this.last > f ? 0 : this.last ?? f; this.last = f;
    for (const [i, p] of this.phase) { if (p > f) break; if (p > from) this.swap(i, 900); }
  }
  size() {
    const r = this.cv, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!r.clientWidth) return;
    r.width = r.clientWidth * dpr; r.height = r.clientHeight * dpr;
    this.c.clearRect(0, 0, r.width, r.height); this.filled.forEach(i => this.draw(i));
  }
  box(i) {
    const { x, y } = this.d, c = i % this.cols, r = i / this.cols | 0, X = x[0], Y = y[0];
    const sx = this.cv.width / (x.at(-1) - X), sy = this.cv.height / (y.at(-1) - Y);
    const a = Math.round((x[c] - X) * sx), b = Math.round((y[r] - Y) * sy);
    return [a, b, Math.round((x[c + 1] - X) * sx) - a, Math.round((y[r + 1] - Y) * sy) - b];
  }
  draw(i, src = i, k = 1) {
    k = Math.max(0, k);
    const v = this.d.cells[src], c = this.c, [x, y, w, h] = this.box(i), g = v[7], m = Math.min(w, h);
    c.fillStyle = v.slice(0, 7); c.fillRect(x, y, w, h);
    if (!g) return;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x + w / 2, y + h / 2); c.rotate((1 - k) * Math.PI / 2); c.scale(k, k);
    c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = m * .095; c.beginPath();
    if (g === 'o' || g === 'O') c.arc(0, 0, m * .33, 0, 7);
    if (g === 's' || g === 'S') { const q = this.cv.dataset.m === 'frame' ? .3 : .385; c.rect(-w * q, -h * q, w * q * 2, h * q * 2); }
    if (g === 'x') { const q = m * .22; c.moveTo(-q, -q); c.lineTo(q, q); c.moveTo(q, -q); c.lineTo(-q, q); }
    c.stroke();
    if (g === 'S') c.fillRect(-m * .12, -m * .12, m * .24, m * .24);
    if (g === 'O' || g === 'd') { c.beginPath(); c.arc(0, 0, m * .13, 0, 7); c.fill(); }
    c.restore();
  }
  swap(i, life = 1400) { if (this.d.cells[i] && !this.live.has(i)) this.live.set(i, { t: performance.now(), life, src: this.filled[Math.random() * this.filled.length | 0] }); }
  poke(u, v) {
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    const { x, y } = this.d, X = x[0] + u * (x.at(-1) - x[0]), Y = y[0] + v * (y.at(-1) - y[0]);
    const c = x.findIndex(q => q > X) - 1, r = y.findIndex(q => q > Y) - 1;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (c + k >= 0 && c + k < this.cols && r + j >= 0 && r + j < y.length - 1 && Math.random() < .5) this.swap((r + j) * this.cols + c + k, 700);
  }
  burst() { this.filled.forEach(i => setTimeout(() => this.swap(i, 500), Math.random() * 900)); }
  loop() {
    let last = 0;
    const step = now => {
      if (!this.on) return;
      if (now - last > 130) { last = now; this.swap(this.filled[Math.random() * this.filled.length | 0]); if (this.filled.length > 500) this.swap(this.filled[Math.random() * this.filled.length | 0]); }
      this.wave(now);
      for (const [i, a] of this.live) {
        const p = (now - a.t) / a.life, e = 200 / a.life;
        if (p >= 1) { this.draw(i); this.live.delete(i); }
        else if (p < e) this.draw(i, i, 1 - p / e);
        else if (p < 2 * e) this.draw(i, a.src, p / e - 1);
        else if (p > 1 - e) this.draw(i, i, 1 - (1 - p) / e);
        else this.draw(i, a.src);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
const mosaics = Object.fromEntries($$('canvas.mos').map(c => [c.dataset.m, new Mosaic(c)]));

/* ---------- Header: visible on hero + "more", then only when scrolling up ---------- */
const header = $('#header'), more = $('#showcase'), focusSec = $('#focus');
let lastY = scrollY;
const onScroll = () => {
  const y = scrollY, h = header.offsetHeight;
  header.classList.toggle('cream', y > more.offsetTop + $('.melt').offsetHeight * .6); header.classList.toggle('full', y > focusSec.offsetTop - h);
  if (Math.abs(y - lastY) > 4 || y === 0) { header.classList.toggle('up', y > focusSec.offsetTop - h * 2 && y > lastY); lastY = y; }
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();
/** The contract address. An open page picks it up within half a minute of being published. */
const bar = $('.ca'), copyable = () => { const b = $('#cacopy'); if (b) b.onclick = async () => { try { await navigator.clipboard.writeText($('#ca').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('#ca')); b.textContent = 'Press Ctrl+C'; } setTimeout(() => { b.textContent = 'Copy'; }, 1800); }; }; copyable();
if (bar && !$('#ca')) { const look = async () => { if (document.hidden) return; const { ca } = await fetch('/api/ca').then(r => r.json(), () => ({})).catch(() => ({})); if (!/^0x[0-9a-fA-F]{40}$/.test(ca ?? '')) return; clearInterval(t); bar.querySelector('span').remove(); bar.insertAdjacentHTML('beforeend', `<code id="ca">${ca}</code><button id="cacopy" type="button" aria-label="Copy the contract address">Copy</button>`); copyable(); }, t = setInterval(look, 30000); }
const menu = $('.menu'), nav = $('#nav');
const setMenu = o => { nav.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); menu.textContent = o ? 'Close' : 'Menu'; };
menu.onclick = () => setMenu(!nav.classList.contains('open'));
nav.addEventListener('click', () => setMenu(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });

/* ---------- Hero: slow water + swaying trees (WebGL), and letters leaving the trees ---------- */
const grove = () => innerWidth >= 1200 ? 270 : 0;
function letters() {
  const box = $('#letters'), scene = $('.scene'), trees = [[1290, 790], [1390, 930], [1530, 850], [1600, 830], [1755, 800], [1860, 910], [1920, 960], [1640, 900]];
  let on = false; onView(box, v => on = v);
  setInterval(() => {
    if (!on || document.hidden) return;
    const s = document.createElement('span'), [x, y] = trees[Math.random() * trees.length | 0], k = scene.clientWidth / 2576;
    s.textContent = 'aexyk0]{}lc1=&'[Math.random() * 14 | 0];
    s.style.cssText = `left:${scene.offsetLeft + (x + grove() + Math.random() * 40 - 20) * k}px;top:${scene.offsetTop + (y - 680) * k}px;--dx:${Math.random() * 40 - 20}px;--r:${Math.random() * 50 - 25}deg`;
    s.onanimationend = () => s.remove(); box.append(s);
  }, 850);
}
living($('.scene > img'), 'hero', { shift: grove });
living($('.photo > img'), 'island'); living($('.soft img'), 'soft'); living($('.meadow'), 'field');
if (!still) letters();

/* ---------- "more" on desktop: seven reels of apps. Each app rises from the faint back rows,
   turns solid in the word, then fades away above it. In between, single back tiles light up and switch app. ---------- */
{
  const apps = [...$('#apps').content.children], box = $('#lanes'), N = apps.length;
  const ROW = [.3, 1, .4, .24, 0], COL = [.45, .8, 1, 1, 1, .8, .5]; // row 1 is the word itself
  const place = (t, row) => { t.row = row; t.el.style.transform = `translateY(${(Math.min(3.3, Math.max(-.6, row)) - 1) * 124.25}%)`; t.el.style.opacity = row < 0 || row > 4 ? 0 : row === 1 ? 1 : ROW[row] * COL[t.col]; };
  const fill = (t, n) => { t.app = ((n % N) + N) % N; t.el.replaceChildren(apps[t.app].cloneNode(true)); };
  const lanes = COL.map((_, col) => {
    const el = document.createElement('div'); el.className = `lane s${col}`; box.append(el);
    return [0, 1, 2, 3, 4].map(row => { const t = { col, el: document.createElement('div') }; t.el.className = 'app'; fill(t, col * 4 + row - 1); place(t, row); el.append(t.el); return t; });
  });
  let n = 0, on = false, hold = false;
  const live = () => on && !hold && !document.hidden && innerWidth >= 1200;
  const roll = async () => {
    n++;
    lanes.forEach(async (lane, col) => {
      await wait(Math.abs(col - 3) * 90); // the middle leads, the sides follow
      const out = lane.find(t => t.row === 0);
      lane.forEach(t => { t.el.classList.remove('lit-up'); place(t, t.row - 1); });
      await wait(950);
      out.el.style.transition = 'none'; fill(out, col * 4 + n + 3); place(out, 4); out.el.offsetWidth; out.el.style.transition = ''; // back to the end of the queue
    });
  };
  const wake = async () => {
    const back = lanes.flat().filter(t => [0, 2, 3].includes(t.row) && !t.busy), t = back[Math.random() * back.length | 0]; if (!t) return;
    const taken = new Set(lanes.flat().filter(x => x.col === t.col || x.row === t.row).map(x => x.app)), free = apps.map((_, i) => i).filter(i => !taken.has(i) && i !== t.app), at = n;
    t.busy = true; t.el.classList.add('lit-up'); t.el.style.opacity = .95;
    await t.el.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(.6)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished;
    fill(t, free[Math.random() * free.length | 0]);
    t.el.firstChild.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    await wait(900); if (at === n) place(t, t.row);
    t.busy = false; setTimeout(() => t.el.classList.remove('lit-up'), 460);
  };
  if (!still) {
    onView(more, v => on = v);
    box.onpointerenter = () => hold = true; box.onpointerleave = () => hold = false;
    setInterval(() => { if (live()) roll(); }, 3000);
    setInterval(() => { if (live()) wake(); }, 420);
  }
}

/* ---------- "more" on phones: tiles roll like reels ---------- */
if (!still) {
  const slots = $$('.slot'), faces = slots.map(s => $('.face', s).cloneNode(true)); let n = 0, on = false, hold = false;
  const box = $('#slots'); onView(more, v => on = v); box.onpointerenter = () => hold = true; box.onpointerleave = () => hold = false;
  setInterval(() => {
    if (!on || hold || document.hidden || innerWidth >= 1200) return; n++;
    slots.forEach(async (s, i) => {
      const reel = $('.reel', s); await wait(i * 70); reel.append(faces[(i + n) % 7].cloneNode(true));
      await reel.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 520, easing: 'cubic-bezier(.6,0,.2,1)' }).finished;
      reel.firstElementChild.remove();
    });
  }, 3200);
}

/* ---------- Focus mode demo ---------- */
const btns = $$('#pings button'), tryB = $('#try'), timer = $('#timer');
let base = 31, run = 0, left = 2880, tick;
const setBar = (el, v) => el.style.transform = `scaleX(${Math.min(1, v)})`;
const count = () => {
  const thr = btns.filter(b => b.ariaPressed === 'true' && !b.classList.contains('wait')).length, held = base + btns.filter(b => b.ariaPressed === 'false' && !b.classList.contains('wait')).length;
  $('#held').textContent = held; $('#through').textContent = thr; setBar($('.m1 i'), held * .87 / 36); setBar($('.m2 i'), thr * .077);
};
const label = b => $('.st', b).textContent = b.classList.contains('wait') ? '···' : b.ariaPressed === 'true' ? 'Let through' : 'Held';
btns.forEach(b => b.onclick = () => { b.ariaPressed = b.ariaPressed !== 'true'; label(b); count(); });
const show = () => timer.innerHTML = `${String(left / 60 | 0).padStart(2, 0)}:${String(left % 60).padStart(2, 0)}`.replace(/\d/g, '<i>$&</i>'); // equal-width digits, so the clock never jitters
const stop = () => { run++; clearInterval(tick); left = 2880; show(); base = 31; btns.forEach(b => { b.classList.remove('wait'); label(b); }); count(); tryB.ariaPressed = 'false'; $('span', tryB).textContent = 'Try Focus Mode'; };
tryB.onclick = async () => {
  if (tryB.ariaPressed === 'true') return stop();
  const id = ++run; tryB.ariaPressed = 'true'; $('span', tryB).textContent = 'End session';
  if (innerWidth < 1200) $('.panel').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  if (!still) mosaics.focus.burst();
  tick = setInterval(() => { left--; show(); if (left <= 0) stop(); }, 1000);
  base = 0; btns.forEach(b => { b.classList.add('wait'); label(b); }); count();
  for (const b of btns) { await wait(420); if (id !== run) return; b.classList.remove('wait'); label(b); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 460); base += b.ariaPressed === 'true' ? 0 : 6; count(); }
  while (base < 31) { await wait(60); if (id !== run) return; base++; count(); }
  while (base > 31) { base--; } count();
};

/* ---------- Feature list drives the status tag ---------- */
const feats = $$('#feats button');
feats.forEach(b => b.onclick = () => { feats.forEach(f => f.ariaPressed = f === b); $('#tagtxt').textContent = b.dataset.t; if (!still) mosaics.infra.burst(); });

$$('a[href="#"]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
