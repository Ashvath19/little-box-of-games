import { el, shuffle } from '../dom.js';

const PICTURES = [['🍎', 'apple'], ['🚲', 'bicycle'], ['🐙', 'octopus'], ['🌵', 'cactus'], ['🎈', 'balloon'], ['🧦', 'socks'], ['🔔', 'bell'], ['🍩', 'doughnut']];

export default function create(ctx) {
  const deck = shuffle([...PICTURES, ...PICTURES]);
  const done = new Set();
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
      if (deck[up[0]] === deck[up[1]]) { up.forEach((n) => done.add(n)); up = []; } else ctx.after(850, () => { up = []; render(); });
    }
    render();
    if (done.size === deck.length) ctx.end({ title: 'All matched', detail: `You found every pair in ${moves} moves.`, score: moves });
  }
  function render() {
    cells.forEach((cell, i) => {
      const seen = done.has(i) || up.includes(i);
      cell.textContent = seen ? deck[i][0] : '';
      cell.className = done.has(i) ? 'done' : seen ? 'up' : '';
      cell.setAttribute('aria-label', `Card ${i + 1}, ${seen ? deck[i][1] : 'face down'}${done.has(i) ? ', matched' : ''}`);
    });
    ctx.setStatus(`${done.size / 2} of ${PICTURES.length} pairs found.`);
  }
  render();
}
