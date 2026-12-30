import { createEffects } from '../effects.js';

const W = 640, H = 400, PAD_H = 76, PAD_W = 12, BALL = 8, TARGET = 7;
const LEVELS = { easy: { speed: 190, error: 46 }, medium: { speed: 270, error: 30 }, hard: { speed: 390, error: 14 } };

export default function create(ctx) {
  const mode = ctx.option('opponent', 'Opponent', [['easy', 'Easy computer'], ['medium', 'Medium computer'], ['hard', 'Hard computer'], ['friend', 'Friend, same keyboard']], 'medium');
  const friend = mode === 'friend';
  const { g, toLocal } = ctx.canvas(W, H, 'Ping pong table');
  const held = ctx.heldKeys();
  const pads = [H / 2, H / 2]; // paddle centres
  const points = [0, 0];
  const ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  const hits = [0, 0], scored = [0, 0]; // fade from 1 to 0 after a hit or a point
  const fx = createEffects(ctx.reducedMotion);
  let trail = [];
  let speed = 0, wait = 0.9, serveTo = Math.random() < 0.5 ? -1 : 1, aim = 0;

  function resetBall() {
    Object.assign(ball, { x: W / 2, y: H / 2, vx: 0, vy: 0 });
    wait = 0.9;
    trail = [];
  }
  function serve() {
    speed = 300;
    const angle = (Math.random() - 0.5) * 0.9;
    ball.vx = Math.cos(angle) * speed * serveTo;
    ball.vy = Math.sin(angle) * speed;
  }
  const clampPad = (y) => Math.max(PAD_H / 2, Math.min(H - PAD_H / 2, y));

  const drag = (e) => {
    const p = toLocal(e);
    pads[friend && p.x > W / 2 ? 1 : 0] = clampPad(p.y);
  };
  ctx.on(ctx.stage, 'pointermove', drag);
  ctx.on(ctx.stage, 'pointerdown', drag);

  function movePads(dt) {
    const axis = (up, down) => (held.has(down) ? 1 : 0) - (held.has(up) ? 1 : 0);
    const ws = axis('KeyW', 'KeyS');
    const arrows = axis('ArrowUp', 'ArrowDown');
    pads[0] = clampPad(pads[0] + (friend ? ws : Math.sign(ws + arrows)) * 420 * dt);
    if (friend) {
      pads[1] = clampPad(pads[1] + arrows * 420 * dt);
    } else {
      const goal = ball.vx > 0 ? ball.y + aim : H / 2;
      const gap = goal - pads[1];
      pads[1] = clampPad(pads[1] + Math.sign(gap) * Math.min(Math.abs(gap), LEVELS[mode].speed * dt));
    }
  }

  function bounce(side) {
    const padX = side ? W - 24 - PAD_W : 24;
    const towards = side ? ball.vx > 0 : ball.vx < 0;
    const overlaps = ball.x + BALL > padX && ball.x - BALL < padX + PAD_W && Math.abs(ball.y - pads[side]) < PAD_H / 2 + BALL;
    if (!towards || !overlaps) return;
    speed = Math.min(speed * 1.05, 680);
    const angle = Math.max(-1, Math.min(1, (ball.y - pads[side]) / (PAD_H / 2))) * 1.0;
    ball.vx = Math.cos(angle) * speed * (side ? -1 : 1);
    ball.vy = Math.sin(angle) * speed;
    hits[side] = 1;
    fx.burst(ball.x, ball.y, side ? '#FF8FA3' : '#FFD34E', { count: 9, speed: 90 + speed * 0.2, life: 0.35 });
    if (!friend) aim = (Math.random() - 0.5) * 2 * LEVELS[mode].error;
  }

  function point(side) {
    points[side]++;
    scored[side] = 1;
    fx.shake(5);
    fx.burst(side ? 0 : W, ball.y, '#fff', { count: 24, speed: 260, life: 0.7 });
    serveTo = side ? -1 : 1;
    ctx.setScore(points.join(' to '));
    if (points[side] === TARGET) {
      const title = friend ? `${side ? 'Right' : 'Left'} player wins` : side ? 'Computer wins' : 'You win';
      ctx.end({ title, detail: `The match ended ${points.join(' to ')}.`, won: !friend && !side, delay: 900 });
    }
    resetBall();
  }

  function update(dt) {
    movePads(dt);
    if (wait > 0) { wait -= dt; if (wait <= 0) serve(); return; }
    const steps = Math.max(1, Math.ceil((speed * dt) / 6)); // small steps so a fast ball cannot skip a paddle
    for (let i = 0; i < steps; i++) {
      ball.x += (ball.vx * dt) / steps;
      ball.y += (ball.vy * dt) / steps;
      if (ball.y < BALL) { ball.y = BALL; ball.vy = Math.abs(ball.vy); }
      if (ball.y > H - BALL) { ball.y = H - BALL; ball.vy = -Math.abs(ball.vy); }
      bounce(0); bounce(1);
    }
    trail = [...trail, [ball.x, ball.y]].slice(-9);
    if (ball.x < -BALL) point(1);
    else if (ball.x > W + BALL) point(0);
  }

  function fade(dt) {
    fx.update(dt);
    for (const list of [hits, scored]) for (const side of [0, 1]) list[side] = Math.max(0, list[side] - dt * 4);
  }
  function drawPad(side, x, color) {
    const grow = ctx.reducedMotion ? 0 : hits[side];
    g.fillStyle = hits[side] > 0.6 ? '#fff' : color;
    g.fillRect(x + (side ? 5 : -5) * grow, pads[side] - PAD_H / 2 + grow * 4, PAD_W, PAD_H - grow * 8);
  }

  function draw() {
    fx.begin(g);
    g.fillStyle = '#1F7A5C'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12);
    g.setLineDash([12, 12]); g.beginPath(); g.moveTo(W / 2, 8); g.lineTo(W / 2, H - 8); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fff'; g.textAlign = 'center';
    for (const side of [0, 1]) {
      g.font = `${44 + scored[side] * 26}px "Bowlby One", sans-serif`;
      g.fillText(points[side], W / 2 + (side ? 60 : -60), 62 + scored[side] * 10);
    }
    drawPad(0, 24, '#FFD34E');
    drawPad(1, W - 24 - PAD_W, '#FF8FA3');
    g.fillStyle = '#fff';
    if (!ctx.reducedMotion) {
      trail.forEach(([x, y], i) => { g.globalAlpha = i / 28; g.beginPath(); g.arc(x, y, BALL * (0.4 + i / 15), 0, 7); g.fill(); });
      g.globalAlpha = 1;
    }
    g.beginPath(); g.arc(ball.x, ball.y, BALL * Math.min(1, (0.9 - Math.max(0, wait)) * 4), 0, 7); g.fill();
    fx.draw(g);
  }

  ctx.setScore('0 to 0');
  ctx.setStatus(friend ? 'Left player: W and S. Right player: up and down arrows.' : 'You are on the left.');
  ctx.loop((dt) => { fade(dt); update(dt); draw(); }, (dt) => { fade(dt); draw(); });
}
