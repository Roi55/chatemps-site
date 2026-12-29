'use strict';
/* À remplir : tant qu'un lien est vide, les visiteurs ne voient pas son bouton. */
const LINKS = {
  don: 'https://www.leetchi.com/fr/c/chatemps-2547128967',
  github: 'https://github.com/Roi55',
  linkedin: 'https://www.linkedin.com/in/le-roi-agonde-pali-5a2b98178/'
};
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Le chat : les dessins de l'app. o = pelage, e = œil, k = paupière, p = museau. */
const trunk = ['........o..o', 'o.......oooo', 'o.......eoeo', 'oo.oooooooop', '.oooooooooo.', '..oooooooo..'];
const chest = ['....o..o....', '....oooo....', '....eoeo....', '....ooop....'], none = Array(4).fill('............');
const ART = {
  walk: [['.oo.o..oo.o.', '.o..o..o..o.'], ['..oo...oo...', '..oo...oo...'], ['.o.oo..o.oo.', '.o..o..o..o.'], ['..oo...oo...', '..oo...oo...']].map(f => trunk.concat(f)),
  sit: [['o...oooo....', 'o..ooooo....', 'oo.ooooo....', '.ooooooooo..'], ['....oooo....', 'oo.ooooo....', '.o.ooooo....', '.ooooooooo..']].map(f => chest.concat(f)),
  sleep: [['........o..o', '..oooo..oooo', '.ooooooookok', 'oooooooooooo'], ['............', '..oooo..o..o', '.ooooooooooo', 'ooooooookoko']].map(f => none.concat(f)),
};
const FUR = { o: '#0d0d0d', e: '#ccf259', k: '#8c8c8c', p: '#ff8c99' };
function drawCat(canvas, pose, frame) {
  const key = pose + frame % ART[pose].length;
  if (canvas.dataset.shown === key) return;
  canvas.dataset.shown = key;
  const art = ART[pose][frame % ART[pose].length], g = canvas.getContext('2d'), at = (x, y) => art[y]?.[x] ?? '.';
  g.clearRect(0, 0, 14, 9);
  for (let y = -1; y < 8; y++) for (let x = -1; x <= 12; x++) {
    const c = FUR[at(x, y)] ?? ([at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(n => n !== '.') ? '#d6d6d6' : null);
    if (c) { g.fillStyle = c; g.fillRect(x + 1, y + 1, 1, 1); }
  }
}
/* Il traverse, s'arrête, s'assoit un moment, puis repart. */
function stroll(time) {
  const stops = [0, .2, 1, .8], step = 8.5, i = Math.floor(time / step), from = stops[i % 4], to = stops[(i + 1) % 4], p = Math.min(1, (time - i * step) / 5.5);
  return { place: from + (to - from) * p, left: to < from, walks: p < 1 };
}

/* Le mot CHATEMPS, en pixels. */
const FONT = { C: '.####/##.../##.../##.../##.../##.../.####', H: '##.##/##.##/##.##/#####/##.##/##.##/##.##', A: '.###./##.##/##.##/#####/##.##/##.##/##.##', T: '#####/.###./.###./.###./.###./.###./.###.', E: '#####/##.../##.../####./##.../##.../#####', M: '##.##/#####/#####/#.#.#/#...#/#...#/#...#', P: '####./##.##/##.##/####./##.../##.../##...', S: '.####/##.../##.../.###./...##/...##/####.' };
function drawWord() {
  for (const c of $$('.word')) {
    c.width = 47; c.height = 7;
    const g = c.getContext('2d'); g.fillStyle = c.closest('.last') && night ? oklch(.93, .05, hueNow) : '#11130a';
    [...'CHATEMPS'].forEach((l, n) => FONT[l].split('/').forEach((row, y) => [...row].forEach((p, x) => p === '#' && g.fillRect(n * 6 + x, y, 1, 1))));
  }
}

/* Les couleurs : le même calcul OKLCH que l'app. */
function oklch(L, C, h) {
  const gamma = v => v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055, r = h * Math.PI / 180;
  for (;; C -= .004) {
    const a = C * Math.cos(r), b = C * Math.sin(r), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
    if (C <= 0 || rgb.every(v => v > -.0005 && v < 1.0005)) return '#' + rgb.map(v => Math.round(gamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('');
  }
}
const TONES = [['Olive', 118], ['Bleu', 262], ['Rose', 12], ['Orange', 62], ['Violet', 300], ['Turquoise', 190]];
let hueNow = 118, night = false;
function paint(hue = hueNow) {
  hueNow = hue;
  const set = (k, v) => document.documentElement.style.setProperty(k, v);
  const page = night ? oklch(.23, .045, hue) : oklch(.985, .008, hue);
  set('--sky-a', oklch(.7, .12, hue)); set('--sky-b', oklch(.84, .09, hue)); set('--sheet', night ? oklch(.3, .045, hue) : oklch(.945, .025, hue));
  set('--page', page); set('--ink', night ? oklch(.93, .05, hue) : oklch(.2, .035, hue)); set('--on-ink', night ? oklch(.2, .035, hue) : '#ffffff');
  set('--focus', oklch(.85, .18, hue)); set('--pause', oklch(.82, .12, hue + 65));
  set('--glass', `linear-gradient(120deg, ${oklch(.34, .05, hue)}, ${oklch(.18, .02, hue)} 75%)`);
  $('meta[name=theme-color]').content = page;
  set('--wall', `linear-gradient(120deg, ${oklch(.76, .1, hue)}, ${oklch(.4, .055, hue)})`);
  $$('#papers button').forEach(b => b.setAttribute('aria-pressed', b.dataset.hue == hue));
  drawWord();
}
/* Le chat du titre */
const cat = $('#cat'), big = cat.querySelector('canvas'), little = $('.island-cat');
cat.onclick = () => { cat.classList.remove('loved'); void cat.offsetWidth; cat.classList.add('loved'); };
function stand(host, canvas, pose, frame, x, y, flip, time) {
  drawCat(canvas, pose, frame);
  host.classList.toggle('left', flip); host.classList.toggle('sleeps', pose === 'sleep');
  host.querySelector('.zed').textContent = Math.floor(time) % 2 ? 'Z' : 'z';
  host.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}
/* Le temps qu'il fait : chaque son a son effet, en gros pixels. */
const fx = $('#fx'), sky = $('#sky'), PX = 5;
let bits = [], playing = '';
const NOTE = ['.###', '.#.#', '.#.#', '##.#', '##.#'], HEART = ['#.#', '###', '.#.'];
const stamp = (g, art, x, y) => art.forEach((row, j) => [...row].forEach((p, i) => p === '#' && g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1)));
const KIND = { rain: 'rain', rainPiano: 'rain', storm: 'rain', sea: 'sea', stream: 'sea', flute: 'sea', fire: 'embers', guitar: 'embers', purr: 'hearts', train: 'train', wind: 'wind', fan: 'wind', brown: 'wind', pink: 'wind', night: 'stars', wall: 'clock', grand: 'clock', alarm: 'clock', watch: 'clock', metro: 'clock' };
function weather(time) {
  const now = player.paused || calm ? '' : KIND[player.dataset.name] ?? 'notes';
  if (now !== playing) { playing = now; bits = []; }
  if (!now && !fx.dataset.wet) return;
  const w = Math.ceil(innerWidth / PX), h = Math.ceil(innerHeight / PX), g = fx.getContext('2d');
  if (fx.width !== w || fx.height !== h) { fx.width = w; fx.height = h; }
  g.clearRect(0, 0, w, h); fx.dataset.wet = now;
  if (!now) return;
  const tint = getComputedStyle(island).getPropertyValue('--focus'), rnd = n => Math.random() * n;
  const rise = (many, make, draw) => { if (bits.length < many && Math.random() < .5) bits.push(make()); bits = bits.filter(b => (b.y -= b.v) > -8 && b.y > b.end); bits.forEach(draw); };
  g.fillStyle = '#ffffff';
  if (now === 'rain') {
    while (bits.length < w / 4) bits.push({ x: rnd(w), y: rnd(h), v: 6 + rnd(4) });
    g.globalAlpha = .6;
    for (const b of bits) { b.y += b.v; b.x -= 1; if (b.y > h) { b.y = -rnd(20); b.x = rnd(w * 1.1); } g.fillRect(Math.round(b.x), Math.round(b.y), 1, 3); }
  } else if (now === 'sea') {
    for (const [k, a] of [[0, .28], [1, .5]]) {
      g.globalAlpha = a;
      for (let x = 0; x < w; x++) { const y = Math.round(h - 11 + k * 5 - 3 * Math.sin(time * .5) + 2.5 * Math.sin(x / (9 + k * 5) + time * (k ? 1.1 : -.8))); g.fillRect(x, y, 1, h - y); }
    }
  } else if (now === 'wind') {
    while (bits.length < w / 12) bits.push({ x: rnd(w), y: rnd(h), v: 2 + rnd(4), s: 4 + rnd(9) });
    for (const b of bits) { b.x += b.v; if (b.x > w) { b.x = -b.s; b.y = rnd(h); } g.globalAlpha = .4; g.fillRect(Math.round(b.x), Math.round(b.y + 2 * Math.sin(b.x / 14)), Math.round(b.s), 1); }
  } else if (now === 'stars') {
    // Les lucioles d'une nuit d'été.
    while (bits.length < w / 8) bits.push({ x: rnd(w), y: h * .3 + rnd(h * .7), s: rnd(9) });
    g.fillStyle = '#f3ff9c';
    for (const b of bits) { g.globalAlpha = Math.max(0, Math.sin(time * 1.4 + b.s * 3)); g.fillRect(Math.round(b.x + 5 * Math.sin(time * .4 + b.s)), Math.round(b.y + 4 * Math.cos(time * .3 + b.s * 2)), 1, 1); }
  } else if (now === 'embers') {
    rise(w / 9, () => ({ x: rnd(w), y: h, v: .8 + rnd(1.6), end: h * (.2 + rnd(.5)), s: rnd(9) }), b => { g.fillStyle = b.s > 5 ? '#ffd36b' : '#ff8a3d'; g.globalAlpha = Math.min(1, (b.y - b.end) / 20); g.fillRect(Math.round(b.x + 2 * Math.sin(b.y / 6 + b.s)), Math.round(b.y), 1, b.s > 6 ? 2 : 1); });
  } else if (now === 'train') {
    // Les fenêtres éclairées du train passent en bas de la page.
    for (let i = 0, x = -(time * 34 % 20); x < w; i++, x += 10) { g.globalAlpha = .75; g.fillStyle = '#ffd98a'; g.fillRect(Math.round(x), h - 9, 6, 4); }
    g.globalAlpha = .5; g.fillStyle = '#ffffff'; g.fillRect(0, h - 3, w, 1);
  } else if (now === 'clock') {
    // Un pixel par seconde, soixante pour le tour.
    const s = Math.floor(player.currentTime) % 60, gap = Math.max(3, Math.floor(w / 64)), from = Math.floor((w - gap * 59) / 2);
    for (let i = 0; i < 60; i++) { g.globalAlpha = i <= s ? .95 : .3; g.fillStyle = i <= s ? tint : '#ffffff'; g.fillRect(from + i * gap, h - 5 - (i === s ? 2 : 0), 2, i % 5 ? 2 : 3); }
  } else {
    const art = now === 'hearts' ? HEART : NOTE;
    rise(w / 18, () => ({ x: rnd(w - 5), y: h, v: .7 + rnd(1), end: h * (.15 + rnd(.4)), s: rnd(9) }), b => { g.fillStyle = now === 'hearts' ? '#ff8c99' : b.s > 4 ? tint : '#ffffff'; g.globalAlpha = Math.min(.95, (b.y - b.end) / 24); stamp(g, art, b.x + 2 * Math.sin(b.y / 9 + b.s), b.y); });
  }
  g.globalAlpha = 1;
}

/* La nuit tombe quand on arrive à l'installation : des étoiles, et une lune. */
function drawSky() {
  const w = sky.width = Math.ceil(innerWidth / PX), h = sky.height = Math.ceil(innerHeight / PX), g = sky.getContext('2d');
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#ffffff';
  for (let i = 0; i < w * h / 420; i++) { g.globalAlpha = .15 + rnd() * .45; g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1); }
  g.globalAlpha = .9; g.fillStyle = '#f4efc9';
  ['..###.', '.###..', '###...', '###...', '####.#', '.####.'].forEach((r, y) => [...r].forEach((p, x) => p === '#' && g.fillRect((w - 16 + x) | 0, 6 + y, 1, 1)));
}
drawSky(); addEventListener('resize', drawSky);
function dusk() {
  const dark = $('#telecharger').getBoundingClientRect().top < innerHeight * .62;
  if (dark !== night) { night = dark; document.documentElement.classList.toggle('night', night); paint(); }
}
addEventListener('scroll', dusk, { passive: true }); addEventListener('resize', dusk);

/* Le bon téléchargement d'abord. */
const phone = /iPhone|iPad|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 4);
const os = /Windows/.test(navigator.userAgent) ? 'windows' : 'mac';
if (phone) $('#note').hidden = false;
else $$(`[data-os=${os}]`).forEach(a => a.classList.add('mine'));
if (os === 'windows' && !phone) $$('.get').forEach(g => g.prepend(g.querySelector('[data-os=windows]')));

/* Sur ton ordinateur, les boutons sans lien se voient quand même, pour juger la page. */
const draft = ['localhost', '127.0.0.1', ''].includes(location.hostname);
for (const a of $$('[data-link]')) {
  const url = LINKS[a.dataset.link];
  if (url) a.href = url; else if (draft) a.append(' (lien à ajouter)');
  a.hidden = !url && !draft;
}
drawCat($('#endCat'), 'sleep', 0); drawCat($('#navCat'), 'walk', 0);

