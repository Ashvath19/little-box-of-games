import { el, shuffle } from '../dom.js';
import { flip as turnOver, hop, pop, shake } from '../motion.js';

const PICTURES = [['🍎', 'apple'], ['🚲', 'bicycle'], ['🐙', 'octopus'], ['🌵', 'cactus'], ['🎈', 'balloon'], ['🧦', 'socks'], ['🔔', 'bell'], ['🍩', 'doughnut']];

export default function create(ctx) {
  const deck = shuffle([...PICTURES, ...PICTURES]);
  const done = new Set();
  const shown = deck.map(() => '');
  let up = [], moves = 0;
  const cells = deck.map((_, i) => ctx.button('', () => flip(i)));
  const board = el('div', { className: 'grid pairs' }, ...cells);
  board.style.setProperty('--cols', 4);
  ctx.stage.append(board);
  ctx.gridNav(cells, 4);

  function flip(i) {
    if (up.length === 2 || up.includes(i) || done.has(i)) return;
    up.push(i);
    if (up.length === 2) {
      ctx.setScore(++moves);
      if (deck[up[0]] === deck[up[1]]) {
        up.forEach((n, at) => { done.add(n); setTimeout(() => hop(cells[n]), 300 + at * 80); });
        up = [];
      } else {
        const wrong = [...up];
        ctx.after(480, () => wrong.forEach((n) => shake(cells[n])));
        ctx.after(900, () => { up = []; render(); });
      }
    }
    render();
    if (done.size === deck.length) ctx.end({ title: 'All matched', detail: `You found every pair in ${moves} moves.`, score: moves, won: true, delay: 900 });
  }
  function render() {
    cells.forEach((cell, i) => {
      const seen = done.has(i) || up.includes(i);
      const look = done.has(i) ? 'done' : seen ? 'up' : '';
      if (look !== shown[i]) {
        shown[i] = look;
        turnOver(cell, () => { cell.textContent = shown[i] ? deck[i][0] : ''; cell.className = shown[i]; });
      }
      cell.setAttribute('aria-label', `Card ${i + 1}, ${seen ? deck[i][1] : 'face down'}${done.has(i) ? ', matched' : ''}`);
    });
    ctx.setStatus(`${done.size / 2} of ${PICTURES.length} pairs found.`);
  }
  render();
  cells.forEach((cell, i) => pop(cell, (i % 4 + Math.floor(i / 4)) * 35));
}
