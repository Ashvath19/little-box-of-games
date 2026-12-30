import { el } from '../dom.js';
import { fly } from '../motion.js';
import { newDeck, dress, isRed, suitSign } from '../cards.js';

export function dealTable() {
  const deck = newDeck();
  const piles = Array.from({ length: 7 }, (_, i) => deck.splice(-(i + 1)).map((c, j) => ({ ...c, up: j === i })));
  return { piles, stock: deck, waste: [], suits: [[], [], [], []], moves: 0 };
}
export const fitsPile = (card, pile) => (pile.length ? pile.at(-1).up && pile.at(-1).rank === card.rank + 1 && isRed(pile.at(-1)) !== isRed(card) : card.rank === 13);
export const fitsSuit = (card, s) => s.suits[card.suit].length === card.rank - 1;

export default function create(ctx) {
  let s = dealTable();
  let chosen = null; // { from: array, at: index }
  const history = [];
  const top = el('div', { className: 'top' });
  const piles = el('div', { className: 'piles' });
  const undoBtn = ctx.button('Undo', () => {
    if (!history.length) return;
    s = { ...history.pop(), moves: s.moves + 1 };
    chosen = null;
    render();
  });
  const finishBtn = ctx.button('Finish it for me', () => { finishing = true; finishStep(); });
  let finishing = false;
  let wasteShown = -1; // how many cards the waste pile had when it was last drawn
  ctx.stage.append(el('div', { className: 'klondike' }, top, piles), el('div', { className: 'row' }, undoBtn, finishBtn));

  function change(fn) {
    history.push(structuredClone(s));
    fn();
    s.moves++;
    chosen = null;
    for (const pile of s.piles) if (pile.length) pile.at(-1).up = true;
    render();
    if (s.suits.every((suit) => suit.length === 13)) {
      ctx.end({ title: 'Solved', detail: `You sorted the deck in ${s.moves} moves.`, score: s.moves, won: true, delay: 900 });
    }
  }
  const moveTo = (target) => change(((from, at) => () => target.push(...from.splice(at)))(chosen.from, chosen.at));

  function turnStock() {
    if (finishing || (!s.stock.length && !s.waste.length)) return;
    change(() => {
      if (s.stock.length) s.waste.push(s.stock.pop());
      else s.stock = s.waste.splice(0).reverse();
    });
  }
  function clickSuit(i) {
    if (finishing) return;
    if (chosen && chosen.at === chosen.from.length - 1) {
      const card = chosen.from[chosen.at];
      if (card.suit === i && fitsSuit(card, s)) { moveTo(s.suits[i]); return; }
    }
    select(s.suits[i], s.suits[i].length - 1);
  }
  function clickCard(from, at) {
    if (finishing) return;
    if (chosen?.from === from && chosen.at === at) { // second click on the same card
      const card = from[at];
      if (at === from.length - 1 && fitsSuit(card, s)) moveTo(s.suits[card.suit]);
      else { chosen = null; render(); }
      return;
    }
    if (chosen && s.piles.includes(from) && from !== chosen.from && fitsPile(chosen.from[chosen.at], from)) { moveTo(from); return; }
    select(from, at);
  }
  function select(from, at) {
    chosen = at >= 0 && (from !== chosen?.from || at !== chosen.at) ? { from, at } : null;
    render();
  }
  function finishStep() {
    for (const from of s.piles.concat([s.waste])) {
      const card = from.at(-1);
      if (card && fitsSuit(card, s)) {
        chosen = { from, at: from.length - 1 };
        moveTo(s.suits[card.suit]);
        ctx.after(110, finishStep);
        return;
      }
    }
    finishing = false;
  }

  function slot(text, label, fn) {
    const b = ctx.button(text, fn, 'card empty');
    b.setAttribute('aria-label', label);
    return b;
  }
  const tag = (node, card) => { // lets the next redraw see where each card came from
    node.dataset.card = `${card.suit}-${card.rank}`;
    node.dataset.up = card.up === false ? '' : 'up';
    return node;
  };
  const face = (card, from, at, fn) => tag(dress(ctx.button('', fn), card, chosen?.from === from && at >= chosen.at ? 'chosen' : ''), { ...card, up: true });
  const cardsOnTable = () => [...top.querySelectorAll('[data-card]'), ...piles.querySelectorAll('[data-card]')];
  function moveCards(before, deckPlace) {
    const drew = s.waste.length > wasteShown && s.waste.length ? top.children[1] : null;
    cardsOnTable().forEach((node, i) => {
      const old = before.get(node.dataset.card);
      if (wasteShown < 0) fly(node, top.children[0].getBoundingClientRect(), { duration: 300, delay: i * 28 });
      else if (old) fly(node, old.place, { turn: old.up !== node.dataset.up });
      else if (node === drew) fly(node, deckPlace, { turn: true });
    });
    wasteShown = s.waste.length;
  }

  function render() {
    // Redrawing removes the focused button, so remember its place for people using a keyboard.
    const before = new Map(cardsOnTable().map((node) => [node.dataset.card, { place: node.getBoundingClientRect(), up: node.dataset.up }]));
    const deckPlace = top.firstElementChild?.getBoundingClientRect();
    const focused = document.activeElement;
    const inTop = [...top.children].indexOf(focused);
    const column = [...piles.children].indexOf(focused?.parentElement);
    const row = column < 0 ? -1 : [...focused.parentElement.children].indexOf(focused);
    const stock = s.stock.length ? dress(ctx.button('', turnStock), null) : slot(s.waste.length ? '↻' : '', s.waste.length ? 'Turn the deck over' : 'Deck is empty', turnStock);
    if (s.stock.length) stock.setAttribute('aria-label', `Deck, ${s.stock.length} cards left`);
    const w = s.waste.length - 1;
    const waste = w >= 0 ? face(s.waste[w], s.waste, w, () => clickCard(s.waste, w)) : el('span');
    top.replaceChildren(stock, waste, el('span'), ...s.suits.map((suit, i) => (suit.length
      ? face(suit.at(-1), suit, suit.length - 1, () => clickSuit(i))
      : slot(suitSign(i), `Empty ${['spades', 'hearts', 'clubs', 'diamonds'][i]} pile`, () => clickSuit(i)))));
    piles.replaceChildren(...s.piles.map((pile, i) => el('div', { className: 'pile' }, ...(pile.length
      ? pile.map((card, at) => {
        if (!card.up) { const back = tag(dress(el('div'), null), card); back.setAttribute('role', 'img'); return back; }
        return face(card, pile, at, () => clickCard(pile, at));
      })
      : [slot('K', `Empty column ${i + 1}, takes a king`, () => { if (!finishing && chosen && fitsPile(chosen.from[chosen.at], pile)) moveTo(pile); })]))));
    moveCards(before, deckPlace);
    undoBtn.disabled = !history.length || finishing;
    finishBtn.hidden = finishing || s.stock.length > 0 || s.waste.length > 1 || s.piles.some((pile) => pile.some((c) => !c.up));
    ctx.setScore(s.moves);

    const isButton = (node) => (node?.tagName === 'BUTTON' ? node : null);
    let target = null;
    if (inTop >= 0) target = isButton(top.children[inTop]) ?? stock;
    else if (column >= 0) target = isButton(piles.children[column].children[row]) ?? [...piles.children[column].querySelectorAll('button')].at(-1);
    else if ((focused === undoBtn && undoBtn.disabled) || (focused === finishBtn && finishBtn.hidden)) target = stock;
    target?.focus({ preventScroll: true });
  }
  render();
}
