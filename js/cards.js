import { el, shuffle } from './dom.js';

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NAMES = { A: 'ace', J: 'jack', Q: 'queen', K: 'king' };
const SUITS = [['♠', 'spades'], ['♥', 'hearts'], ['♣', 'clubs'], ['♦', 'diamonds']];

// rank runs from 1 (ace) to 13 (king). Suits 1 and 3 are red.
export const newDeck = () => shuffle(Array.from({ length: 52 }, (_, i) => ({ rank: i % 13 + 1, suit: Math.floor(i / 13) })));
export const isRed = (card) => card.suit % 2 === 1;
export const cardName = (card) => `${RANK_NAMES[RANKS[card.rank - 1]] ?? RANKS[card.rank - 1]} of ${SUITS[card.suit][1]}`;
export const suitSign = (suit) => `${SUITS[suit][0]}\uFE0E`;

// Fills an element so it looks like the card. Pass null for a face-down card.
export function dress(node, card, extra = '') {
  node.className = `card ${extra} ${card ? (isRed(card) ? 'red' : '') : 'back'}`;
  node.setAttribute('aria-label', card ? cardName(card) : 'Face-down card');
  if (card) node.replaceChildren(el('span', { className: 'corner' }, RANKS[card.rank - 1] + suitSign(card.suit)), el('span', { className: 'suit' }, suitSign(card.suit)));
  else node.replaceChildren();
  return node;
}
export function cardView(card, extra) {
  const node = dress(el('div'), card, extra);
  node.setAttribute('role', 'img');
  return node;
}
