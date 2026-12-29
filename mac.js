'use strict';
/* L'île et le Mac simulé. Il n'y a qu'une île : elle est en haut de la page,
   et elle entre dans le Mac quand il arrive à l'écran. */
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const island = $('#island'), skin = $('#skin'), screen_ = $('#screen'), roomy = matchMedia('(min-width: 761px)');

/* Le minuteur */
const t = { mode: 'focus', minutes: { focus: 25, pause: 5 }, on: false, base: null, start: 0, speed: 1, cycle: 0, said: '' };
const total = () => t.minutes[t.mode] * 60;
const left = () => t.on ? Math.max(0, t.base - (performance.now() - t.start) / 1000 * t.speed) : t.base ?? total();
const clock = s => { s = Math.ceil(s - .001); const h = Math.floor(s / 3600), p = v => String(v).padStart(2, '0'); return `${h ? h + ':' : ''}${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
$('#ticks').innerHTML = Array.from({ length: 60 }, (_, i) => `<line x1="48" y1="1" x2="48" y2="${i % 5 ? 5 : 7}" opacity="${i % 5 ? .35 : .7}" transform="rotate(${i * 6} 48 48)"/>`).join('');
const ICON = { play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', timer: 'M12 4a8.5 8.5 0 1 1-7.4 4.3M12 4v3M12 13L8.5 9.5', cup: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v2.5M12 3v2.5', stop: 'M9 6v12M15 6v12' };
const written = {};
const write = (key, value, apply) => { if (written[key] !== value) { written[key] = value; apply(value); } };
function show() {
  const s = left(), fresh = !t.on && t.base == null, min = t.minutes[t.mode], turned = fresh ? (min % 60) / 60 || 1 : 1 - s / total();
  write('time', clock(s), v => $$('[data-time]').forEach(e => e.textContent = v));
  write('long', s > 3599, v => $('.big').style.fontSize = v ? '27px' : '');
  write('arc', Math.round(turned * 1000), v => { $('#arc').style.strokeDasharray = `${v} 1000`; $('#arc').style.opacity = v > 0 ? 1 : 0; });
  write('knob', Math.round(turned * 720) / 2, v => $('#knob').setAttribute('transform', `rotate(${v} 48 48)`));
  write('ticks', min * 6, v => $('#ticks').style.transform = `rotate(${v}deg)`);
  write('mode', t.mode, v => {
    $('[data-mode]').textContent = v === 'focus' ? 'Focus' : 'Pause';
    island.style.setProperty('--accent', `var(--${v})`);
    $$('[data-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.set === v));
    nameSound();
  });
  const halted = !t.on && t.base != null;
  write('state', t.said || (halted ? 'En pause' : t.mode === 'focus' ? `Focus ${t.cycle % 4 + 1} sur 4` : 'Pause'), v => { $('#state').textContent = v; $('#state').classList.toggle('said', !!t.said); });
  write('fold', halted ? 'stop' : t.mode === 'focus' ? 'timer' : 'cup', v => $('#foldIcon').setAttribute('d', ICON[v]));
  write('on', t.on, v => { $('#playIcon').setAttribute('d', v ? ICON.pause : ICON.play); $('#play').setAttribute('aria-label', v ? 'Mettre en pause' : 'Démarrer'); island.classList.toggle('running', v); place(); });
  write('minutes', min, v => { $('#dial').setAttribute('aria-valuenow', v); $('#dial').setAttribute('aria-valuetext', `${v} minutes`); });
}
const freeze = () => { t.base = left(); t.start = performance.now(); };
function toggle() { t.said = ''; freeze(); t.on = !t.on; show(); }
function reset() { t.on = false; t.base = null; t.said = ''; show(); }
function select(mode) { t.mode = mode; reset(); if (soundOn) hear(); }
function speed(fast) { if (t.on) freeze(); t.speed = fast ? 60 : 1; }
/* Comme dans l'app : on règle aussi pendant un focus, sans descendre sous le temps déjà passé. */
function turn(by) {
  const spent = t.on || t.base != null ? total() - left() : 0, least = spent ? Math.floor(spent / 60) + 1 : 1;
  t.minutes[t.mode] = clamp(t.minutes[t.mode] + by, least, 180);
  if (spent) { t.base = total() - spent; t.start = performance.now(); }
  t.said = ''; show();
}
function finish() {
  const was = t.mode;
  if (was === 'focus') { t.cycle++; const now = tasks.find(k => k.now); if (now) now.count++; worked(t.minutes.focus, now?.title); }
  select(was === 'focus' ? 'pause' : 'focus'); t.said = was === 'focus' ? 'Focus terminé' : 'Pause finie';
  chime(); page('main'); open(true); leave(5000); drawTasks(); show();
  if (t.speed > 1) speed(false);
}
$('#play').onclick = toggle;
$('#reset').onclick = reset;
$$('[data-set]').forEach(b => b.onclick = () => select(b.dataset.set));

/* L'anneau : un tour vaut 60 minutes. */
let grip = null;
const angle = e => { const r = $('#dial').getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI; };
$('#dial').addEventListener('pointerdown', e => { grip = { at: angle(e), rest: 0 }; $('#dial').setPointerCapture(e.pointerId); });
$('#dial').addEventListener('pointermove', e => {
  if (!grip) return;
  const now = angle(e); let d = now - grip.at; d -= 360 * Math.round(d / 360); grip.at = now; grip.rest += d;
  const m = Math.trunc(grip.rest / 6 + Math.sign(grip.rest) * 1e-6); if (m) { grip.rest -= m * 6; turn(m); }
});
for (const n of ['pointerup', 'pointercancel']) $('#dial').addEventListener(n, () => grip = null);
const step = e => ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 })[e.key];
$('#dial').addEventListener('keydown', e => { const m = step(e); if (m) { e.preventDefault(); turn(m); } });

/* Ouvrir et refermer : au survol, au toucher, au clavier. */
let closing = 0;
const page = name => $$('.page').forEach(p => p.hidden = p.dataset.page !== name);
function open(yes, focus) {
  clearTimeout(closing); if (yes) settle();
  const was = island.classList.contains('open');
  island.classList.toggle('open', yes); $('#card').inert = !yes; $('#fold').setAttribute('aria-expanded', yes);
  if (!yes && was) setTimeout(() => { if (!island.classList.contains('open')) page('main'); }, 200);
  if (yes) { $('#hint').hidden = true; if (seated) knows.touch = true; }
  place();
  if (yes && focus) $('#play').focus({ preventScroll: true });
}
const busy = () => grip || holdsVolume || island.matches(':hover') || (island.contains(document.activeElement) && document.activeElement.matches(':focus-visible'));
function leave(ms = 700) { clearTimeout(closing); closing = setTimeout(() => { if (!busy()) open(false); }, ms); }
$('#fold').onclick = e => { if (!drag) open(true, e.detail === 0); };
island.addEventListener('pointerenter', e => e.pointerType === 'mouse' && !drag && open(true));
island.addEventListener('pointerleave', e => e.pointerType === 'mouse' && leave());
island.addEventListener('focusout', () => leave(250));
document.addEventListener('pointerdown', e => { if (!island.contains(e.target) && !e.target.closest('#hint, .menu, .dock')) open(false); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  shutMenus();
  if (island.classList.contains('open')) { const inside = island.contains(document.activeElement); open(false); if (inside) $('#fold').focus({ preventScroll: true }); }
});
let from = NaN;
addEventListener('touchstart', e => { from = island.contains(e.target) ? NaN : scrollY; }, { passive: true });
addEventListener('scroll', () => { if (Math.abs(scrollY - from) > 60) { from = NaN; open(false); } }, { passive: true });

/* La place de l'île, et la goutte : le même ressort que dans l'app (Droplet.swift). */
let seated = false;
const homes = { page: 0, mac: 1 }, drop = { x: 0, target: 0, speed: 0, stretch: 0, lean: 0, ripple: 0, phase: 0 };
let drag = null, press = null, moving = 0, last = 0;
const host = () => seated ? screen_ : document.documentElement;
const middle = () => seated && !roomy.matches ? 0 : host().clientWidth / 2;
const gap = () => seated ? 80 : 0;
/* Fermée, elle a la taille qu'elle aurait sur un vrai Mac de cette largeur. Ouverte, elle grandit pour rester lisible. */
const zoom = opened => Math.min(opened || !seated ? 1 : .82, (host().clientWidth - 12) / 330);
const width = opened => (opened ? 330 : t.on ? 184 : 160) * zoom(opened);
/* Les places comptent depuis l'encoche. L'île n'a pas le droit de couvrir celle d'Apple, sauf si elle ne tient pas ailleurs. */
function allow(x, wide) {
  const m = middle(), low = 8 + wide / 2 - m, high = host().clientWidth - 8 - wide / 2 - m, near = gap() ? gap() + wide / 2 : 0;
  if (low > high) return (low + high) / 2;
  if (!near) return clamp(x, low, high);
  const goLeft = x < 0 && -near >= low;
  return goLeft ? clamp(x, low, -near) : clamp(x, Math.min(near, high), high);
}
function place() {
  if (moving) return;
  const opened = island.classList.contains('open'), home = homes[seated ? 'mac' : 'page'], small = allow(home, width(false));
  // Ouverte, elle garde son bord côté encoche et s'étend de l'autre côté.
  const x = opened ? allow(small + (gap() ? Math.sign(small) * (width(true) - width(false)) / 2 : 0), width(true)) : small;
  island.style.setProperty('--k', zoom(opened));
  drop.x = drop.target = x; island.style.left = `${middle() + x}px`;
}
function shape(w, h) {
  const r = h / 2, pts = [], half = h / 2;
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push([r - r * Math.cos(a), half - r + r * Math.sin(a)]); }
  for (let i = 1; i < 28; i++) pts.push([r + (w - 2 * r) * i / 28, half]);
  for (let i = 0; i <= 14; i++) { const a = (14 - i) / 14 * Math.PI / 2; pts.push([w - r + r * Math.cos(a), half - r + r * Math.sin(a)]); }
  const at = ([x, y], side) => {
    const along = x / w, taper = 1 + .16 * drop.lean * (2 * along - 1) - .16 * Math.abs(drop.lean);
    const wave = drop.ripple * Math.sin(along * 3 * Math.PI - drop.phase * (drop.lean < 0 ? -1 : 1) + (side > 0 ? .9 : 0)) * Math.sin(along * Math.PI);
    return `${x.toFixed(1)} ${(half + side * (y * taper - Math.max(0, drop.ripple - .6) * .5) + wave * .6).toFixed(1)}`;
  };
  return `path("M${[...pts.map(p => at(p, -1)), ...pts.slice().reverse().map(p => at(p, 1))].join('L')}Z")`;
}
function flow(now) {
  const time = Math.min(.1, (now - last) / 1000 || .016), n = Math.max(1, Math.ceil(time / .004)), dt = time / n; last = now;
  for (let i = 0; i < n; i++) {
    const [k, c] = drag ? [320, 27] : [210, 15];
    drop.speed += (k * (drop.target - drop.x) - c * drop.speed) * dt; drop.x += drop.speed * dt;
    const f = clamp(drop.speed / 1500, -1, 1), wave = Math.abs(f) * 3.2;
    drop.stretch += (Math.abs(f) * .3 - drop.stretch) * Math.min(1, dt * 14);
    drop.lean += (f - drop.lean) * Math.min(1, dt * 12);
    drop.ripple += (wave - drop.ripple) * Math.min(1, dt * (wave > drop.ripple ? 16 : 3.6)); drop.phase += dt * 15;
  }
  if (calm) Object.assign(drop, { x: drop.target, speed: 0, stretch: 0, lean: 0, ripple: 0 });
  const w = t.on ? 184 : 160, wide = w * zoom();
  // En passant devant l'encoche, elle se resserre.
  const tight = gap() ? clamp((gap() + wide / 2 - Math.abs(drop.x)) / (wide / 2), 0, 1) : 0;
  const sw = w * (1 + drop.stretch) * (1 - .72 * tight), sh = 34 * (1 - .4 * drop.stretch) * (1 - .45 * tight);
  island.style.left = `${middle() + drop.x}px`;
  Object.assign(skin.style, { left: `${(w - sw) / 2}px`, right: 'auto', top: `${(34 - sh) / 2}px`, bottom: 'auto', width: `${sw}px`, height: `${sh}px`, clipPath: shape(sw, sh), borderRadius: `${sh / 2}px` });
  $('#fold').style.opacity = 1 - tight * 1.6; $('.island-cat').style.opacity = 1 - tight * 2;
  if (!drag && (calm || Math.abs(drop.speed) < 3 && Math.abs(drop.target - drop.x) < .3 && drop.ripple < .08 && drop.stretch < .004)) {
    Object.assign(drop, { speed: 0, stretch: 0, lean: 0, ripple: 0 });
    skin.removeAttribute('style'); $('#fold').style.opacity = $('.island-cat').style.opacity = '';
    moving = 0; place(); island.classList.remove('flow'); dockIsland();
  } else moving = requestAnimationFrame(flow);
}
/* Touchée en plein trajet, elle s'arrête du côté où elle se trouve. */
function settle() {
  if (!moving || drag) return;
  cancelAnimationFrame(moving); moving = 0; homes[key()] = drop.x;
  Object.assign(drop, { speed: 0, stretch: 0, lean: 0, ripple: 0 });
  skin.removeAttribute('style'); $('#fold').style.opacity = $('.island-cat').style.opacity = '';
  island.classList.remove('flow'); place();
}
function glide(x) { $('#hint').hidden = true; drop.target = x; if (!moving) { island.classList.add('flow'); last = performance.now(); moving = requestAnimationFrame(flow); } }
const key = () => seated ? 'mac' : 'page';
island.addEventListener('pointerdown', e => {
  settle();
  if (e.button === 0 && !e.target.closest('.card button, .dial, .volume, .list, form')) press = { x: e.clientX, id: e.pointerId };
});
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  if (!drag && Math.abs(e.clientX - press.x) > 5) { open(false); drag = { from: allow(homes[key()], width(false)) }; }
  if (drag) glide(allow(drag.from + e.clientX - press.x, width(false)));
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => {
  if (press && e.pointerId !== press.id) return;
  press = null; if (!drag) return;
  if (seated) knows.slide = true;
  homes[key()] = drop.target;
  setTimeout(() => { drag = null; if (!moving) glide(drop.target); }, 60); // le clic qui suit ne doit pas l'ouvrir
});

/* Tant que le visiteur ne l'a pas déplacée, l'île montre qu'elle peut changer de côté : une flèche, puis elle y va. */
const knows = { touch: false, slide: false };
let beat = 0;
function say(text, way = '') {
  const h = $('#hint'); h.className = `hint ${way}`; h.textContent = text; h.style.left = `${middle() + drop.x}px`; h.hidden = false;
  if (way) h.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 20 14"><path d="M2 7h15M12 2l5 5-5 5"/></svg>');
}
setInterval(() => {
  const typing = document.activeElement?.matches('textarea, input'), menu = $$('.menu ul').some(u => !u.hidden);
  if (!seated || document.hidden || moving || press || drag || t.on || typing || menu || island.classList.contains('open')) { beat = 0; $('#hint').hidden = true; return; }
  beat++;
  if (beat === 1 && !knows.touch) say('Touche-moi');
  if (knows.slide) return;
  // Au téléphone, l'encoche est au bord : elle va d'un bout à l'autre.
  const goal = allow(roomy.matches ? -Math.sign(drop.x) : drop.x > allow(1, width(false)) + 5 ? 1 : 9999, width(false));
  if (Math.abs(goal - drop.x) < 5) return;
  if (beat === 4) say('Glisse-moi', goal > drop.x ? 'right' : 'left');
  if (beat === 7 && !calm) { homes.mac = goal; glide(goal); }
}, 1000);

/* Elle entre dans le Mac, ou revient en haut de la page. */
function dockIsland(first) {
  if (drag || press || moving || island.contains(document.activeElement) && document.activeElement.matches('input')) return;
  const r = screen_.getBoundingClientRect(), inside = r.top > (seated ? -12 : 0) && r.top < innerHeight * (seated ? .85 : .75);
  if (inside === seated) return;
  const old = island.getBoundingClientRect(), focused = island.contains(document.activeElement) ? document.activeElement : null, wasOpen = island.classList.contains('open');
  seated = inside; island.style.transition = 'none';
  if (seated) screen_.append(island); else $('#contenu').before(island);
  place(); const now = island.getBoundingClientRect(); void island.offsetWidth; island.style.transition = '';
  if (focused) focused.focus({ preventScroll: true });
  if (wasOpen && !focused) open(false);
  // Dans le Mac, elle descend du bord de l'écran.
  if (!calm && first !== true) island.animate([{ translate: seated ? '0 -60px' : `${old.left + old.width / 2 - now.left - now.width / 2}px ${old.top - now.top}px` }, { translate: '0 0' }], { duration: 620, easing: 'cubic-bezier(.3, 1.3, .5, 1)' });
}
addEventListener('scroll', dockIsland, { passive: true });
addEventListener('resize', () => { dockIsland(); place(); beat = 0; $('#hint').hidden = true; });

/* Les 40 sons, fabriqués par l'app. */
const FAMILIES = {
  'Mélodies': { morning: 'Piano du matin', rainPiano: 'Piano et pluie', harp: 'Harpe légère', guitar: 'Guitare et feu', kalimba: 'Kalimba', musicBox: 'Boîte à musique', lofi: 'Lo-fi tranquille', evening: 'Soir de velours', flute: 'Flûte et ruisseau', bowls: 'Bols chantants', chimes: 'Carillon', pad: 'Nappe calme', dawn: 'Aurore' },
  'Classiques': { bach: 'Prélude, Bach', satie: 'Gymnopédie, Satie', pachelbel: 'Canon, Pachelbel', beethoven: 'Clair de lune, Beethoven', brahms: 'Berceuse, Brahms', dvorak: 'Largo, Dvořák', grieg: 'Au matin, Grieg', greensleeves: 'Greensleeves', moonlit: 'Au clair de la lune' },
  'Nature': { birds: 'Oiseaux', rain: 'Pluie', storm: 'Orage lointain', sea: 'Vagues', stream: 'Ruisseau', wind: 'Vent doux', night: 'Nuit d’été', fire: 'Feu de bois' },
  'Souffles': { purr: 'Ronron du chat', brown: 'Bruit brun', pink: 'Bruit rose', fan: 'Ventilateur', train: 'Train de nuit' },
  'Tic-tac': { wall: 'Horloge murale', grand: 'Comtoise', alarm: 'Réveil', watch: 'Montre', metro: 'Métronome' },
};
const NAMES = Object.assign({}, ...Object.values(FAMILIES)), familyOf = id => Object.keys(FAMILIES).find(f => id in FAMILIES[f]);
const picked = { focus: 'morning', pause: 'sea' };
const player = el('audio', { preload: 'none', loop: true });
let soundOn = false, volume = 60, holdsVolume = false, soundFor = 'focus', family = 'Mélodies';
function nameSound() { $('#soundName').textContent = NAMES[picked[t.mode]]; }
function hear(id = picked[t.mode]) {
  if (player.dataset.name === id && !player.paused) return;
  player.dataset.name = id; player.src = `sons/${id}.m4a`;
  player.play().catch(e => { if (e.name !== 'AbortError') { soundOn = false; heard(); $('#soundName').textContent = 'Son indisponible'; } });
}
const heard = () => $('#mute').setAttribute('aria-pressed', soundOn);
function sound(on) { soundOn = on; if (on) hear(); else player.pause(); heard(); }
function choose(id, mode) { picked[mode] = id; soundOn = true; hear(id); nameSound(); heard(); drawSounds(); }
$('#mute').onclick = () => sound(!soundOn);
function drawSounds() {
  $$('[data-for]').forEach(b => b.setAttribute('aria-pressed', b.dataset.for === soundFor));
  $('#tabs').replaceChildren(...Object.keys(FAMILIES).map(f => { const b = el('button', { textContent: f, onclick: () => { family = f; drawSounds(); $('#sounds').scrollTop = 0; } }); b.setAttribute('aria-pressed', f === family); return b; }));
  const top = $('#sounds').scrollTop;
  $('#sounds').replaceChildren(...Object.entries(FAMILIES[family]).map(([id, name]) => { const b = el('button', { textContent: name, title: name, onclick: () => { choose(id, soundFor); } }); b.setAttribute('aria-pressed', picked[soundFor] === id); return b; }));
  $('#sounds').scrollTop = top;
}
function soundPage(mode = t.mode) { soundFor = mode; family = familyOf(picked[mode]); page('sounds'); drawSounds(); $('#sounds [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); }
$('#soundPage').onclick = () => soundPage();
$$('[data-for]').forEach(b => b.onclick = () => soundPage(b.dataset.for));
$$('.back').forEach(b => b.onclick = () => page('main'));

function setVolume(v) { volume = clamp(Math.round(v), 0, 100); player.volume = (volume / 100) ** 1.5; $('#volume b').style.width = `${volume}%`; $('#volume').setAttribute('aria-valuenow', volume); }
const slide = e => { const r = $('#volume').getBoundingClientRect(), pad = 4 * r.width / $('#volume').offsetWidth; setVolume((e.clientX - r.left - pad) / (r.width - 2 * pad) * 100); };
$('#volume').addEventListener('pointerdown', e => { holdsVolume = true; $('#volume').setPointerCapture(e.pointerId); $('#volume').classList.toggle('held', e.pointerType !== 'mouse'); slide(e); });
$('#volume').addEventListener('pointermove', e => holdsVolume && slide(e));
for (const n of ['pointerup', 'pointercancel']) $('#volume').addEventListener(n, () => { holdsVolume = false; $('#volume').classList.remove('held'); });
$('#volume').addEventListener('keydown', e => { const m = step(e); if (m) { e.preventDefault(); setVolume(volume + m * 5); } });
function chime() {
  try {
    const a = new AudioContext(), now = a.currentTime;
    [660, 880, 1320].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, now + i * .16); g.gain.linearRampToValueAtTime(.12, now + i * .16 + .01); g.gain.exponentialRampToValueAtTime(.0001, now + i * .16 + 1.2); o.connect(g).connect(a.destination); o.start(now + i * .16); o.stop(now + i * .16 + 1.3); });
    setTimeout(() => a.close(), 2500);
  } catch { /* sans son, l'île s'ouvre quand même */ }
}

/* Les tâches */
const tasks = [{ title: 'Maths', count: 6, now: true }, { title: 'Physique', count: 4 }, { title: 'Lire 20 pages', count: 2, done: true }];
function drawTasks() {
  const now = tasks.find(k => k.now);
  $('#taskName').textContent = now?.title ?? 'Choisir une tâche';
  const rows = [...tasks.filter(k => !k.done), ...tasks.filter(k => k.done)].map(k => {
    const tick = el('button', { className: 'tick', textContent: k.done ? '✓' : '', onclick: () => { k.done = !k.done; if (k.done) k.now = false; drawTasks(); } });
    tick.setAttribute('aria-pressed', !!k.done); tick.setAttribute('aria-label', `${k.done ? 'Rouvrir' : 'Terminer'} ${k.title}`);
    const pick = el('button', { className: 'pick', disabled: !!k.done, onclick: () => { tasks.forEach(o => o.now = o === k); drawTasks(); } }, k.title);
    if (k.now) pick.append(el('em', { textContent: 'en cours' }));
    return el('li', { className: `${k.now ? 'now' : ''} ${k.done ? 'done' : ''}` }, tick, pick);
  });
  $('#tasks').replaceChildren(...rows);
  if (book === 'tasks') drawBook();
}
$('#task').onclick = () => { page('tasks'); drawTasks(); };
$('#addTask').onsubmit = e => {
  e.preventDefault(); const box = $('#addTask input'), title = box.value.trim(); if (!title) return;
  tasks.forEach(k => k.now = false); tasks.unshift({ title, count: 0, now: true }); box.value = ''; drawTasks(); $('#tasks').scrollTop = 0;
};

/* La fenêtre « Tâches et rapport ». Les jours passés sont un exemple ; tes focus d'ici s'y ajoutent. */
let book = 'report';
const DAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'], today = (new Date().getDay() + 6) % 7;
const week = [110, 85, 140, 60, 125, 35, 50].map((v, i) => i < today ? v : i === today ? 40 : null), before = [75, 100, 90, 95, 70, 20, 60];
const byTask = { Maths: 0, Physique: 0, 'Sans tâche': 0 };
week.forEach((v, i) => { if (v) { const a = Math.round(v * .5), b = Math.round(v * (i % 2 ? .3 : .2)); byTask.Maths += a; byTask.Physique += b; byTask['Sans tâche'] += v - a - b; } });
let finished = 3 * (today + 1);
const lasts = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
function worked(minutes, title = 'Sans tâche') { week[today] += minutes; byTask[title] = (byTask[title] ?? 0) + minutes; finished++; drawBook(); }
function drawBook() {
  $$('[data-book]').forEach(b => b.setAttribute('aria-pressed', b.dataset.book === book));
  const sheet = $('#sheet');
  if (book === 'tasks') return sheet.replaceChildren(...tasks.map(k => el('div', { className: `line-task ${k.now ? 'now' : ''}` }, k.title, el('span', { textContent: `${k.done ? 'finie, ' : ''}${k.count} focus` }))));
  const sum = week.reduce((a, v) => a + (v ?? 0), 0), top = Math.max(180, Math.ceil(Math.max(...week, ...before) / 60) * 60), W = 540, H = 120, L = 30;
  const x = i => L + 12 + i * (W - L - 24) / 6, y = v => H - v / top * H, line = a => a.map((v, i) => v == null ? '' : `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('');
  const grid = Array.from({ length: top / 60 + 1 }, (_, h) => h).filter(h => top <= 300 || h % 2 === 0).map(h => `<path d="M${L} ${y(h * 60)}H${W}" stroke="#fff" opacity=".1"/><text x="0" y="${y(h * 60) + 4}">${h} h</text>`).join('');
  sheet.innerHTML = `<div class="figures"><div><b>${lasts(sum)}</b><span>de travail</span></div><div><b>${finished}</b><span>focus finis</span></div><div><b>${lasts(Math.round(sum / (today + 1)))}</b><span>par jour</span></div><div><b>${lasts(12 * (today + 1))}</b><span>de temps perdu</span></div></div>
  <div class="chart"><svg viewBox="0 -8 ${W} ${H + 30}" role="img" aria-label="Travail par jour cette semaine : ${week.map((v, i) => v == null ? '' : `${DAYS[i]} ${lasts(v)}`).filter(Boolean).join(', ')}">${grid}<path d="${line(before)}" fill="none" stroke="#a6a8a4" stroke-width="1.5" stroke-dasharray="3 4"/><path d="${line(week)}" fill="none" stroke="var(--focus)" stroke-width="2" stroke-linejoin="round"/><circle cx="${x(today)}" cy="${y(week[today])}" r="4.5" fill="var(--focus)"/>${DAYS.map((d, i) => `<text x="${x(i)}" y="${H + 18}" text-anchor="middle">${d}</text>`).join('')}</svg><div class="tip" hidden></div></div>
  <div class="legend"><span><i></i>Cette semaine</span><span><i class="before"></i>Semaine d’avant</span></div><div id="meters"></div><small>Une semaine d’exemple. Les focus que tu finis ici s’y ajoutent.</small>`;
  const most = Math.max(...Object.values(byTask));
  $('#meters').append(...Object.entries(byTask).filter(([, m]) => m).sort((a, b) => b[1] - a[1]).map(([name, m]) => { const fill = el('b'); fill.style.width = `${m / most * 100}%`; return el('div', { className: 'meter' }, el('span', { textContent: name }), el('i', {}, fill), el('span', { textContent: lasts(m) })); }));
  $('#meters').append(el('br'));
  const chart = $('.chart'), tip = $('.tip');
  chart.onpointermove = e => {
    const r = chart.getBoundingClientRect(), i = clamp(Math.round(((e.clientX - r.left) / r.width * W - L - 12) / ((W - L - 24) / 6)), 0, 6);
    tip.hidden = false; tip.style.left = `${clamp(x(i) / W * 100, 16, 84)}%`; tip.textContent = `${DAYS[i]} ${week[i] == null ? '' : lasts(week[i]) + ', '}avant : ${lasts(before[i])}`;
  };
  chart.onpointerleave = () => tip.hidden = true;
}
$$('[data-book]').forEach(b => b.onclick = () => { book = b.dataset.book; drawBook(); });

