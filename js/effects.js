// Sparks, floating labels and screen shake for the canvas games.
export function createEffects(reducedMotion) {
  let bits = [], labels = [], strength = 0;
  return {
    burst(x, y, color, { count = 10, speed = 140, size = 5, life = 0.5, gravity = 0 } = {}) {
      if (reducedMotion) return;
      for (let i = 0; i < count && bits.length < 300; i++) {
        const angle = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
        bits.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, color, size, life, left: life, gravity });
      }
    },
    text(x, y, words, color, size = 18) { labels.push({ x, y, words, color, size, left: 0.8 }); },
    shake(amount) { if (!reducedMotion) strength = amount; },
    update(dt) {
      for (const b of bits) {
        b.left -= dt;
        b.vy += b.gravity * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      for (const l of labels) { l.left -= dt; if (!reducedMotion) l.y -= 42 * dt; }
      bits = bits.filter((b) => b.left > 0);
      labels = labels.filter((l) => l.left > 0);
      strength = Math.max(0, strength - strength * 9 * dt - dt);
    },
    // Draw the game between begin and draw, so the shake moves everything together.
    begin(g) {
      g.save();
      if (strength) g.translate((Math.random() - 0.5) * strength * 2, (Math.random() - 0.5) * strength * 2);
    },
    draw(g) {
      for (const b of bits) {
        const part = b.left / b.life, size = b.size * (0.4 + part * 0.6);
        g.globalAlpha = Math.min(1, part * 2);
        g.fillStyle = b.color;
        g.fillRect(b.x - size / 2, b.y - size / 2, size, size);
      }
      g.textAlign = 'center';
      for (const l of labels) {
        g.globalAlpha = Math.min(1, l.left * 2.5);
        g.fillStyle = l.color;
        g.font = `${l.size}px "Bowlby One", sans-serif`;
        g.fillText(l.words, l.x, l.y);
      }
      g.globalAlpha = 1;
      g.restore();
    },
  };
}
