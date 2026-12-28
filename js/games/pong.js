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
  let speed = 0, wait = 1, serveTo = Math.random() < 0.5 ? -1 : 1, aim = 0;

  function resetBall() {
    Object.assign(ball, { x: W / 2, y: H / 2, vx: 0, vy: 0 });
    wait = 0.9;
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
    if (!friend) aim = (Math.random() - 0.5) * 2 * LEVELS[mode].error;
  }

  function point(side) {
    points[side]++;
    serveTo = side ? -1 : 1;
    ctx.setScore(points.join(' to '));
    if (points[side] === TARGET) {
      const title = friend ? `${side ? 'Right' : 'Left'} player wins` : side ? 'Computer wins' : 'You win';
      ctx.end({ title, detail: `The match ended ${points.join(' to ')}.` });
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
    if (ball.x < -BALL) point(1);
    else if (ball.x > W + BALL) point(0);
  }

  function draw() {
    g.fillStyle = '#1F7A5C'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12);
    g.setLineDash([12, 12]); g.beginPath(); g.moveTo(W / 2, 8); g.lineTo(W / 2, H - 8); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fff'; g.font = '44px "Bowlby One", sans-serif'; g.textAlign = 'center';
    g.fillText(points[0], W / 2 - 60, 62); g.fillText(points[1], W / 2 + 60, 62);
    g.fillStyle = '#FFD34E'; g.fillRect(24, pads[0] - PAD_H / 2, PAD_W, PAD_H);
    g.fillStyle = '#FF8FA3'; g.fillRect(W - 24 - PAD_W, pads[1] - PAD_H / 2, PAD_W, PAD_H);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ball.x, ball.y, BALL, 0, 7); g.fill();
  }

  ctx.setScore('0 to 0');
  ctx.setStatus(friend ? 'Left player: W and S. Right player: up and down arrows.' : 'You are on the left.');
  ctx.loop((dt) => { update(dt); draw(); });
}
