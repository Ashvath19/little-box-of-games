import { createEffects } from '../effects.js';

const SIZE = 20;
const CELL = 24;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export default function create(ctx) {
  const { g } = ctx.canvas(SIZE * CELL, SIZE * CELL, 'Snake board');
  let snake = [[8, 10], [7, 10], [6, 10]];
  let dir = DIRS.right;
  let queue = [];
  let food = placeFood();
  let started = false;
  let clock = 0;
  let score = 0;
  let eaten = null; // food the gliding head has not quite reached yet
  let oldTail = null; // the square the tail just left
  let time = 0, foodAge = 0, crashed = false;
  const fx = createEffects(ctx.reducedMotion);
  const mid = ([x, y]) => [(x + 0.5) * CELL, (y + 0.5) * CELL];
  const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function placeFood() {
    const free = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) if (!snake.some(([a, b]) => a === x && b === y)) free.push([x, y]);
    }
    return free[Math.floor(Math.random() * free.length)] ?? null;
  }

  function turn(key) {
    const next = DIRS[key];
    if (!next) return false;
    const from = queue.at(-1) ?? dir;
    // Ignore repeats and turning straight back into the neck.
    if ((from[0] === 0) !== (next[0] === 0) && queue.length < 3) queue.push(next);
    if (!started) { started = true; clock = 1; ctx.setStatus(''); }
    return true;
  }

  function step() {
    dir = queue.shift() ?? dir;
    const head = [snake[0][0] + dir[0], snake[0][1] + dir[1]];
    const eats = food && head[0] === food[0] && head[1] === food[1];
    const body = eats ? snake : snake.slice(0, -1); // the tail moves out of the way
    const crash = head.some((v) => v < 0 || v >= SIZE) || body.some(([x, y]) => x === head[0] && y === head[1]);
    if (crash) {
      crashed = !ctx.reducedMotion;
      fx.shake(7);
      snake.forEach((part, i) => fx.burst(...mid(part), i % 2 ? '#1C2454' : '#FFD34E', { count: 6, speed: 170, life: 0.9, size: 8 }));
      ctx.end({ title: 'Snake down', detail: `You ate ${score}.`, score, delay: 900 });
      return;
    }
    oldTail = eats ? null : snake.at(-1);
    snake = [head, ...body];
    if (!eats) return;
    ctx.setScore(++score);
    eaten = food;
    food = placeFood();
    foodAge = 0;
    if (!food) ctx.end({ title: 'Board full', detail: 'There is no room left. You won.', score, won: true });
  }

  // t runs from 0 to 1 between two steps, so the snake glides instead of jumping.
  function draw(t) {
    fx.begin(g);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        g.fillStyle = (x + y) % 2 ? '#CFE6D2' : '#DDF0DE';
        g.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
    g.fillStyle = '#D8352A';
    if (eaten) { g.beginPath(); g.arc(...mid(eaten), CELL * 0.4, 0, 7); g.fill(); }
    if (food) {
      const [x, y] = mid(food);
      g.beginPath(); g.arc(x, y, CELL * (0.4 + Math.sin(time * 5) * 0.03) * Math.min(1, foodAge * 5), 0, 7); g.fill();
    }
    if (!crashed) drawSnake(t);
    fx.draw(g);
  }
  function drawSnake(t) {
    const head = between(snake[1], snake[0], t);
    const path = [head, ...snake.slice(1)];
    if (oldTail) path.push(between(oldTail, snake.at(-1), t));
    g.strokeStyle = '#1C2454';
    g.lineWidth = CELL * 0.76;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    path.forEach((part, i) => g[i ? 'lineTo' : 'moveTo'](...mid(part)));
    g.stroke();
    const [hx, hy] = mid(head);
    g.fillStyle = '#FFD34E';
    for (const side of [-1, 1]) {
      g.beginPath(); g.arc(hx + dir[0] * 4 + dir[1] * 5 * side, hy + dir[1] * 4 + dir[0] * 5 * side, 3, 0, 7); g.fill();
    }
  }

  ctx.onKey(turn);
  ctx.onSwipe(turn, { repeat: true });
  ctx.setStatus('Pick a direction to start.');
  ctx.loop((dt) => {
    if (started) clock += dt;
    time += dt;
    foodAge += dt;
    fx.update(dt);
    const pace = Math.max(0.065, 0.14 - score * 0.002);
    if (clock >= pace) { clock = clock >= 1 ? 0 : clock - pace; step(); }
    if (eaten && clock > pace * 0.6) {
      fx.burst(...mid(eaten), '#D8352A', { count: 12 });
      fx.text(...mid(eaten), '+1', '#1C2454');
      eaten = null;
    }
    draw(started && !ctx.reducedMotion ? Math.min(1, clock / pace) : 1);
  }, (dt) => { fx.update(dt); draw(1); });
}
