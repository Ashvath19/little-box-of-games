import { createEffects } from '../effects.js';

const W = 360, H = 500, GROUND = 460, BIRD_X = 100, R = 14;
const PIPE_W = 56, GAP = 145, SPACING = 200;

export default function create(ctx) {
  const { g } = ctx.canvas(W, H, 'Bird flying between pipes');
  let y = 220, v = 0, score = 0, started = false, time = 0, way = 0, flapped = 9;
  const fx = createEffects(ctx.reducedMotion);
  let pipes = [0, 1, 2].map((i) => newPipe(W + 80 + i * SPACING));

  function newPipe(x) { return { x, top: 50 + Math.random() * (GROUND - GAP - 100), passed: false }; }
  function flap() {
    if (!started) { started = true; ctx.setStatus(''); }
    v = -370;
    flapped = 0;
    fx.burst(BIRD_X - 12, y + 8, '#fff', { count: 4, speed: 70, life: 0.35 });
  }

  ctx.onKey((k, e) => {
    if (k !== 'action' && k !== 'up') return false;
    if (!e.repeat) flap();
    return true;
  });
  ctx.on(ctx.stage, 'pointerdown', flap);
  ctx.setStatus('Flap to start.');

  function update(dt) {
    time += dt;
    flapped += dt;
    if (!started) { way += 135 * dt; flapped = time % 0.5; y = 220 + Math.sin(time * 4) * 6; return; }
    v += 1250 * dt;
    y = Math.max(R, y + v * dt);
    const speed = 135 + Math.min(score, 40) * 1.5;
    way += speed * dt;
    for (const p of pipes) {
      p.x -= speed * dt;
      if (!p.passed && p.x + PIPE_W < BIRD_X) { p.passed = true; ctx.setScore(++score); fx.text(BIRD_X, y - 26, score, '#1C2454', 26); }
    }
    if (pipes[0].x < -PIPE_W - 10) { pipes.shift(); pipes.push(newPipe(pipes.at(-1).x + SPACING)); }
    const hit = y + R > GROUND || pipes.some((p) => {
      const nx = Math.max(p.x, Math.min(BIRD_X, p.x + PIPE_W));
      const near = (top, bottom) => Math.hypot(BIRD_X - nx, y - Math.max(top, Math.min(y, bottom))) < R - 1;
      return near(-100, p.top) || near(p.top + GAP, GROUND);
    });
    if (!hit) return;
    fx.shake(8);
    fx.burst(BIRD_X, y, '#FFD34E', { count: 18, speed: 220, gravity: 500, life: 0.8 });
    v = -260;
    ctx.end({ title: 'Down you go', detail: `You passed ${score} ${score === 1 ? 'pipe' : 'pipes'}.`, score, delay: 900 });
  }
  function tumble(dt) { // after a crash the bird drops to the ground
    v += 1250 * dt;
    y = Math.min(GROUND - R, y + v * dt);
  }

  function draw() {
    fx.begin(g);
    g.fillStyle = '#BFDDE8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff';
    for (const [x, cy, r] of [[70, 90, 22], [96, 82, 28], [126, 92, 20], [260, 170, 18], [284, 162, 24], [310, 172, 17]]) {
      const period = W + 80, at = (((x - way * 0.2) % period) + period) % period;
      for (const cx of [at - 40, at - 40 - period]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
    }
    for (const p of pipes) {
      g.fillStyle = '#1F7A5C';
      g.fillRect(p.x + 4, 0, PIPE_W - 8, p.top);
      g.fillRect(p.x + 4, p.top + GAP, PIPE_W - 8, GROUND);
      g.fillStyle = '#1C2454';
      g.fillRect(p.x, p.top - 18, PIPE_W, 18);
      g.fillRect(p.x, p.top + GAP, PIPE_W, 18);
    }
    g.fillStyle = '#F2A516'; g.fillRect(0, GROUND, W, H - GROUND);
    g.fillStyle = '#D98C05';
    for (let x = -(way % 40); x < W; x += 40) g.fillRect(x, GROUND, 20, 12);
    g.fillStyle = '#1C2454'; g.fillRect(0, GROUND, W, 4);
    g.save();
    g.translate(BIRD_X, y);
    g.rotate(Math.max(-0.4, Math.min(1.1, v / 600)));
    g.fillStyle = '#D8352A'; g.beginPath(); g.moveTo(10, -5); g.lineTo(24, 1); g.lineTo(10, 7); g.fill();
    g.fillStyle = '#FFD34E'; g.strokeStyle = '#1C2454'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); const beat = flapped < 0.24 ? Math.sin((flapped / 0.24) * Math.PI) : 0;
    g.ellipse(-7, 2 + beat * 6, 8, 5 + beat * 2, -beat * 0.9, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#1C2454'; g.beginPath(); g.arc(6, -5, 2.5, 0, 7); g.fill();
    g.restore();
    fx.draw(g);
  }

  ctx.loop((dt) => { fx.update(dt); update(dt); draw(); }, (dt) => { fx.update(dt); tumble(dt); draw(); });
}
