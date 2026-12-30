import { el, shuffle } from '../dom.js';
import { animate, pop, shake } from '../motion.js';

const N = 9, MINES = 10;
const around = (i) => {
  const x = i % N, y = Math.floor(i / N), list = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N) list.push((y + dy) * N + x + dx);
    }
  }
  return list;
};

export default function create(ctx) {
  const open = new Set(), flags = new Set();
  let mines = null, start = 0, flagMode = false, boom = -1, over = false;
  const looks = Array(N * N).fill('');
  const cells = Array.from({ length: N * N }, (_, i) => ctx.button('', () => (flagMode ? flag(i) : dig(i))));
  const board = el('div', { className: 'grid mines' }, ...cells);
  board.style.setProperty('--cols', N);
  const flagBtn = ctx.button('Flag mode: off', () => {
    flagMode = !flagMode;
    flagBtn.textContent = `Flag mode: ${flagMode ? 'on' : 'off'}`;
    flagBtn.setAttribute('aria-pressed', String(flagMode));
  });
  ctx.stage.append(board, flagBtn);
  cells.forEach((cell, i) => ctx.on(cell, 'contextmenu', (e) => { e.preventDefault(); flag(i); }));
  ctx.gridNav(cells, N);
  ctx.onKey((k) => {
    const i = cells.indexOf(document.activeElement);
    if (k.toLowerCase() !== 'f' || i < 0) return false;
    flag(i);
    return true;
  });
  const seconds = () => Math.floor((performance.now() - start) / 1000);
  const tick = () => { ctx.setScore(seconds()); ctx.after(250, tick); };
  const count = (i) => around(i).filter((n) => mines.has(n)).length;

  function flag(i) {
    if (open.has(i)) return;
    if (!flags.delete(i)) flags.add(i);
    render();
  }
  function dig(i) {
    if (flags.has(i)) return;
    if (!mines) { // the first square and its neighbours are always clear
      const safe = new Set([i, ...around(i)]);
      mines = new Set(shuffle(cells.map((_, n) => n).filter((n) => !safe.has(n))).slice(0, MINES));
      start = performance.now();
      tick();
    }
    let queue = [i];
    if (open.has(i)) { // clicking a satisfied number opens the rest around it
      if (!count(i) || around(i).filter((n) => flags.has(n)).length !== count(i)) return;
      queue = around(i).filter((n) => !flags.has(n) && !open.has(n));
    }
    while (queue.length) {
      const n = queue.pop();
      if (open.has(n) || flags.has(n)) continue;
      if (mines.has(n)) { boom = n; break; }
      open.add(n);
      if (count(n) === 0) queue.push(...around(n));
    }
    over = boom >= 0 || open.size === N * N - MINES;
    render(i);
    if (boom >= 0) {
      shake(board);
      ctx.end({ title: 'Boom', detail: 'You opened a mine.', delay: 1200 });
    }
    else if (over) {
      const time = Math.max(1, seconds());
      ctx.setScore(time);
      ctx.end({ title: 'Field cleared', detail: `It took you ${time} seconds.`, score: time, won: true, delay: 900 });
    }
  }
  // Squares open in a ripple that starts at the square you picked.
  function render(from = 0) {
    cells.forEach((cell, i) => {
      const near = open.has(i) ? count(i) : 0;
      const shown = over && mines.has(i);
      cell.className = open.has(i) ? `open n${near}` : i === boom ? 'boom' : '';
      const sign = shown ? '💣' : open.has(i) ? String(near || '') : flags.has(i) ? '🚩' : '';
      const look = `${cell.className}/${sign}`;
      if (look !== looks[i]) {
        const wait = Math.hypot(i % N - from % N, Math.floor(i / N) - Math.floor(from / N)) * (shown ? 70 : 32);
        const mark = el('span', {}, sign);
        cell.replaceChildren(mark);
        if (open.has(i)) animate(cell, [{ backgroundColor: '#B9C0E8', color: 'transparent', scale: 0.8 }, { scale: 1 }], { duration: 180, delay: wait, fill: 'backwards' });
        else if (sign === '🚩') animate(mark, [{ translate: '0 -90%', scale: 1.5 }, { translate: '0 0', scale: 1 }], { easing: 'cubic-bezier(.3,1.6,.6,1)' });
        else if (sign) pop(mark, wait);
        looks[i] = look;
      }
      const what = shown ? 'mine' : open.has(i) ? `${near} nearby` : flags.has(i) ? 'flagged' : 'closed';
      cell.setAttribute('aria-label', `Row ${Math.floor(i / N) + 1}, column ${i % N + 1}, ${what}`);
    });
    ctx.setStatus(`${MINES - flags.size} mines left to flag.`);
  }
  render();
}
