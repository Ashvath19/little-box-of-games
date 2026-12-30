import { el } from '../dom.js';
import { animate, hop } from '../motion.js';

const COLS = 7, ROWS = 6;
// Every possible line of four, as board positions.
const LINES = [];
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const ex = x + dx * 3, ey = y + dy * 3;
      if (ex < COLS && ey < ROWS && ey >= 0) LINES.push([0, 1, 2, 3].map((i) => (y + dy * i) * COLS + x + dx * i));
    }
  }
}
export const winLine = (b) => LINES.find(([i, j, k, l]) => b[i] && b[i] === b[j] && b[i] === b[k] && b[i] === b[l]);
export function landing(b, col) {
  for (let y = ROWS - 1; y >= 0; y--) if (!b[y * COLS + col]) return y * COLS + col;
  return -1;
}
const CENTRE_FIRST = [3, 2, 4, 1, 5, 0, 6];

function judge(b, me) {
  let total = 0;
  for (const line of LINES) {
    let mine = 0, theirs = 0;
    for (const i of line) { if (b[i] === me) mine++; else if (b[i]) theirs++; }
    if (mine && !theirs) total += [0, 1, 5, 25][mine];
    else if (theirs && !mine) total -= [0, 1, 5, 25][theirs];
  }
  return total;
}
function search(b, me, depth, alpha, beta) {
  if (winLine(b)) return -10000 - depth;
  if (depth === 0) return judge(b, me);
  let any = false;
  for (const col of CENTRE_FIRST) {
    const i = landing(b, col);
    if (i < 0) continue;
    any = true;
    b[i] = me;
    const score = -search(b, 3 - me, depth - 1, -beta, -alpha);
    b[i] = 0;
    if (score >= beta) return beta;
    alpha = Math.max(alpha, score);
  }
  return any ? alpha : 0;
}
export function chooseColumn(b, me, depth, noise) {
  let best = -1, top = -Infinity;
  for (const col of CENTRE_FIRST) {
    const i = landing(b, col);
    if (i < 0) continue;
    b[i] = me;
    const score = -search(b, 3 - me, depth - 1, -Infinity, Infinity) + Math.random() * noise;
    b[i] = 0;
    if (score > top) { top = score; best = col; }
  }
  return best;
}
let wins = 0;

export default function create(ctx) {
  const mode = ctx.option('opponent', 'Opponent', [['easy', 'Easy computer'], ['medium', 'Medium computer'], ['hard', 'Hard computer'], ['friend', 'Friend, same screen']], 'medium');
  const [depth, noise] = { easy: [1, 30], medium: [3, 8], hard: [6, 1] }[mode] ?? [];
  const { online } = ctx;
  const friend = !online && mode === 'friend';
  const me = online && !online.first ? 2 : 1;
  const colour = me === 1 ? 'yellow' : 'red';
  const b = Array(COLS * ROWS).fill(0);
  let turn = 1;

  const cells = b.map((_, i) => ctx.button('', () => {
    if (!(friend || turn === me)) return;
    if (!online) drop(i % COLS);
    else if (!online.busy() && landing(b, i % COLS) >= 0) online.send(String(i % COLS));
  }));
  const board = el('div', { className: 'grid four' }, ...cells);
  board.style.setProperty('--cols', COLS);
  cells.forEach((cell, i) => {
    ctx.on(cell, 'pointerenter', () => hint(i % COLS));
    ctx.on(cell, 'focus', () => hint(i % COLS));
  });
  ctx.on(board, 'pointerleave', () => hint(-1));
  ctx.stage.append(board);
  ctx.gridNav(cells, COLS);
  ctx.setScore(wins);

  online?.receive((text, fromMe) => {
    if (/^[0-6]$/.test(text) && fromMe === (turn === me)) drop(Number(text));
  });

  function hint(col) { cells.forEach((cell, i) => cell.classList.toggle('hint', i % COLS === col)); }
  // The disc is drawn in every hole it passes, and each hole hides what is outside it.
  function dropDisc(i, side) {
    const col = i % COLS, row = Math.floor(i / COLS);
    const pitch = cells[COLS].getBoundingClientRect().top - cells[0].getBoundingClientRect().top;
    for (let y = 0; y <= row; y++) {
      const disc = el('span', { className: `disc ${side === 1 ? 'one' : 'two'}` });
      cells[y * COLS + col].append(disc);
      const at = (rows, easing, offset) => ({ translate: `0 ${(rows - y) * pitch}px`, easing, offset });
      const fall = animate(disc, [at(-1, 'cubic-bezier(.45,0,.9,.6)', 0), at(row, 'ease-out', 0.7), at(row - 0.22, 'ease-in', 0.85), at(row, 'linear', 1)], { duration: 260 + row * 60, easing: 'linear' });
      if (y === row) continue;
      if (fall) fall.onfinish = () => disc.remove(); else disc.remove();
    }
  }
  function drop(col) {
    const i = landing(b, col);
    if (i < 0) return;
    b[i] = turn;
    dropDisc(i, turn);
    render();
    const line = winLine(b);
    if (line) {
      line.forEach((n, at) => { cells[n].classList.add('win'); hop(cells[n], 650 + at * 80); });
      const youWon = !friend && turn === me;
      if (youWon) ctx.setScore(++wins);
      ctx.end({ title: friend ? `${turn === 1 ? 'Yellow' : 'Red'} wins` : youWon ? 'You win' : online ? 'Your friend wins' : 'Computer wins', detail: 'Four in a row.', won: youWon, delay: 1400 });
      return;
    }
    if (b.every(Boolean)) { ctx.end({ title: 'Draw', detail: 'The board is full.', delay: 800 }); return; }
    turn = 3 - turn;
    render();
    if (!friend && !online && turn === 2) ctx.after(700, () => drop(chooseColumn(b, 2, depth, noise)));
  }
  function render() {
    cells.forEach((cell, i) => {
      cell.classList.toggle('full', b[i] > 0);
      cell.setAttribute('aria-label', `Column ${i % COLS + 1}, row ${Math.floor(i / COLS) + 1}, ${['empty', 'yellow', 'red'][b[i]]}`);
    });
    ctx.setStatus(friend ? `${turn === 1 ? 'Yellow' : 'Red'} to play.` : turn === me ? `Your turn. You are ${colour}.` : online ? `Your friend's turn. You are ${colour}.` : 'The computer is thinking.');
  }
  render();
}