/* Les fenêtres */
const wins = Object.fromEntries($$('.win').map(w => [w.dataset.win, w])); let level = 1;
function front(w) {
  w.style.zIndex = ++level; Object.values(wins).forEach(o => o.classList.toggle('front', o === w));
  $('#appName').textContent = w.dataset.title;
}
function shown() { return Object.values(wins).filter(w => !w.hidden && !w.classList.contains('away')); }
function next() { const w = shown().sort((a, b) => b.style.zIndex - a.style.zIndex)[0]; if (w) front(w); else $('#appName').textContent = 'Bureau'; }
function launch(name) {
  const w = wins[name];
  if (w.hidden) { w.hidden = false; w.classList.add('away'); void w.offsetWidth; }
  w.inert = false; w.classList.remove('away'); front(w); lamps();
}
function away(w, closed) { w.inert = true; w.classList.add('away'); setTimeout(() => { if (closed && w.classList.contains('away')) w.hidden = true; lamps(); }, calm ? 0 : 280); next(); }
function shift(w, dx, dy) {
  const s = screen_.getBoundingClientRect(), r = w.getBoundingClientRect();
  // Le titre reste toujours attrapable.
  dx = clamp(dx, s.left + 90 - r.right, s.right - 90 - r.left); dy = clamp(dy, s.top + 50 - r.top, s.bottom - 110 - r.top);
  w.at = [(w.at?.[0] ?? 0) + dx, (w.at?.[1] ?? 0) + dy]; w.style.transform = `translate(${w.at[0]}px, ${w.at[1]}px)`;
}
for (const w of Object.values(wins)) {
  for (const [color, label, act] of [['#ff5f57', 'Fermer', () => away(w, true)], ['#febc2e', 'Réduire dans le Dock', () => away(w)], ['#28c840', 'Agrandir', () => w.classList.toggle('full')]]) {
    const b = el('button', { onclick: act }); b.style.setProperty('--c', color); b.setAttribute('aria-label', `${label} ${w.dataset.title}`); w.querySelector('.lights').append(b);
  }
  // Le coin en bas à droite change la taille.
  const size = el('div', { className: 'size' }); let pull = null; w.append(size);
  size.addEventListener('pointerdown', e => { pull = [e.clientX - w.offsetWidth, e.clientY - w.offsetHeight]; size.setPointerCapture(e.pointerId); e.preventDefault(); });
  size.addEventListener('pointermove', e => {
    if (!pull) return;
    const s = screen_.getBoundingClientRect(), r = w.getBoundingClientRect();
    w.style.width = `${clamp(e.clientX - pull[0], 240, Math.max(240, s.right - 8 - r.left))}px`; w.style.height = `${clamp(e.clientY - pull[1], 150, Math.max(150, s.bottom - 8 - r.top))}px`;
  });
  for (const n of ['pointerup', 'pointercancel']) size.addEventListener(n, () => pull = null);
  w.addEventListener('pointerdown', () => front(w)); w.addEventListener('focusin', () => front(w));
  const bar = w.querySelector('header'); let hold = null;
  bar.addEventListener('pointerdown', e => { if (e.target.closest('button') || w.classList.contains('full')) return; hold = [e.clientX, e.clientY]; bar.setPointerCapture(e.pointerId); });
  bar.addEventListener('pointermove', e => { if (hold) { shift(w, e.clientX - hold[0], e.clientY - hold[1]); hold = [e.clientX, e.clientY]; } });
  for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => hold = null);
  bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) w.classList.toggle('full'); });
}

