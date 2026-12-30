import { createEffects } from '../effects.js';

const W = 480, H = 440, COLS = 8, BW = 54, BH = 20, LEFT = 10, TOP = 44, GAP = 4;
const PAD_Y = 408, PAD_H = 12, R = 7;
const COLORS = ['#D8352A', '#F2A516', '#FFD34E', '#FF8FA3', '#FFFFFF', '#7FD1B0'];

export default function create(ctx) {
  const { g, toLocal } = ctx.canvas(W, H, 'Brick wall, paddle and ball');
  const held = ctx.heldKeys();
  let level = 1, lives = 3, score = 0, padX = W / 2, padW = 84;
  let bricks = [], ball, stuck = true, speed = 0;
  let trail = [], age = 0, bump = 0; // age: seconds since this wall was built
  const fx = createEffects(ctx.reducedMotion);

  function build() {
    bricks = [];
    age = 0;
    const rows = Math.min(3 + level, 8);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < COLS; c++) {
        bricks.push({ x: LEFT + c * (BW + GAP), y: TOP + r * (BH + GAP), color: COLORS[r % COLORS.length], row: rows - 1 - r, col: c, worth: (rows - r) * 10 });
      }
    }
    padW = Math.max(56, 90 - level * 6);
    rest();
  }
  function rest() {
    stuck = true;
    trail = [];
    speed = 270 + level * 25;
    ball = { x: padX, y: PAD_Y - R, vx: 0, vy: 0 };
    ctx.setStatus(`Level ${level}. ${lives} ${lives === 1 ? 'life' : 'lives'} left. Launch when you are ready.`);
  }
  function launch() {
    if (!stuck) return;
    stuck = false;
    const angle = (Math.random() - 0.5) * 0.8;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    ctx.setStatus(`Level ${level}. ${lives} ${lives === 1 ? 'life' : 'lives'} left.`);
  }
  const setPad = (x) => { padX = Math.max(padW / 2, Math.min(W - padW / 2, x)); };

  ctx.on(ctx.stage, 'pointermove', (e) => setPad(toLocal(e).x));
  let downAt = null;
  ctx.on(ctx.stage, 'pointerdown', (e) => { downAt = e.clientX; setPad(toLocal(e).x); });
  ctx.on(ctx.stage, 'pointerup', (e) => { if (downAt !== null && Math.abs(e.clientX - downAt) < 12) launch(); downAt = null; });
  ctx.onKey((k) => { if (k === 'action') { launch(); return true; } return false; });

  function hitBricks() {
    for (const b of bricks) {
      const dx = ball.x - Math.max(b.x, Math.min(ball.x, b.x + BW));
      const dy = ball.y - Math.max(b.y, Math.min(ball.y, b.y + BH));
      if (dx * dx + dy * dy > R * R) continue;
      // Reflect away from the side that was struck.
      if (Math.abs(dx) > Math.abs(dy)) ball.vx = Math.abs(ball.vx) * Math.sign(dx);
      else ball.vy = Math.abs(ball.vy) * (Math.sign(dy) || -Math.sign(ball.vy));
      bricks.splice(bricks.indexOf(b), 1);
      fx.burst(b.x + BW / 2, b.y + BH / 2, b.color, { count: 9, speed: 150, size: 8, gravity: 420, life: 0.6 });
      fx.text(b.x + BW / 2, b.y + BH / 2, b.worth, '#fff', 13);
      score += b.worth;
      ctx.setScore(score);
      return;
    }
  }

  function update(dt) {
    const move = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
    if (move) setPad(padX + move * 460 * dt);
    if (stuck) { ball.x = padX; return; }
    const steps = Math.max(1, Math.ceil((speed * dt) / 4));
    for (let i = 0; i < steps; i++) {
      ball.x += (ball.vx * dt) / steps;
      ball.y += (ball.vy * dt) / steps;
      if (ball.x < R) ball.vx = Math.abs(ball.vx);
      if (ball.x > W - R) ball.vx = -Math.abs(ball.vx);
      if (ball.y < R) ball.vy = Math.abs(ball.vy);
      hitBricks();
      if (ball.vy > 0 && ball.y + R > PAD_Y && ball.y < PAD_Y + PAD_H && Math.abs(ball.x - padX) < padW / 2 + R) {
        const angle = Math.max(-1, Math.min(1, (ball.x - padX) / (padW / 2))) * 1.05;
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        bump = 1;
        fx.burst(ball.x, PAD_Y, '#FFD34E', { count: 5, speed: 90, size: 4, life: 0.3 });
      }
    }
    trail = [...trail, [ball.x, ball.y]].slice(-9);
    if (!bricks.length) { level++; build(); return; }
    if (ball.y > H + R) {
      fx.shake(7);
      fx.burst(ball.x, H, '#fff', { count: 22, speed: 260, life: 0.7 });
      if (--lives) rest();
      else ctx.end({ title: 'Out of lives', detail: `You reached level ${level} with ${score} points.`, score });
    }
  }

  function fade(dt) { age += dt; bump = Math.max(0, bump - dt * 6); fx.update(dt); }
  // Rows fall into place from the bottom up when a wall is built.
  function drop(b) {
    if (ctx.reducedMotion) return 0;
    const left = 1 - Math.min(1, Math.max(0, (age - b.row * 0.06 - b.col * 0.02) / 0.35));
    return -(left ** 3) * 260;
  }

  function draw() {
    fx.begin(g);
    g.fillStyle = '#1C2454'; g.fillRect(0, 0, W, H);
    for (const b of bricks) { g.fillStyle = b.color; g.fillRect(b.x, b.y + drop(b), BW, BH); }
    g.fillStyle = '#FFD34E'; g.beginPath(); g.roundRect(padX - padW / 2 - bump * 4, PAD_Y + bump * 3, padW + bump * 8, PAD_H - bump * 3, 6); g.fill();
    g.fillStyle = '#fff';
    if (!ctx.reducedMotion) {
      trail.forEach(([x, y], i) => { g.globalAlpha = i / 28; g.beginPath(); g.arc(x, y, R * (0.4 + i / 15), 0, 7); g.fill(); });
      g.globalAlpha = 1;
    }
    g.beginPath(); g.arc(ball.x, ball.y, R, 0, 7); g.fill();
    for (let i = 0; i < lives; i++) { g.beginPath(); g.arc(18 + i * 20, 20, 6, 0, 7); g.fill(); }
    fx.draw(g);
  }

  build();
  ctx.loop((dt) => { fade(dt); update(dt); draw(); }, (dt) => { fade(dt); draw(); });
}
