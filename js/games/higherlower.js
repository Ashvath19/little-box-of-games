import { el } from '../dom.js';
import { newDeck, dress, cardView, cardName } from '../cards.js';
import { flip, hop, shake } from '../motion.js';

export default function create(ctx) {
  let deck = newDeck();
  let card = deck.pop();
  let streak = 0, busy = false;
  const view = cardView(card, 'big');
  const higher = ctx.button('Higher', () => guess(1));
  const lower = ctx.button('Lower', () => guess(-1));
  ctx.stage.append(el('div', { className: 'felt' }, view, el('div', { className: 'row' }, higher, lower)));
  ctx.onKey((k) => {
    if (k !== 'up' && k !== 'down') return false;
    guess(k === 'up' ? 1 : -1);
    return true;
  });
  ctx.setStatus('Will the next card be higher or lower?');

  function guess(way) {
    if (busy) return;
    busy = true;
    const old = card;
    if (!deck.length) deck = newDeck();
    card = deck.pop();
    flip(view, () => dress(view, null, 'big'));
    setTimeout(() => flip(view, () => dress(view, card, 'big')), ctx.reducedMotion ? 0 : 270);
    ctx.after(ctx.reducedMotion ? 0 : 560, () => {
      const diff = Math.sign(card.rank - old.rank);
      const name = cardName(card);
      if (diff === -way) {
        shake(view);
        ctx.setStatus(`It was the ${name}.`);
        ctx.end({ title: 'Wrong way', detail: `The ${name} ended your streak of ${streak}.`, score: streak, delay: 900 });
        return;
      }
      if (diff === 0) ctx.setStatus(`Same rank, so you are safe. Streak still ${streak}.`);
      else { hop(view); ctx.setScore(++streak); ctx.setStatus(`Right. It was the ${name}.`); }
      busy = false;
    });
  }
}