/* Le Dock : mes dessins, pas ceux d'Apple. */
const tile = (a, b, inside) => `<svg viewBox="0 0 52 52" aria-hidden="true"><defs><linearGradient id="g${a.slice(1)}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="52" height="52" rx="13" fill="url(#g${a.slice(1)})"/>${inside}</svg>`;
const pixels = (rows, size, ox, oy, colors) => rows.map((r, y) => [...r].map((p, x) => colors[p] ? `<rect x="${ox + x * size}" y="${oy + y * size}" width="${size + .3}" height="${size + .3}" fill="${colors[p]}"/>` : '').join('')).join('');
const APPS = [
  ['Notes', () => launch('notes'), 'notes', tile('#fffdf4', '#e9e4d2', '<path d="M0 15V13A13 13 0 0 1 13 0H39A13 13 0 0 1 52 13V15z" fill="#f5c542"/><path d="M11 25h30M11 33h30M11 41h19" stroke="#8d8874" stroke-width="2.6" stroke-linecap="round"/>')],
  ['CHATEMPS', () => { launch('book'); }, 'book', tile('#c9e24f', '#8fae2b', pixels(['o..o', 'oooo', 'eoeo', 'ooop'], 8, 10, 11, { o: '#0d0d0d', e: '#f3ffb8', p: '#ff8c99' }))],
  ['Sons', () => { soundPage(); open(true); leave(5000); }, '', tile('#7a5cff', '#4526c9', pixels(['.####', '.#..#', '.#..#', '##.##', '##.##'], 6, 11, 11, { '#': '#fff' }))],
  ['Fond d’écran', () => launch('wallpaper'), 'wallpaper', tile('#8fd3ff', '#3f8fe0', '<circle cx="37" cy="16" r="5.5" fill="#fff3a8"/><path d="M0 40l14-15 11 11 9-8 18 16A13 13 0 0 1 39 52H13A13 13 0 0 1 0 39z" fill="#1f5d3a"/>')],
];
for (const [name, act, win, art] of APPS) {
  const b = el('button', { innerHTML: art, onclick: () => { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); act(); } }, el('span', { textContent: name }));
  b.dataset.app = win; $('#dock').append(b);
}
function lamps() { $$('#dock button').forEach(b => b.classList.toggle('lit', !!b.dataset.app && !wins[b.dataset.app].hidden)); }

