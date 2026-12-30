import { el, pick } from '../dom.js';
import { animate, hop } from '../motion.js';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winLine = (b) => LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]);
const free = (b) => b.flatMap((v, i) => (v ? [] : [i]));
let wins = 0;

function rate(b, me, turn, depth) {
  if (winLine(b)) return turn === me ? depth - 10 : 10 - depth; // the side that just moved won
  const open = free(b);
  if (!open.length) return 0;
  const scores = open.map((i) => {
    b[i] = turn;
    const score = rate(b, me, turn === 'X' ? 'O' : 'X', depth + 1);
    b[i] = '';
    return score;
  });
  return turn === me ? Math.max(...scores) : Math.min(...scores);
}

export function chooseSquare(b, me, luck) {
  const open = free(b);
  if (Math.random() < luck) return pick(open);
  const rated = open.map((i) => {
    b[i] = me;
    const score = rate(b, me, me === 'X' ? 'O' : 'X', 1);
    b[i] = '';
    return [score, i];
  });
  const top = Math.max(...rated.map(([s]) => s));
  return pick(rated.filter(([s]) => s === top))[1];
}

export default function create(ctx) {
  const mode = ctx.option('opponent', 'Opponent', [['easy', 'Easy computer'], ['medium', 'Medium computer'], ['hard', 'Unbeatable computer'], ['friend', 'Friend, same screen']], 'medium');
  const luck = { easy: 0.7, medium: 0.25, hard: 0 }[mode];
  const { online } = ctx;
  const friend = !online && mode === 'friend';
  const me = online && !online.first ? 'O' : 'X';
  const b = Array(9).fill('');
  let turn = 'X';

  const cells = b.map((_, i) => ctx.button('', () => {
    if (b[i] || !(friend || turn === me)) return;
    if (!online) mark(i);
    else if (!online.busy()) online.send(String(i));
  }));
  const board = el('div', { className: 'grid ttt' }, ...cells);
  board.style.setProperty('--cols', 3);
  ctx.stage.append(board);
  ctx.gridNav(cells, 3);
  ctx.setScore(wins);

  online?.receive((text, fromMe) => {
    if (/^[0-8]$/.test(text) && fromMe === (turn === me) && !b[text]) mark(Number(text));
  });

  function mark(i) {
    b[i] = turn;
    render();
    const line = winLine(b);
    if (line) {
      line.forEach((n, at) => { cells[n].classList.add('win'); hop(cells[n], 250 + at * 90); });
      const youWon = !friend && turn === me;
      if (youWon) ctx.setScore(++wins);
      ctx.end({ title: friend ? `${turn} wins` : youWon ? 'You win' : online ? 'Your friend wins' : 'Computer wins', detail: 'Three in a row.', won: youWon, delay: 900 });
      return;
    }
    if (!free(b).length) { ctx.end({ title: 'Draw', detail: 'Nobody got three in a row.', delay: 700 }); return; }
    turn = turn === 'X' ? 'O' : 'X';
    render();
    if (!friend && !online && turn === 'O') ctx.after(400, () => mark(chooseSquare(b, 'O', luck)));
  }
  function render() {
    cells.forEach((cell, i) => {
      if (cell.textContent !== b[i]) {
        const mark = el('span', {}, b[i]);
        cell.replaceChildren(mark);
        animate(mark, [{ scale: 0, rotate: '-50deg' }, { scale: 1.2, rotate: '6deg', offset: 0.7 }, { scale: 1, rotate: '0deg' }], { duration: 280 });
      }
      cell.className = b[i].toLowerCase();
      cell.setAttribute('aria-label', `Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}, ${b[i] || 'empty'}`);
    });
    ctx.setStatus(friend ? `${turn} to play.` : turn === me ? `Your turn. You are ${me}.` : online ? `Your friend's turn. You are ${me}.` : 'The computer is thinking.');
  }
  render();
}
