// Small animation helpers for page elements. They do nothing when the player prefers reduced motion.
// They use translate, scale and rotate, so they add to an element's own CSS transform.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function animate(node, frames, options) {
  if (reduced || !node?.animate) return null;
  return node.animate(frames, { duration: 220, easing: 'ease-out', ...options });
}

export const pop = (node, delay = 0) => animate(node, [{ scale: 0.3 }, { scale: 1.12, offset: 0.65 }, { scale: 1 }], { duration: 260, delay, fill: 'backwards' });
export const hop = (node, delay = 0) => animate(node, [{ translate: '0 0' }, { translate: '0 -14%' }, { translate: '0 0' }], { duration: 320, delay });
export const shake = (node, delay = 0) => animate(node, [0, -7, 6, -4, 3, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 340, delay });

// Moves a node from an old place on screen (a DOMRect) to where it is now.
export function fly(node, from, { duration = 240, delay = 0, turn = false } = {}) {
  if (reduced || !from) return;
  const to = node.getBoundingClientRect();
  const dx = from.left + from.width / 2 - to.left - to.width / 2;
  const dy = from.top + from.height / 2 - to.top - to.height / 2;
  const options = { duration, delay, fill: 'backwards', easing: 'cubic-bezier(.25,.8,.4,1)' };
  if (Math.abs(dx) + Math.abs(dy) > 1) {
    animate(node, [
      { translate: `${dx}px ${dy}px`, zIndex: 20, opacity: delay ? 0 : 1 }, // hidden until its turn
      { opacity: 1, offset: 0.08 },
      { translate: '0 0', zIndex: 20, opacity: 1 },
    ], options);
  }
  if (turn) animate(node, [{ scale: '.05 1' }, { scale: '1 1' }], options);
}

// Turns a card over. change() swaps the face while the card is edge on.
export function flip(node, change) {
  if (reduced) { change(); return; }
  animate(node, [{ scale: '1 1' }, { scale: '.02 1.05' }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => {
    change();
    node.getAnimations().forEach((a) => a.cancel());
    animate(node, [{ scale: '.02 1.05' }, { scale: '1 1' }], { duration: 150 });
  }, 110);
}

export function confetti(area) {
  if (reduced) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  area.append(layer);
  const { width, height } = area.getBoundingClientRect();
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = ['#D8352A', '#FFD34E', '#2F62C9', '#FF8FA3', '#FFFFFF', '#7FD1B0'][i % 6];
    layer.append(piece);
    animate(piece, [
      { translate: '0 -20px', rotate: '0deg' },
      { translate: `${(Math.random() - 0.5) * width * 0.3}px ${height + 20}px`, rotate: `${(Math.random() - 0.5) * 1400}deg` },
    ], { duration: 1300 + Math.random() * 1200, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'both' });
  }
  setTimeout(() => layer.remove(), 3100);
}
