/** The menu: levels, the locker, the lifetime numbers, options and controls; and getting about any of it with a controller or the arrows. */
import { LEVELS, LEVEL_ORDER, LOCKER, SLOTS, STATS, STAYS, describe, isOpen, itemOf, levelOpen, medalsAt, progressOf } from './progress.js';

const $ = (id) => document.getElementById(id), number = (v) => Math.round(v).toLocaleString('en-US');
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k in e && !k.includes('-')) e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter((o) => o !== null && o !== undefined && o !== false));
  return e;
}
const TABS = { play: 'Levels', locker: 'Locker', stats: 'Stats', options: 'Options', controls: 'Controls' };

/** `on` has what is done about it: level, wear, setting, reset, look (what of him to show, or null), sound. */
export function createMenu({ save, pad, on }) {
  const root = $('menu'), body = $('menubody'), tabs = $('menutabs'), d = () => save.data;
  let tab = null, page = 'bat', back = null, sure = false;
  const under = ['title', 'card', 'paused'].map($);

  /** Draws the page over, and leaves the focus where it was. */
  function draw() {
    const key = document.activeElement?.dataset?.key, top = body.scrollTop;
    for (const b of tabs.children) b.setAttribute('aria-selected', String(b.value === tab));
    body.replaceChildren(...[PAGES[tab]()].flat().filter(Boolean));
    body.scrollTop = top;
    if (key) root.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }
  const seg = (name, now, options, pick) => el('div', { class: 'seg', role: 'group', 'aria-label': name }, options.map(([v, label]) => el('button', { type: 'button', 'aria-pressed': String(v === now), 'data-key': `${name}${v}`, onclick: () => { on.sound(); pick(v); draw(); } }, label)));
  const row = (label, note, control) => el('div', { class: 'row' }, el('span', {}, label, note && el('small', {}, note)), control);
  const swatch = (colors) => el('i', { class: 'swatch' }, colors.map((c) => { const i = el('i'); i.style.background = c; return i; }));

  const PAGES = {
    play: () => [
      el('p', {}, `Every game is three sectors of ${d().settings.stay} pitches. A medal at one level opens the next.`),
      el('div', { class: 'levels' }, LEVEL_ORDER.map((id, i) => {
        const L = LEVELS[id], open = levelOpen(d().medals, id), m = medalsAt(id, d().settings.stay), medal = d().medals[id];
        return el('button', { type: 'button', class: 'item', disabled: !open, 'aria-pressed': String(d().level === id), 'data-key': id, onclick: () => { on.sound(); on.level(id); draw(); } },
          el('b', {}, L.name, medal && el('span', { class: `medal ${medal}` }, medal)),
          el('small', {}, open ? (i ? `Pitches ${Math.round((1 / L.pace - 1) * 100)}% faster` : 'Where everyone starts') : `Opens with a medal at ${LEVELS[LEVEL_ORDER[i - 1]].name}`),
          el('small', {}, `Bronze ${number(m.bronze)}, silver ${number(m.silver)}, gold ${number(m.gold)}`),
          el('small', {}, `Best: ${number(d().best[`${id}.remote`] ?? 0)} remote, ${number(d().best[`${id}.auto`] ?? 0)} auto`));
      })),
      ['title', 'over'].includes(on.phase()) ? null : el('p', { class: 'dim' }, 'A new level starts with your next game.'),
    ],
    locker: () => {
      const news = save.news(), held = itemOf(page, d().loadout[page]);
      return [
        el('div', { class: 'seg slots', role: 'group', 'aria-label': 'Locker shelf' }, Object.entries(SLOTS).map(([k, name]) => el('button', { type: 'button', 'aria-pressed': String(k === page), 'data-key': `slot${k}`, onclick: () => { on.sound(); shelf(k); } }, name, news.some((n) => n.startsWith(`${k}:`)) && el('span', { class: 'dot', 'aria-label': ', something new' })))),
        el('div', { class: 'items' }, LOCKER[page].map((o) => {
          const open = isOpen(d(), page, o), p = progressOf(d().stats, o), bar = el('i', { class: 'bar' }, el('i'));
          bar.firstChild.style.width = `${p.part * 100}%`;
          // (Not disabled, so that a controller can stop at it and read what it wants.)
          return el('button', { type: 'button', class: `item${open ? '' : ' locked'}`, 'aria-pressed': String(d().loadout[page] === o.id), 'aria-disabled': String(!open), 'data-key': o.id, onclick: () => { if (!open) return; on.sound(); on.wear(page, o.id); draw(); } },
            swatch(o.shows), el('b', {}, o.name, news.includes(`${page}:${o.id}`) && el('span', { class: 'new' }, 'New')),
            open ? (o.about && el('small', {}, o.about)) : [el('small', {}, `${describe(o.req)}${p.need > 1 ? ` (${number(p.have)} of ${number(p.need)})` : ''}`), bar]);
        })),
        page === 'fire' && el('p', { class: 'dim' }, held && 'For good and perfect hits. Nova hits and the Nuclear bat burn their own color.'),
      ];
    },
    stats: () => [
      el('div', { class: 'tiles' }, Object.entries(STATS).map(([k, name]) => el('div', {}, el('b', {}, number(d().stats[k])), el('span', {}, name)))),
      el('p', { class: 'dim' }, `In the locker: ${Object.entries(LOCKER).reduce((n, [s, l]) => n + l.filter((o) => isOpen(d(), s, o)).length, 0)} of ${Object.values(LOCKER).flat().length}`),
    ],
    options: () => {
      const s = d().settings;
      const range = (k, label, note, min = 0, max = 1) => { const out = el('output', {}, `${Math.round(s[k] * 100)}%`); return row(label, note, el('div', { class: 'range' }, el('input', { type: 'range', min, max, step: 0.1, value: s[k], 'aria-label': label, 'data-key': k, oninput: (e) => { on.setting(k, Number(e.target.value)); out.textContent = `${Math.round(s[k] * 100)}%`; }, onchange: () => on.sound() }), out)); };
      const flip = (k, label, note) => row(label, note, el('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(s[k]), 'aria-label': label, 'data-key': k, onclick: () => { on.setting(k, !s[k]); on.sound(); draw(); } }, el('i')));
      const pick = (k, label, note, options) => row(label, note, seg(label, s[k], options, (v) => on.setting(k, v)));
      return [
        el('h3', {}, 'Game'), pick('stay', 'Pitches in each sector', 'How long before you move on to a new place. Counts from your next game.', STAYS.map((n) => [n, String(n)])),
        flip('zone', 'Strike zone', 'The grid over the plate that you aim your bat in'),
        flip('slowmo', 'Slow motion', 'On contact, and when something shatters'),
        el('h3', {}, 'Sound'), range('music', 'Music'), range('sfx', 'Effects'),
        el('h3', {}, 'Aiming'), range('sense', 'Speed', 'Of the satellite, and of his turning', 0.4, 2), flip('invert', 'Invert up and down', 'When you fly the satellite'), flip('rumble', 'Controller vibration'),
        el('h3', {}, 'Picture'), pick('quality', 'Detail', 'Auto follows what this machine can keep up with', [['auto', 'Auto'], ['sharp', 'Sharp'], ['fast', 'Fast']]), range('shake', 'Camera shake'), flip('flashing', 'Flashes'), flip('rush', 'Speed blur', 'The stretch and blur of a fast ball'),
        el('h3', {}, 'Progress'), row('Erase progress', 'Everything unlocked, medals and best scores', el('button', { type: 'button', class: 'erase', 'data-key': 'erase', onclick: () => { if (sure) on.reset(); sure = !sure; draw(); } }, sure ? 'Press again to erase' : 'Erase')),
      ];
    },
    controls: () => {
      const n = pad.names, table = (rows) => el('dl', { class: 'keys' }, rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
      return [
        el('h3', {}, 'Controller'), table([['Left stick, D-pad', 'Fly the satellite, or turn. Once it throws, aim the bat (remote). Steer the ball.'], ['Right stick', 'Aim the bat in the strike zone, any time'], [`Hold ${n.lb}`, 'Aim faster'], [n.a, 'Throw, swing, choose'], [`${n.x}, ${n.rt}`, 'Throw, swing'], [`${n.lb}, ${n.rb}`, 'Change bats; change pages here'], [n.y, 'Locker'], [n.view, 'Remote or auto'], [n.menu, 'Start, pause'], [n.b, 'Back']]),
        el('p', { class: 'dim' }, pad.connected ? 'Controller connected.' : 'Connect one, click the game, then press any button on it.'),
        el('h3', {}, 'Mouse and keys'), table([['Mouse, arrows', 'Aim the bat in the strike zone'], ['Drag, WASD', 'Fly the satellite, turn'], ['Click, Space', 'Throw; swing as the ring closes'], ['Mouse, WASD', 'Steer the ball in flight'], ['B', 'Change bats'], ['M', 'Remote or auto'], ['L', 'Locker'], ['Esc, P', 'Pause, back']]),
        el('h3', {}, 'Touch'), table([['Drag', 'Fly the satellite, turn, steer the ball'], ['Tap', 'Throw; then tap where the ball will cross, as its ring closes']]),
      ];
    },
  };
  function shelf(k) { page = k; body.scrollTop = 0; draw(); save.looked(k); badge(); on.look(k); }
  function badge() { const n = save.news().length; for (const b of document.querySelectorAll('[data-open=locker]')) { let i = b.querySelector('.badge'); if (!i) { i = el('i', { class: 'badge' }); b.append(i); } i.hidden = !n; i.textContent = n; } }

  /** What can be stopped at, in what is in front. */
  const scope = () => (tab ? root : ['paused', 'card', 'title'].map($).find((s) => !s.hidden && !s.classList.contains('off')) ?? null);
  const stops = (s) => [...s.querySelectorAll('button:not(:disabled), input')].filter((e) => e.getClientRects().length && !(s === root && e.parentNode === tabs));
  const focus = (e) => { e?.focus({ preventScroll: true }); e?.scrollIntoView({ block: 'nearest' }); };

  const menu = {
    get open() { return Boolean(tab); }, get tab() { return tab; }, scope, badge, draw() { if (tab) draw(); },
    show(name, at) {
      if (!tab) back = document.activeElement;
      tab = name; sure = false; body.scrollTop = 0;
      root.hidden = false; $('game').classList.add('menued');
      for (const s of under) s.inert = true;
      if (name === 'locker') shelf(at ?? page); else { draw(); on.look(null); }
      if (!root.contains(document.activeElement) || !document.activeElement.getClientRects().length) focus(name === 'locker' ? body.querySelector('.item[aria-pressed=true]') : stops(root).find((e) => body.contains(e)) ?? $('menuback'));
    },
    close() {
      if (!tab) return;
      tab = null; root.hidden = true; $('game').classList.remove('menued');
      for (const s of under) s.inert = s.classList.contains('off');
      on.look(null);
      (back?.getClientRects?.().length ? back : scope()?.querySelector('.big'))?.focus?.({ preventScroll: true });
    },
    turn(by) { const all = Object.keys(TABS); on.sound(); menu.show(all[(all.indexOf(tab) + by + all.length) % all.length]); focus(stops(root).find((e) => body.contains(e)) ?? $('menuback')); },
    /** Moves the focus to whatever lies nearest that way, or moves a slider. */
    move(dx, dy) {
      const s = scope(), all = s ? stops(s) : [], now = all.includes(document.activeElement) ? document.activeElement : null;
      if (!all.length) return;
      if (!now) { focus(s.querySelector('.big:not(:disabled)') ?? all[0]); return; }
      if (dx && now.type === 'range') { if (dx > 0) now.stepUp(); else now.stepDown(); now.dispatchEvent(new Event('input')); return; }
      const r = now.getBoundingClientRect(), gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
      let top = null, least = Infinity;
      for (const e of all) {
        if (e === now) continue;
        const o = e.getBoundingClientRect(), way = dx ? (dx > 0 ? o.left - r.right : r.left - o.right) : dy > 0 ? o.top - r.bottom : r.top - o.bottom;
        if (way < -6) continue;
        const across = dx ? gap(r.top, r.bottom, o.top, o.bottom) : gap(r.left, r.right, o.left, o.right), slant = dx ? Math.abs(o.top - r.top) : Math.abs(o.left - r.left);
        if (dx && across > 0) continue;
        const cost = way + across * 0.6 + slant * 0.02;
        if (cost < least) { least = cost; top = e; }
      }
      if (top) focus(top); else if (dy < 0 && s === root) body.scrollTo?.(0, 0); else if (dy) body.scrollBy?.(0, dy * 80);
    },
    press() { const s = scope(), e = document.activeElement; if (s && e && stops(s).includes(e)) { if (e.type !== 'range') e.click(); } else if (s) focus(s.querySelector('.big:not(:disabled)') ?? stops(s)[0]); },
  };
  tabs.append(...Object.entries(TABS).map(([k, name]) => el('button', { type: 'button', role: 'tab', value: k, onclick: () => { on.sound(); menu.show(k); } }, name)));
  $('menuback').addEventListener('click', () => { on.sound(); menu.close(); });
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-open]'); if (b) { on.sound(); menu.show(b.dataset.open); } });
  badge();
  return menu;
}
