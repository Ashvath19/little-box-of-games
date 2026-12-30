import { el } from '../dom.js';
import { newDeck, cardView, dress } from '../cards.js';
import { flip, fly, hop } from '../motion.js';

export function handValue(hand) {
  let total = hand.reduce((sum, c) => sum + Math.min(c.rank, 10), 0);
  const soft = hand.some((c) => c.rank === 1) && total <= 11;
  if (soft) total += 10;
  return total;
}
const natural = (hand) => hand.length === 2 && handValue(hand) === 21;

export default function create(ctx) {
  let chips = 100, bet = 0, deck = [], you = [], dealer = [], phase = 'bet';
  const dealerHand = el('div', { className: 'hand' });
  const yourHand = el('div', { className: 'hand' });
  const dealerNote = el('p');
  const yourNote = el('p');
  let holeHidden = false;
  const bets = el('div', { className: 'row' });
  const betButtons = [10, 25, 50].map((n) => ctx.button(`Bet ${n}`, () => deal(n)));
  const allIn = ctx.button('Bet everything', () => deal(chips));
  bets.append(...betButtons, allIn);
  const hitBtn = ctx.button('Hit', hit);
  const standBtn = ctx.button('Stand', stand);
  const doubleBtn = ctx.button('Double', double);
  const plays = el('div', { className: 'row' }, hitBtn, standBtn, doubleBtn);
  ctx.stage.append(el('div', { className: 'felt' }, dealerNote, dealerHand, yourNote, yourHand, bets, plays));

  function deal(amount) {
    if (phase !== 'bet' || amount > chips) return;
    bet = amount;
    chips -= bet;
    if (deck.length < 15) deck = newDeck();
    you = [deck.pop(), deck.pop()];
    dealer = [deck.pop(), deck.pop()];
    phase = 'play';
    dealerHand.replaceChildren();
    yourHand.replaceChildren();
    render();
    ctx.setStatus(`You bet ${bet}.`);
    if (natural(you) || natural(dealer)) { phase = 'wait'; ctx.after(ctx.reducedMotion ? 0 : 800, settle); } // let the cards land
    else hitBtn.focus({ preventScroll: true });
  }
  function hit() {
    if (phase !== 'play') return;
    you.push(deck.pop());
    render();
    const total = handValue(you);
    if (total > 21) settle();
    else if (total === 21) stand();
  }
  function double() {
    if (phase !== 'play' || chips < bet || you.length !== 2) return;
    chips -= bet;
    bet *= 2;
    you.push(deck.pop());
    render();
    if (handValue(you) > 21) settle(); else stand();
  }
  function stand() {
    if (phase !== 'play') return;
    phase = 'dealer';
    render();
    const next = () => {
      if (handValue(dealer) >= 17) { settle(); return; }
      dealer.push(deck.pop());
      render();
      ctx.after(550, next);
    };
    ctx.after(550, next);
  }
  function settle() {
    const mine = handValue(you), theirs = handValue(dealer);
    let paid = 0, text;
    if (natural(you) && !natural(dealer)) { paid = bet + Math.ceil(bet * 1.5); text = 'Blackjack.'; }
    else if (natural(dealer) && !natural(you)) text = 'The dealer has blackjack.';
    else if (mine > 21) text = `You went over with ${mine}.`;
    else if (theirs > 21) { paid = bet * 2; text = `The dealer went over with ${theirs}.`; }
    else if (mine > theirs) { paid = bet * 2; text = `Your ${mine} beats ${theirs}.`; }
    else if (mine < theirs) text = `The dealer's ${theirs} beats your ${mine}.`;
    else { paid = bet; text = `Both have ${mine}. You get your bet back.`; }
    chips += paid;
    phase = 'bet';
    render();
    const outcome = paid > bet ? ` You win ${paid - bet}.` : paid === 0 ? ` You lose ${bet}.` : '';
    ctx.setStatus(text + outcome);
    if (paid > bet) [...yourHand.children].forEach((card, i) => hop(card, 350 + i * 80));
    if (chips > 100) ctx.record(chips);
    if (chips === 0) ctx.end({ title: 'Out of chips', detail: text, delay: 1300 });
  }
  // New cards slide in from the top right corner of the table, one after the other.
  function dealIn(hand, cards, order) {
    const table = ctx.stage.getBoundingClientRect();
    const before = hand.children.length;
    const added = cards.slice(before).map((card) => cardView(card));
    hand.append(...added);
    added.forEach((card, i) => {
      const { width, height } = card.getBoundingClientRect();
      const delay = before ? 0 : (i * 2 + order) * 130;
      fly(card, new DOMRect(table.right - width, table.top, width, height), { duration: 320, delay, turn: true });
    });
  }
  function render() {
    const hidden = phase === 'play';
    if (holeHidden && !hidden) { // the dealer turns the second card up
      const hole = dealerHand.children[1], card = dealer[1];
      flip(hole, () => dress(hole, card));
    }
    dealIn(yourHand, you, 0);
    dealIn(dealerHand, dealer.map((c, i) => (hidden && i === 1 ? null : c)), 1);
    holeHidden = hidden;
    dealerNote.textContent = dealer.length ? `Dealer: ${handValue(hidden ? dealer.slice(0, 1) : dealer)}` : 'Dealer';
    yourNote.textContent = you.length ? `You: ${handValue(you)}` : 'You';
    bets.hidden = phase !== 'bet';
    plays.hidden = phase === 'bet';
    betButtons.forEach((b, i) => { b.disabled = [10, 25, 50][i] > chips; });
    for (const b of [hitBtn, standBtn]) b.disabled = phase !== 'play';
    doubleBtn.disabled = phase !== 'play' || you.length !== 2 || chips < bet;
    ctx.setScore(chips);
  }
  render();
  ctx.setStatus('Place a bet to deal.');
}
