import { el } from '../dom.js';
import { animate, fly } from '../motion.js';
import { startPosition, legalMoves, play, inCheck, bestMove, positionKey, onlyKingsCanPlay } from '../chess-engine.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const NAME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const LEVELS = { easy: [1, 130], medium: [2, 25], hard: [4, 0] };
const squareName = (i) => `${'abcdefgh'[i % 8]}${8 - (i >> 3)}`;

export default function create(ctx) {
  const mode = ctx.option('opponent', 'Opponent', [['easy', 'Easy computer'], ['medium', 'Medium computer'], ['hard', 'Hard computer'], ['friend', 'Friend, same screen']], 'easy');
  const { online } = ctx;
  const friend = !online && mode === 'friend';
  const white = !online || online.first; // the side you play
  let state = startPosition(), moves = legalMoves(state), chosen = -1, last = null, count = 1, thinking = false;
  const visits = new Map([[positionKey(state), 1]]);
  const history = [];
  const drawn = Array(64).fill(''); // the piece shown on each square

  const cells = Array.from({ length: 64 }, (_, i) => ctx.button('', () => click(i)));
  const shown = white ? cells : [...cells].reverse(); // your own side is at the bottom
  const board = el('div', { className: 'grid chess' }, ...shown);
  board.style.setProperty('--cols', 8);
  const undo = ctx.button('Undo', () => {
    if (thinking || !history.length) return;
    const taken = [];
    for (let i = friend ? 1 : 2; i > 0 && history.length; i--) {
      taken.push([last.to, last.from]);
      const key = positionKey(state);
      visits.set(key, visits.get(key) - 1);
      ({ state, last, count } = history.pop());
    }
    chosen = -1;
    moves = legalMoves(state);
    render();
    taken.forEach(([from, to]) => glide(from, to));
  });
  undo.hidden = Boolean(online);
  ctx.stage.append(board, undo);
  ctx.gridNav(shown, 8);
  online?.receive((text, fromMe) => {
    const [from, to] = text.split('-').map(Number);
    const move = moves.find((m) => m.from === from && m.to === to && (!m.promo || m.promo === 'q'));
    if (move && fromMe === (state.white === white)) commit(move);
  });

  function click(i) {
    if (thinking || (online && (state.white !== white || online.busy()))) return;
    const move = moves.find((m) => m.from === chosen && m.to === i && (!m.promo || m.promo === 'q'));
    if (move) {
      if (online) online.send(`${move.from}-${move.to}`);
      else commit(move);
      return;
    }
    const piece = state.b[i];
    chosen = i !== chosen && piece && (piece < 'a') === state.white ? i : -1;
    render();
  }

  function commit(move) {
    const captured = state.b[move.to], king = state.b[move.from].toLowerCase() === 'k';
    history.push({ state, last, count });
    if (!state.white) count++;
    state = play(state, move);
    last = move;
    chosen = -1;
    moves = legalMoves(state);
    const key = positionKey(state);
    visits.set(key, (visits.get(key) ?? 0) + 1);
    thinking = !friend && !online && !state.white && moves.length > 0;
    render();
    glide(move.from, move.to);
    const step = Math.sign(move.to - move.from);
    if (king && Math.abs(move.to - move.from) === 2) glide(step > 0 ? move.to + 1 : move.to - 2, move.to - step); // castling
    if (captured) {
      const ghost = el('span', { className: `taken ${captured < 'a' ? 'white' : 'black'}` }, `${GLYPH[captured.toLowerCase()]}\uFE0E`);
      const fade = animate(ghost, [{ opacity: 1, scale: 1 }, { opacity: 1, scale: 1, offset: 0.4 }, { opacity: 0, scale: 0.3 }], { duration: 340 });
      if (fade) { cells[move.to].append(ghost); fade.onfinish = () => ghost.remove(); }
    }
    if (finished(key)) return;
    if (thinking) {
      ctx.after(350, () => {
        const [depth, noise] = LEVELS[mode];
        const reply = bestMove(state, depth, noise, (next) => visits.get(positionKey(next)) ?? 0);
        thinking = false;
        commit(reply);
      });
    }
  }

  function glide(from, to) {
    const piece = cells[to].firstElementChild;
    if (!piece) return;
    fly(piece, cells[from].getBoundingClientRect(), { duration: 230 });
    animate(cells[to], [{ zIndex: 5 }, { zIndex: 5 }], { duration: 230 });
  }

  function finished(key) {
    const draw = (detail) => { ctx.end({ title: 'Draw', detail, delay: 900 }); return true; };
    if (!moves.length) {
      if (!inCheck(state)) return draw('Stalemate. There is no legal move.');
      const whiteWon = !state.white;
      const title = friend ? `${whiteWon ? 'White' : 'Black'} wins` : whiteWon === white ? 'You win' : online ? 'Your friend wins' : 'Computer wins';
      ctx.end({ title, detail: `Checkmate on move ${count}.`, won: !friend && whiteWon === white, delay: 1200 });
      return true;
    }
    if (onlyKingsCanPlay(state)) return draw('Neither side has enough pieces left to win.');
    if (visits.get(key) >= 3) return draw('The same position came up three times.');
    if (state.half >= 100) return draw('Fifty moves passed without a capture or pawn move.');
    return false;
  }

  function render() {
    const check = inCheck(state);
    const targets = new Set(moves.filter((m) => m.from === chosen).map((m) => m.to));
    cells.forEach((cell, i) => {
      const piece = state.b[i], isWhite = piece && piece < 'a';
      cell.className = [
        (i % 8 + (i >> 3)) % 2 && 'dark', piece && (isWhite ? 'white' : 'black'),
        last && (last.from === i || last.to === i) && 'last',
        check && piece === (state.white ? 'K' : 'k') && 'check',
        i === chosen && 'chosen', targets.has(i) && 'target',
      ].filter(Boolean).join(' ');
      if (piece !== drawn[i]) {
        cell.replaceChildren(...(piece ? [el('span', {}, `${GLYPH[piece.toLowerCase()]}\uFE0E`)] : [])); // FE0E asks for text, not emoji
        drawn[i] = piece;
      }
      const what = piece ? `${isWhite ? 'white' : 'black'} ${NAME[piece.toLowerCase()]}` : 'empty';
      cell.setAttribute('aria-label', `${squareName(i)}, ${what}${targets.has(i) ? ', can move here' : ''}`);
    });
    undo.disabled = !history.length || thinking;
    ctx.setScore(count);
    const side = state.white ? 'White' : 'Black';
    ctx.setStatus((check && moves.length ? 'Check. ' : '') + (thinking ? 'The computer is thinking.' : friend ? `${side} to move.` : `${state.white === white ? 'Your move' : "Your friend's move"}. You are ${white ? 'white' : 'black'}.`));
  }
  render();
}
