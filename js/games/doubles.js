import { el, pick } from '../dom.js';

const COLORS = { 2: '#FFFFFF', 4: '#FFE9A8', 8: '#FFD34E', 16: '#FF8FA3', 32: '#F0796D', 64: '#D8352A', 128: '#7FD1B0', 256: '#1F7A5C', 512: '#7BA0EC', 1024: '#2F62C9', 2048: '#6B3FA0' };
const DARK = new Set([64, 256, 1024, 2048]);
const WAYS = ['up', 'down', 'left', 'right'];
const line = (dir, n) => [0, 1, 2, 3].map((i) => ({ left: n * 4 + i, right: n * 4 + 3 - i, up: i * 4 + n, down: (3 - i) * 4 + n })[dir]);

// Slides every tile. trips says where each tile goes, and whether it joins the tile already there.
export function move(b, dir) {
  const next = Array(16).fill(0), trips = [];
  let gained = 0;
  for (let n = 0; n < 4; n++) {
    const at = line(dir, n);
    let used = 0, open = false; // open: the last placed tile has not merged yet
    for (const from of at) {
      if (!b[from]) continue;
      const merged = open && next[at[used - 1]] === b[from];
      if (merged) gained += next[at[used - 1]] *= 2;
      else next[at[used++]] = b[from];
      open = !merged;
      trips.push({ from, to: at[used - 1], merged });
    }
  }
  return { b: next, gained, trips, moved: next.some((v, i) => v !== b[i]) };
}

export default function create(ctx) {
  let b = Array(16).fill(0), score = 0, won = false, settle = null;
  let nodes = Array(16).fill(null);
  const board = el('div', { className: 'grid doubles' }, ...b.map(() => el('div')));
  board.style.setProperty('--cols', 4);
  board.setAttribute('role', 'img');
  ctx.stage.append(board);

  function put(node, i) {
    node.style.setProperty('--x', i % 4);
    node.style.setProperty('--y', Math.floor(i / 4));
  }
  function paint(node, value) {
    node.textContent = value;
    node.style.background = COLORS[value] ?? '#1C2454';
    node.style.color = DARK.has(value) || value > 2048 ? '#fff' : '';
  }
  function add() {
    const i = pick(b.flatMap((v, at) => (v ? [] : [at])));
    b[i] = Math.random() < 0.9 ? 2 : 4;
    return i;
  }
  function show(i) {
    nodes[i] = el('div', { className: 'tile new' });
    put(nodes[i], i);
    paint(nodes[i], b[i]);
    board.append(nodes[i]);
  }
  function describe() {
    board.setAttribute('aria-label', [0, 4, 8, 12].map((i) => b.slice(i, i + 4).map((v) => v || 'empty').join(', ')).join('. '));
  }

  function go(dir) {
    if (!WAYS.includes(dir)) return false;
    settle?.(); // a quick player does not wait for the last slide
    if (!ctx.active()) return true;
    const result = move(b, dir);
    if (!result.moved) return true;
    b = result.b;
    score += result.gained;
    ctx.setScore(score);

    const before = nodes, joined = [];
    nodes = Array(16).fill(null);
    for (const { from, to, merged } of result.trips) {
      put(before[from], to);
      if (merged) joined.push([before[from], to]); else nodes[to] = before[from];
    }
    const fresh = add();
    describe();
    const finish = () => {
      settle = null;
      for (const [node, to] of joined) {
        node.remove();
        paint(nodes[to], b[to]);
        nodes[to].className = 'tile';
        void nodes[to].offsetWidth; // lets the same animation play again
        nodes[to].classList.add('merged');
      }
      show(fresh);
      if (!won && b.includes(2048)) { won = true; ctx.setStatus('You made 2048. Keep going for a higher score.'); }
      if (WAYS.every((d) => !move(b, d).moved)) {
        ctx.end({ title: won ? 'You made 2048' : 'No moves left', detail: `You scored ${score}. Your biggest tile was ${Math.max(...b)}.`, score, won, delay: 900 });
      }
    };
    settle = finish;
    if (ctx.reducedMotion) finish();
    else ctx.after(110, () => { if (settle === finish) finish(); });
    return true;
  }
  ctx.onKey(go);
  ctx.onSwipe(go);
  show(add()); show(add());
  describe();
}
