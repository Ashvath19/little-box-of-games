import { el, shuffle } from '../dom.js';
import { animate, fly } from '../motion.js';

const COLORS = ['red', 'yellow', 'green', 'blue'];
const LABEL = { skip: '⊘', reverse: '⇄', draw2: '+2', wild: '★', wild4: '+4' };
const SPOKEN = { skip: 'skip', reverse: 'reverse', draw2: 'draw two', wild: 'wild', wild4: 'wild draw four' };
const isWild = (card) => card.value.startsWith('wild');

export function newDeck() {
  const deck = [];
  for (const color of COLORS) {
    deck.push({ color, value: '0' });
    for (const value of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2']) deck.push({ color, value }, { color, value });
  }
  for (let i = 0; i < 4; i++) deck.push({ color: 'wild', value: 'wild' }, { color: 'wild', value: 'wild4' });
  return shuffle(deck);
}
// A wild draw four is only allowed when no card matches the current colour.
export const canPlay = (card, top, color, hand) => (card.value === 'wild4'
  ? !hand.some((c) => c.color === color)
  : isWild(card) || card.color === color || card.value === top.value);

const spoken = (card) => (isWild(card) ? SPOKEN[card.value] : `${card.color} ${SPOKEN[card.value] ?? card.value}`);
let wins = 0;

export default function create(ctx) {
  const rivals = Number(ctx.option('rivals', 'Opponents', [['1', 'One'], ['2', 'Two'], ['3', 'Three']], '2'));
  const names = ['You', 'Ada', 'Ben', 'Cleo'].slice(0, rivals + 1);
  const deck = newDeck();
  const hands = names.map(() => deck.splice(-7));
  const pile = [deck.splice(deck.findIndex((c) => /^\d$/.test(c.value)), 1)[0]]; // start on a number
  let color = pile[0].color, turn = 0, way = 1, drawn = null, choosing = null;
  let nodes = new Map(); // the button for each card in your hand
  let shownTop = null, shownColor = color, player = 0, started = false;
  const shownCounts = names.map(() => 7);

  const rivalRow = el('div', { className: 'rivals' });
  const middle = el('div', { className: 'row' });
  const picker = el('div', { className: 'row' }, ...COLORS.map((c) => ctx.button(c[0].toUpperCase() + c.slice(1), () => {
    if (!choosing) return;
    const card = choosing;
    choosing = null;
    playCard(0, card, c);
  }, `u-${c}`)));
  const keepBtn = ctx.button('Keep it', () => { if (drawn) { drawn = null; pass(); } });
  const handRow = el('div', { className: 'hand lastcard-hand' });
  ctx.stage.append(el('div', { className: 'felt' }, rivalRow, middle, picker, keepBtn, handRow));
  ctx.setScore(wins);

  const next = (from, steps = 1) => (((from + way * steps) % names.length) + names.length) % names.length;
  function draw(who, count) {
    for (let i = 0; i < count; i++) {
      if (!deck.length) deck.push(...shuffle(pile.splice(0, pile.length - 1)));
      if (!deck.length) return; // every card is in somebody's hand
      hands[who].push(deck.pop());
    }
  }

  function playCard(who, card, chosenColor) {
    hands[who].splice(hands[who].indexOf(card), 1);
    pile.push(card);
    player = who;
    color = isWild(card) ? chosenColor : card.color;
    drawn = null;
    let note = `${names[who]} played ${spoken(card)}${isWild(card) ? ` and chose ${color}` : ''}.`;
    if (!hands[who].length) {
      turn = -1;
      render(note);
      if (who === 0) ctx.setScore(++wins);
      ctx.end({ title: who === 0 ? 'You win' : `${names[who]} wins`, detail: who === 0 ? 'Your hand is empty.' : `You had ${hands[0].length} ${hands[0].length === 1 ? 'card' : 'cards'} left.`, won: who === 0, delay: 1100 });
      return;
    }
    let steps = 1;
    if (card.value === 'reverse') {
      way *= -1;
      if (names.length === 2) steps = 2; // with two players it skips instead
    }
    if (card.value === 'skip') steps = 2;
    const victim = next(who);
    const penalty = { draw2: 2, wild4: 4 }[card.value];
    if (penalty) {
      draw(victim, penalty);
      steps = 2;
      note += ` ${names[victim]} ${victim === 0 ? 'draw' : 'draws'} ${penalty}.`;
    } else if (steps === 2) note += ` ${names[victim]} ${victim === 0 ? 'miss' : 'misses'} a turn.`;
    if (hands[who].length === 1) note += ` ${names[who]}: last card!`;
    turn = next(who, steps);
    render(note);
    if (turn !== 0) ctx.after(1100, computerTurn);
  }
  function pass(note = '') {
    turn = next(turn);
    render(note);
    if (turn !== 0) ctx.after(1100, computerTurn);
  }

  function computerTurn() {
    const who = turn, hand = hands[who];
    const options = () => hand.filter((c) => canPlay(c, pile.at(-1), color, hand));
    let playable = options();
    if (!playable.length) {
      draw(who, 1);
      playable = options();
      if (!playable.length) { pass(`${names[who]} drew a card.`); return; }
    }
    // Save wilds, and use penalty cards when the next player is close to winning.
    const danger = hands[next(who)].length <= 2;
    const worth = (c) => (isWild(c) ? (danger && c.value === 'wild4' ? 5 : -5) : /^\d$/.test(c.value) ? 1 : danger ? 4 : 2) + Math.random();
    const card = playable.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    const favourite = COLORS.map((c) => [hand.filter((h) => h.color === c).length + Math.random() * 0.5, c]).sort((a, b) => b[0] - a[0])[0][1];
    playCard(who, card, favourite);
  }

  function clickCard(card) {
    if (turn !== 0 || choosing || (drawn && card !== drawn) || !canPlay(card, pile.at(-1), color, hands[0])) return;
    if (isWild(card)) { choosing = card; render(); } else playCard(0, card);
  }
  function clickDeck() {
    if (turn !== 0 || drawn || choosing) return;
    const before = hands[0].length;
    draw(0, 1);
    if (hands[0].length === before) { pass('There are no cards left to draw.'); return; }
    const card = hands[0].at(-1);
    if (canPlay(card, pile.at(-1), color, hands[0])) {
      drawn = card;
      render(`You drew ${spoken(card)}. Play it or keep it.`);
    } else pass(`You drew ${spoken(card)}, which does not fit.`);
  }

  function dress(node, card, shade = card.color) {
    node.className += ` card lastcard-card u-${shade}`;
    node.append(LABEL[card.value] ?? card.value);
    node.setAttribute('aria-label', spoken(card));
    return node;
  }
  function render(note = '') {
    // Redrawing removes the focused button, so remember its place for people using a keyboard.
    const places = new Map([...nodes].map(([card, node]) => [card, node.getBoundingClientRect()]));
    const focused = document.activeElement;
    const inHand = [...handRow.children].indexOf(focused);
    const onDeck = middle.contains(focused);
    const extra = [picker, keepBtn].find((node) => node.contains(focused));
    rivalRow.replaceChildren(...names.slice(1).map((name, i) => el('span', { className: `rival ${turn === i + 1 ? 'turn' : ''}` }, `${name}: ${hands[i + 1].length} ${hands[i + 1].length === 1 ? 'card' : 'cards'}`)));
    const deckBtn = ctx.button('', clickDeck, 'card back lastcard-card');
    deckBtn.setAttribute('aria-label', 'Draw a card');
    const top = dress(el('div'), pile.at(-1), color); // a played wild shows the chosen colour
    top.setAttribute('role', 'img');
    const spot = el('div', { className: 'spot' }, top);
    const landed = shownTop && shownTop !== pile.at(-1);
    if (landed) { // keep the covered card in view while the new one flies in
      const under = dress(el('div'), shownTop, shownColor);
      under.setAttribute('aria-hidden', 'true');
      spot.prepend(under);
    }
    middle.replaceChildren(deckBtn, spot, el('span', {}, `Colour: ${color}`));
    picker.hidden = !choosing;
    keepBtn.hidden = !drawn || !!choosing;
    const order = [...COLORS, 'wild'];
    const sorted = [...hands[0]].sort((a, b) => order.indexOf(a.color) - order.indexOf(b.color) || a.value.localeCompare(b.value));
    nodes = new Map();
    handRow.replaceChildren(...sorted.map((card) => {
      const ok = turn === 0 && !choosing && (!drawn || card === drawn) && canPlay(card, pile.at(-1), color, hands[0]);
      const node = dress(ctx.button('', () => clickCard(card), ok || card === choosing ? 'playable' : ''), card);
      node.setAttribute('aria-disabled', String(!ok));
      nodes.set(card, node);
      return node;
    }));
    const deckPlace = deckBtn.getBoundingClientRect();
    if (landed) fly(top, places.get(pile.at(-1)) ?? rivalRow.children[player - 1]?.getBoundingClientRect(), { duration: 320, turn: player > 0 });
    let fresh = 0;
    for (const [card, node] of nodes) {
      if (places.has(card)) fly(node, places.get(card), { duration: 200 });
      else fly(node, deckPlace, { duration: 300, delay: fresh++ * (started ? 120 : 70), turn: true });
    }
    names.slice(1).forEach((_, i) => {
      if (hands[i + 1].length !== shownCounts[i + 1]) animate(rivalRow.children[i], [{ scale: 1.25 }, { scale: 1 }], { duration: 300 });
      shownCounts[i + 1] = hands[i + 1].length;
    });
    shownTop = pile.at(-1);
    shownColor = color;
    started = true;
    const prompt = choosing ? 'Pick a colour.' : turn === 0 && !drawn ? (handRow.querySelector('.playable') ? 'Your turn.' : 'Nothing fits, so draw a card.') : '';
    ctx.setStatus(`${note} ${prompt}`.trim());

    let target = null;
    if (inHand >= 0) target = choosing ? picker.querySelector('button') : [...handRow.children].at(Math.min(inHand, handRow.children.length - 1)) ?? deckBtn;
    else if (onDeck || extra?.hidden) target = deckBtn;
    target?.focus({ preventScroll: true });
  }
  render();
}
