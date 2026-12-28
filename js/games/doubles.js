import { el, pick } from '../dom.js';

const COLORS = { 2: '#FFFFFF', 4: '#FFE9A8', 8: '#FFD34E', 16: '#FF8FA3', 32: '#F0796D', 64: '#D8352A', 128: '#7FD1B0', 256: '#1F7A5C', 512: '#7BA0EC', 1024: '#2F62C9', 2048: '#6B3FA0' };
const DARK = new Set([64, 256, 1024, 2048]);

// Slides one row towards its start. Each tile merges at most once.
export function slide(row) {
  const tiles = row.filter(Boolean);
  const out = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) { out.push(tiles[i] * 2); gained += tiles[i++] * 2; } else out.push(tiles[i]);
  }
  while (out.length < 4) out.push(0);
  return { row: out, gained };
}
const line = (dir, n) => [0, 1, 2, 3].map((i) => ({ left: n * 4 + i, right: n * 4 + 3 - i, up: i * 4 + n, down: (3 - i) * 4 + n })[dir]);

export function move(b, dir) {
  const next = [...b];
  let gained = 0;
  for (let n = 0; n < 4; n++) {
    const at = line(dir, n);
    const result = slide(at.map((i) => b[i]));
    gained += result.gained;
    at.forEach((i, j) => { next[i] = result.row[j]; });
  }
  return { b: next, gained, moved: next.some((v, i) => v !== b[i]) };
}

export default function create(ctx) {
  let b = Array(16).fill(0), score = 0, won = false;
  const cells = b.map(() => el('div'));
  const board = el('div', { className: 'grid doubles' }, ...cells);
  board.style.setProperty('--cols', 4);
  ctx.stage.append(board);

  function add() {
    const i = pick(b.flatMap((v, at) => (v ? [] : [at])));
    b[i] = Math.random() < 0.9 ? 2 : 4;
    return i;
  }
  function go(dir) {
    if (!['up', 'down', 'left', 'right'].includes(dir)) return false;
    const result = move(b, dir);
    if (!result.moved) return true;
    b = result.b;
    score += result.gained;
    ctx.setScore(score);
    render(add());
    if (!won && b.includes(2048)) { won = true; ctx.setStatus('You made 2048. Keep going for a higher score.'); }
    if (['up', 'down', 'left', 'right'].every((d) => !move(b, d).moved)) {
      ctx.end({ title: won ? 'You made 2048' : 'No moves left', detail: `You scored ${score}. Your biggest tile was ${Math.max(...b)}.`, score });
    }
    return true;
  }
  function render(fresh) {
    cells.forEach((cell, i) => {
      cell.textContent = b[i] || '';
      cell.className = i === fresh ? 'new' : '';
      cell.style.background = b[i] ? COLORS[b[i]] ?? '#1C2454' : '';
      cell.style.color = DARK.has(b[i]) || b[i] > 2048 ? '#fff' : '';
    });
  }
  ctx.onKey(go);
  ctx.onSwipe(go);
  add(); add(); render();
}
