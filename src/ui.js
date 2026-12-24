/** What is written over the picture. */
import { LEVELS, LEVEL_ORDER, SLOTS, itemOf, levelOpen, medalsAt } from './progress.js';

const $ = (id) => document.getElementById(id);
const number = (v) => Math.round(v).toLocaleString('en-US');

export function createUI() {
  const root = $('game'), ring = $('ring'), aim = $('aim'), tags = new Map();
  let shown = 0, score = 0;
  const again = (el, name) => { el.className = el.className.split(' ')[0]; void el.offsetWidth; el.classList.add('on', ...(name ? [name] : [])); };
  const distance = (p) => { const k = Math.hypot(...p.spec.at); return k >= 1000 ? `${(k / 1000).toFixed(1)}M km` : `${Math.round(k / 10) * 10}k km`; };
  const chart = $('radar'), pen = chart.getContext('2d');
  const ui = {
    /** The levels on the title, with a mark for each medal; `pick` is called with the one chosen. */
    levels(data, pick) {
      $('levels').replaceChildren(...LEVEL_ORDER.map((id) => {
        const b = document.createElement('button'), open = levelOpen(data.medals, id), medal = data.medals[id];
        b.type = 'button'; b.textContent = LEVELS[id].name; b.disabled = !open; b.setAttribute('aria-pressed', String(data.level === id));
        if (medal) { const i = document.createElement('span'); i.className = `medal ${medal}`; i.textContent = medal; b.append(i); }
        b.addEventListener('click', () => pick(id));
        return b;
      }));
    },
    toast(text, sub = '') {
      const t = document.createElement('div'), b = document.createElement('b');
      b.textContent = text; t.append(b, sub); $('toasts').append(t);
      while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
      setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4700);
    },
    news() {},
    mode(m) { for (const b of $('mode').children) b.setAttribute('aria-pressed', String(b.value === m)); },
    /** The sky from above, with what he faces at the top: how far round each thing is, and (squeezed) how far off. */
    radar(o) {
      chart.style.opacity = o ? 1 : 0;
      if (!o) return;
      const k = 2, R = 62;
      if (chart.width !== 264) chart.width = chart.height = 264;
      pen.setTransform(k, 0, 0, k, 132, 132); pen.clearRect(-66, -66, 132, 132);
      pen.fillStyle = 'rgba(8,12,26,.72)'; pen.beginPath(); pen.arc(0, 0, R + 3, 0, 7); pen.fill();
      pen.strokeStyle = 'rgba(255,255,255,.16)'; pen.lineWidth = 1; for (const r of [22, 42, R]) { pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.stroke(); }
      pen.fillStyle = 'rgba(111,220,255,.16)'; pen.beginPath(); pen.moveTo(0, 0); pen.arc(0, 0, R, o.face - o.view - 0.45 - Math.PI / 2, o.face - o.view + 0.45 - Math.PI / 2); pen.fill();
      for (const p of o.planets) { if (!p.alive) continue; const { x, y, z } = p.position, far = Math.hypot(x, y, z), a = Math.atan2(x, -z) - o.view, r = Math.min(R - 3, 10 + Math.log(far / 100) * 11.5), px = Math.sin(a) * r, py = -Math.cos(a) * r; pen.fillStyle = p === o.lock ? '#ffd24a' : p.spec.colors?.[1] ?? '#f6f1e6'; pen.beginPath(); pen.arc(px, py, p === o.lock ? 5 : 3.2, 0, 7); pen.fill(); if (p === o.lock) { pen.strokeStyle = '#ffd24a'; pen.lineWidth = 1.4; pen.beginPath(); pen.arc(px, py, 8, 0, 7); pen.stroke(); } }
      const s = o.sat - o.view; pen.save(); pen.rotate(s); pen.fillStyle = '#e8825c'; pen.fillRect(-9, -21, 18, 3.4); pen.fillRect(-2.5, -23.5, 5, 8); pen.restore();
      pen.fillStyle = '#f6f1e6'; pen.beginPath(); pen.arc(0, 0, 3.4, 0, 7); pen.fill();
    },
    /** Which way to turn to face the satellite: -1 left, 1 right, 0 as he is. */
    turn(way) { const el = $('turn'); el.hidden = !way; el.classList.toggle('right', way > 0); },
    root,
    loading(part) { $('bar').style.setProperty('--p', part); },
    ready() { $('start').disabled = $('auto').disabled = false; $('startword').textContent = 'Fly it yourself'; },
    failed(text) { $('startword').textContent = 'Can’t start'; $('pitchline').textContent = text; },
    title(on) { $('title').classList.toggle('off', !on); $('title').inert = !on; $('bug').hidden = on; $('tools').hidden = on; $('mode').hidden = on; if (on) { ui.radar(null); ui.turn(0); } root.classList.toggle('play', !on); },
    cine(on) { root.classList.toggle('cine', on); },
    sector(name) { $('sector').textContent = name; },
    balls(n, of) { $('balls').textContent = `Pitch ${n} of ${of}`; },
    score(v) { score = v; },
    mult(m) { $('mult').hidden = m < 2; $('mult').textContent = `×${m}`; },
    nova(v) { $('nova').style.setProperty('--v', Math.min(1, v)); $('nova').classList.toggle('full', v >= 1); $('nova').firstElementChild.textContent = v >= 1 ? 'Nova ready' : 'Nova'; },
    pitch(text) { $('pitch').textContent = text; again($('pitch')); },
    call(text, kind) { $('call').textContent = text; again($('call'), kind); },
    hint(text) { if (text) $('hint').textContent = text; $('hint').classList.toggle('on', Boolean(text)); },
    far(km) { $('far').hidden = km === null; if (km !== null) $('km').textContent = number(km); },
    broke(title, sub) { const b = $('break'); b.hidden = true; if (title) { void b.offsetWidth; b.hidden = false; b.firstElementChild.textContent = title; b.lastElementChild.textContent = sub; } },
    /** Where the ball will cross, on the screen, and how closed the ring is (1 is now). */
    ring(at, close = 0) { ring.hidden = !at; if (!at) return; ring.style.transform = `translate(${at.x}px, ${at.y}px)`; const c = ring.firstElementChild.style; c.setProperty('--s', Math.max(0.3, 1 + (1 - close) * 3.6)); c.setProperty('--o', Math.min(1, close * 3)); ring.classList.toggle('now', Math.abs(1 - close) < 0.05); },
    aim(at) { aim.hidden = !at; if (at) aim.style.transform = `translate(${at.x}px, ${at.y}px)`; },
    tag(planet, at, { near = false, locked = false } = {}) {
      let el = tags.get(planet);
      if (!at) { if (el) { el.remove(); tags.delete(planet); } return; }
      if (!el) { el = document.createElement('div'); el.className = 'tag'; el.append(document.createElement('b'), document.createElement('i')); el.firstChild.textContent = planet.spec.name; el.dataset.far = distance(planet); $('labels').append(el); tags.set(planet, el); }
      el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, 0)`;
      el.style.setProperty('--left', (planet.tough / planet.spec.tough).toFixed(2));
      el.classList.toggle('near', near); el.classList.toggle('locked', locked);
    },
    card({ rank, score: s, best, stats, medal, level, stay, opened, fresh }) {
      $('cardtitle').textContent = rank;
      $('cardscore').textContent = `${number(s)} points${best ? ', your best yet' : ''}`;
      $('stats').replaceChildren(...stats.flatMap(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; return [dt, dd]; }));
      const next = LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(level) + 1]], need = medalsAt(level, stay);
      $('cardmedal').textContent = medal ? `${medal[0].toUpperCase()}${medal.slice(1)} medal at ${LEVELS[level].name}${opened && next ? `. ${next.name} is open!` : ''}` : `${number(need.bronze)} wins bronze at ${LEVELS[level].name}`;
      $('cardmedal').className = medal ?? '';
      $('fresh').hidden = !fresh.length;
      $('fresh').textContent = `New in the locker: ${fresh.slice(0, 4).map(([slot, id]) => `${itemOf(slot, id).name} (${SLOTS[slot].toLowerCase()})`).join(', ')}${fresh.length > 4 ? ` and ${fresh.length - 4} more` : ''}`;
      $('card').hidden = false; $('bug').hidden = $('tools').hidden = $('mode').hidden = true; root.classList.remove('play');
      $('again').focus({ preventScroll: true });
    },
    closeCard() { $('card').hidden = true; $('mode').hidden = false; $('tools').hidden = $('bug').hidden = false; },
    paused(on) { $('paused').hidden = !on; root.classList.toggle('play', !on); if (on) $('resume').focus({ preventScroll: true }); },
    update(dt) { if (shown !== score) { shown += (score - shown) * Math.min(1, dt * 7); if (Math.abs(score - shown) < 1) shown = score; $('score').textContent = number(shown); } },
    number,
  };
  return ui;
}
