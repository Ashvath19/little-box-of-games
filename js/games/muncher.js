import { createEffects } from '../effects.js';

// # wall, . dot, o power dot, - ghost door, P start
export const MAZE = [
  '###################',
  '#........#........#',
  '#o##.###.#.###.##o#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '   #.#       #.#   ',
  '####.# ##-## #.####',
  '    .  #   #  .    ',
  '####.# ##### #.####',
  '   #.#       #.#   ',
  '####.# ##### #.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#.....P.....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '#.######.#.######.#',
  '#.................#',
  '###################',
];
const COLS = 19, ROWS = 21, T = 24;
const DIRS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
const ORDER = ['up', 'left', 'down', 'right'];
const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
const GHOSTS = [
  { color: '#D8352A', x: 9, y: 7, wait: 0, corner: [17, 0] },
  { color: '#FF8FA3', x: 9, y: 9, wait: 2, corner: [1, 0] },
  { color: '#5BC4D6', x: 8, y: 9, wait: 6, corner: [17, 20] },
  { color: '#F2A516', x: 10, y: 9, wait: 10, corner: [1, 20] },
];
const wrap = (x) => (x + COLS) % COLS;
const tile = (x, y) => MAZE[y]?.[wrap(x)] ?? '#';

export default function create(ctx) {
  const { g } = ctx.canvas(COLS * T, ROWS * T, 'Maze with dots and ghosts');
  let level = 1, lives = 3, score = 0, dots = new Set(), power = 0, chain = 0, clock = 0, pause = 0;
  let player, ghosts, want = null, time = 0;
  let dying = 0, clearing = 0; // seconds left of the caught and level-clear animations
  const fx = createEffects(ctx.reducedMotion);
  const mid = (v) => (v + 0.5) * T;

  function fillDots() {
    dots = new Set();
    MAZE.forEach((row, y) => [...row].forEach((c, x) => { if (c === '.' || c === 'o') dots.add(`${x},${y}`); }));
  }
  function placeAll(message) {
    player = { x: 9, y: 15, dir: null, face: 'left', t: 0 };
    ghosts = GHOSTS.map((base) => ({ ...base, dir: null, last: 'left', t: 0, mode: base.y === 9 ? 'home' : 'out', scared: false }));
    want = null; power = 0; clock = 0; pause = 0.6;
    ctx.setStatus(`${message} ${lives} ${lives === 1 ? 'life' : 'lives'} left.`);
  }

  const steer = (k) => { if (DIRS[k]) { want = k; return true; } return false; };
  ctx.onKey(steer);
  ctx.onSwipe(steer, { repeat: true });

  const canPlayer = (x, y, d) => !'#-'.includes(tile(x + DIRS[d][0], y + DIRS[d][1]));

  // First step of the shortest path, used by ghosts heading home.
  function pathStep(from, to) {
    const queue = [[from.x, from.y, null]];
    const seen = new Set([`${from.x},${from.y}`]);
    while (queue.length) {
      const [x, y, first] = queue.shift();
      if (x === to[0] && y === to[1]) return first;
      for (const d of ORDER) {
        const nx = wrap(x + DIRS[d][0]), ny = y + DIRS[d][1];
        if (tile(nx, ny) === '#' || seen.has(`${nx},${ny}`)) continue;
        seen.add(`${nx},${ny}`);
        queue.push([nx, ny, first ?? d]);
      }
    }
    return null;
  }

  function target(ghost, i) {
    if (clock % 27 < 7) return ghost.corner;
    const [dx, dy] = DIRS[player.dir ?? player.face];
    if (i === 1) return [player.x + dx * 4, player.y + dy * 4];
    if (i === 2) return [2 * (player.x + dx * 2) - ghosts[0].x, 2 * (player.y + dy * 2) - ghosts[0].y];
    if (i === 3 && Math.hypot(player.x - ghost.x, player.y - ghost.y) < 6) return ghost.corner;
    return [player.x, player.y];
  }

  function ghostTurn(ghost, i) {
    if (ghost.mode === 'eyes') {
      if (ghost.x === 9 && ghost.y === 9) { ghost.mode = 'home'; ghost.wait = 0; } else return pathStep(ghost, [9, 9]);
    }
    if (ghost.mode === 'home') {
      if (clock < ghost.wait) return null;
      if (ghost.x === 9 && ghost.y === 7) ghost.mode = 'out';
      else return pathStep(ghost, [9, 7]);
    }
    const open = ORDER.filter((d) => canPlayer(ghost.x, ghost.y, d));
    const forward = open.filter((d) => d !== BACK[ghost.last]);
    const choices = forward.length ? forward : open;
    if (ghost.scared) return choices[Math.floor(Math.random() * choices.length)];
    const [tx, ty] = target(ghost, i);
    const far = (d) => (ghost.x + DIRS[d][0] - tx) ** 2 + (ghost.y + DIRS[d][1] - ty) ** 2;
    return choices.reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  // Moves from tile centre to tile centre. choose() picks the next direction at each centre.
  function advance(who, distance, choose, arrive) {
    while (distance > 0) {
      if (who.t === 0) {
        who.dir = choose();
        if (!who.dir) return;
      }
      const go = Math.min(distance, 1 - who.t);
      who.t += go;
      distance -= go;
      if (who.t > 1 - 1e-9) {
        who.x = wrap(who.x + DIRS[who.dir][0]);
        who.y += DIRS[who.dir][1];
        who.t = 0;
        arrive?.();
      }
    }
  }

  function eat() {
    const spot = `${player.x},${player.y}`;
    if (!dots.delete(spot)) return;
    if (tile(player.x, player.y) === 'o') {
      score += 50;
      power = Math.max(2.5, 7 - level * 0.7);
      chain = 0;
      ghosts.forEach((gh) => { if (gh.mode !== 'eyes') gh.scared = true; });
      fx.burst(mid(player.x), mid(player.y), '#FFE9A8', { count: 16, speed: 190 });
    } else {
      score += 10;
      fx.burst(mid(player.x), mid(player.y), '#FFE9A8', { count: 3, speed: 60, size: 3, life: 0.3 });
    }
    ctx.setScore(score);
  }

  const place = (who) => {
    const [dx, dy] = who.dir ? DIRS[who.dir] : [0, 0];
    return [who.x + dx * who.t, who.y + dy * who.t];
  };

  function update(dt) {
    if (dying > 0) {
      dying -= dt;
      if (dying > 0) return;
      if (lives) placeAll('Caught.');
      else { dying = 0.001; ctx.end({ title: 'Caught', detail: `You scored ${score} and reached level ${level}.`, score }); }
      return;
    }
    if (clearing > 0) {
      clearing -= dt;
      if (clearing <= 0) { level++; fillDots(); placeAll(`Level ${level}.`); }
      return;
    }
    if (pause > 0) { pause -= dt; return; }
    if (!want && !player.dir) return; // wait for the first move
    clock += dt;
    if (power > 0) {
      power -= dt;
      if (power <= 0) ghosts.forEach((gh) => { gh.scared = false; });
    }
    if (player.dir && want === BACK[player.dir] && player.t > 0) {
      player.x = wrap(player.x + DIRS[player.dir][0]);
      player.y += DIRS[player.dir][1];
      player.t = 1 - player.t;
      player.dir = want;
    }
    advance(player, 7 * dt, () => {
      if (want && canPlayer(player.x, player.y, want)) return want;
      return player.dir && canPlayer(player.x, player.y, player.dir) ? player.dir : null;
    }, eat);
    if (player.dir) player.face = player.dir;
    if (!dots.size) {
      clearing = 1.2;
      return;
    }
    ghosts.forEach((ghost, i) => {
      const speed = ghost.mode === 'eyes' ? 13 : ghost.scared ? 4 : Math.min(5.6 + level * 0.3, 7.4);
      advance(ghost, speed * dt, () => {
        const d = ghostTurn(ghost, i);
        if (d) ghost.last = d;
        return d;
      });
    });
    const [px, py] = place(player);
    for (const ghost of ghosts) {
      const [gx, gy] = place(ghost);
      if (ghost.mode === 'eyes' || Math.hypot(px - gx, py - gy) > 0.65) continue;
      if (ghost.scared) {
        ghost.mode = 'eyes';
        ghost.scared = false;
        const worth = 200 * 2 ** chain++;
        score += worth;
        fx.text(mid(gx), mid(gy), worth, '#fff', 16);
        fx.burst(mid(gx), mid(gy), '#6B8BFF', { count: 18, speed: 180 });
        ctx.setScore(score);
      } else {
        lives--;
        dying = 1.1;
        fx.shake(6);
        return;
      }
    }
  }

  function draw() {
    fx.begin(g);
    const flash = clearing > 0 && Math.floor(clearing * 6) % 2 === 0;
    g.fillStyle = '#0E1330'; g.fillRect(0, 0, COLS * T, ROWS * T);
    MAZE.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '#') {
        g.fillStyle = flash ? '#FFFFFF' : '#4A62C9';
        g.fillRect(x * T + 1, y * T + 1, T - 2, T - 2);
        // Join neighbouring walls into one shape.
        if (row[x + 1] === '#') g.fillRect(x * T + T - 2, y * T + 1, 4, T - 2);
        if (MAZE[y + 1]?.[x] === '#') g.fillRect(x * T + 1, y * T + T - 2, T - 2, 4);
      } else if (c === '-') { g.fillStyle = '#FF8FA3'; g.fillRect(x * T, y * T + 10, T, 4); }
    }));
    g.fillStyle = '#FFE9A8';
    for (const spot of dots) {
      const [x, y] = spot.split(',').map(Number);
      g.beginPath(); g.arc((x + 0.5) * T, (y + 0.5) * T, tile(x, y) === 'o' ? 6.6 + Math.sin(time * 6) * 1.4 : 2.6, 0, 7); g.fill();
    }
    const [px, py] = place(player);
    const gone = 1 - dying / 1.1; // while caught, the mouth opens until nothing is left
    const angle = dying ? -Math.PI / 2 : { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[player.face];
    const mouth = dying ? 0.35 + gone * (Math.PI - 0.35) : player.dir ? 0.08 + Math.abs(Math.sin(clock * 14)) * 0.62 : 0.35;
    g.fillStyle = '#FFD34E';
    g.beginPath();
    g.moveTo((px + 0.5) * T, (py + 0.5) * T);
    g.arc((px + 0.5) * T, (py + 0.5) * T, T * 0.46, angle + mouth, angle - mouth + Math.PI * 2);
    g.fill();
    for (const ghost of dying && gone > 0.25 || clearing ? [] : ghosts) {
      const [gx, gy] = place(ghost).map((v) => (v + 0.5) * T);
      if (ghost.mode !== 'eyes') {
        const ending = power < 2 && Math.floor(power * 5) % 2 === 0;
        g.fillStyle = ghost.scared ? (ending ? '#fff' : '#6B8BFF') : ghost.color;
        g.beginPath();
        g.arc(gx, gy - 1, 10, Math.PI, 0);
        const skirt = Math.floor(time * 8) % 2 ? 4 : 0; // the hem swaps between two shapes
        [10, 5, 0, -5, -10].forEach((x, n) => g.lineTo(gx + x, gy + (n % 2 ? 6 + skirt : 10 - skirt)));
        g.fill();
      }
      const [dx, dy] = DIRS[ghost.last];
      for (const side of [-4, 4]) {
        g.fillStyle = '#fff'; g.beginPath(); g.arc(gx + side, gy - 2, 3.4, 0, 7); g.fill();
        g.fillStyle = '#1C2454'; g.beginPath(); g.arc(gx + side + dx * 1.4, gy - 2 + dy * 1.4, 1.8, 0, 7); g.fill();
      }
    }
    fx.draw(g);
  }

  fillDots();
  placeAll('Pick a direction to start.');
  ctx.loop((dt) => { time += dt; fx.update(dt); update(dt); draw(); }, (dt) => { fx.update(dt); draw(); });
}