/* Les menus */
const topWin = () => $('.win.front:not(.away):not([hidden])');
const MENUS = {
  'Fichier': [['Nouvelle tâche', () => { page('tasks'); drawTasks(); open(true); $('#addTask input').focus({ preventScroll: true }); }], ['Fermer la fenêtre', () => topWin() && away(topWin(), true)]],
  'Minuteur': [['Lancer ou arrêter', () => { toggle(); open(true); leave(2500); }], ['Accélérer le temps', () => { speed(t.speed === 1); if (t.speed > 1 && !t.on) toggle(); }], ['Remettre à zéro', reset], ['Passer au focus', () => select('focus')], ['Passer à la pause', () => select('pause')]],
  'Fenêtre': [['Notes', () => launch('notes')], ['Tâches et rapport', () => launch('book')], ['Fond d’écran', () => launch('wallpaper')], ['Remettre l’île à sa place', () => { homes.mac = 1; open(false); glide(allow(1, width(false))); }]],
};
function shutMenus() { $$('.menu ul').forEach(u => u.hidden = true); $$('.menu > button').forEach(b => b.setAttribute('aria-expanded', false)); }
for (const [name, items] of Object.entries(MENUS)) {
  const list = el('ul', { hidden: true }, ...items.map(([label, act]) => el('li', {}, el('button', { textContent: label, onclick: () => { shutMenus(); act(); } }))));
  const show = () => { shutMenus(); list.hidden = false; head.setAttribute('aria-expanded', true); };
  const head = el('button', { textContent: name, onclick: () => list.hidden ? show() : shutMenus(), onpointerenter: e => { if (e.pointerType === 'mouse' && $('.menu [aria-expanded=true]')) show(); } });
  head.setAttribute('aria-expanded', false); $('#menus').append(el('div', { className: 'menu' }, head, list));
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('.menu')) shutMenus(); });

