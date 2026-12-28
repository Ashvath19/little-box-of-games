import { GROUPS } from './games.js';
import { el } from './dom.js';
import { getBest } from './scores.js';

function trayText(game) {
  if (!game.better) return 'Ready to play';
  const best = getBest(game.slug);
  return best === null ? 'No score yet' : `Best ${best}${game.unit}`;
}

function matchbox(game) {
  const art = el('span', { className: 'art' });
  art.innerHTML = game.art; // our own SVG from games.js
  const link = el('a', { className: 'box', href: `games/${game.slug}.html` },
    el('span', { className: 'tray' }, trayText(game)),
    el('span', { className: 'sleeve' }, art,
      el('span', { className: 'name' }, game.name),
      el('span', { className: 'blurb' }, game.blurb)));
  link.style.setProperty('--box', game.color);
  link.style.setProperty('--box-ink', game.ink);
  return el('li', {}, link);
}

const render = () => document.querySelector('#shelves').replaceChildren(...GROUPS.map((group) =>
  el('section', {}, el('h2', {}, group.name), el('ul', { className: 'shelf' }, ...group.games.map(matchbox)))));

render();
// Refresh the scores when the browser restores this page after "Back".
addEventListener('pageshow', (e) => { if (e.persisted) render(); });