/* Le fond d'écran */
for (const [name, hue] of TONES) {
  const b = el('button', { onclick: () => { paint(hue); } });
  b.dataset.hue = hue; b.setAttribute('aria-label', name); b.style.background = `linear-gradient(120deg, ${oklch(.78, .1, hue)}, ${oklch(.42, .06, hue)})`; $('#papers').append(b);
}

/* La vie de la page */
const born = performance.now() - 3000, date = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
function live() {
  if (t.on) { if (left() <= 0) finish(); else show(); }
  if (document.hidden) return;
  const time = (performance.now() - born) / 1000, sleeps = t.mode === 'pause', walk = calm ? { place: .2, left: false, walks: false } : stroll(time);
  const pose = sleeps ? 'sleep' : walk.walks ? 'walk' : 'sit', frame = calm ? 0 : Math.floor(time * (pose === 'walk' ? 6 : 1));
  const spot = sleeps ? .15 : walk.place, flip = !sleeps && walk.left;
  stand(cat, big, pose, frame, spot * ($('#title').offsetWidth - cat.offsetWidth), 0, flip, time);
  const edge = island.classList.contains('open') ? 20 : 8;
  drawCat(little, pose, frame);
  little.style.transform = `translateX(${edge + spot * (island.offsetWidth - 2 * edge - 21)}px) scaleX(${flip ? -1 : 1})`;
  write('wall', date.format(new Date()), v => $('#wall').textContent = v);
  weather(time);
}
setInterval(live, 125);

drawCat($('#barCat'), 'sit', 1);
paint(118); dusk(); page('main'); drawTasks(); drawBook(); setVolume(60); heard(); launch('notes'); show(); dockIsland(true); place(); live();
