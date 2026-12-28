import { el } from '../dom.js';
import { startPosition, legalMoves, play, inCheck, bestMove, positionKey, onlyKingsCanPlay } from '../chess-engine.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const NAME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const LEVELS = { easy: [1, 130], medium: [2, 25], hard: [4, 0] };
const squareName = (i) => `${'abcdefgh'[i % 8]}${8 - (i >> 3)}`;

export default function create(ctx) {
  const mode = ctx.option('opponent', 'Opponent', [['easy', 'Easy computer'], ['medium', 'Medium computer'], ['hard', 'Hard computer'], ['friend', 'Friend, same screen']], 'easy');
  const friend = mode === 'friend';
  let state = startPosition(), moves = legalMoves(state), chosen = -1, last = null, count = 1, thinking = false;
  const visits = new Map([[positionKey(state), 1]]);
  const history = [];

  const cells = Array.from({ length: 64 }, (_, i) => ctx.button('', () => click(i)));
  const board = el('div', { className: 'grid chess' }, ...cells);
  board.style.setProperty('--cols', 8);
  const undo = ctx.button('Undo', () => {
    if (thinking || !history.length) return;
    for (let i = friend ? 1 : 2; i > 0 && history.length; i--) {
      const key = positionKey(state);
      visits.set(key, visits.get(key) - 1);
      ({ state, last, count } = history.pop());
    }
    chosen = -1;
    moves = legalMoves(state);
    render();
  });
  ctx.stage.append(board, undo);
  ctx.gridNav(cells, 8);

  function click(i) {
    if (thinking) return;
    const move = moves.find((m) => m.from === chosen && m.to === i && (!m.promo || m.promo === 'q'));
    if (move) { commit(move); return; }
    const piece = state.b[i];
    chosen = i !== chosen && piece && (piece < 'a') === state.white ? i : -1;
    render();
  }

  function commit(move) {
    history.push({ state, last, count });
    if (!state.white) count++;
    state = play(state, move);
    last = move;
    chosen = -1;
    moves = legalMoves(state);
    const key = positionKey(state);
    visits.set(key, (visits.get(key) ?? 0) + 1);
    thinking = !friend && !state.white && moves.length > 0;
    render();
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

  function finished(key) {
    const draw = (detail) => { ctx.end({ title: 'Draw', detail, delay: 900 }); return true; };
    if (!moves.length) {
      if (!inCheck(state)) return draw('Stalemate. There is no legal move.');
      const whiteWon = !state.white;
      const title = friend ? `${whiteWon ? 'White' : 'Black'} wins` : whiteWon ? 'You win' : 'Computer wins';
      ctx.end({ title, detail: `Checkmate on move ${count}.`, delay: 900 });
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
      const piece = state.b[i], white = piece && piece < 'a';
      cell.className = [
        (i % 8 + (i >> 3)) % 2 && 'dark', piece && (white ? 'white' : 'black'),
        last && (last.from === i || last.to === i) && 'last',
        check && piece === (state.white ? 'K' : 'k') && 'check',
        i === chosen && 'chosen', targets.has(i) && 'target',
      ].filter(Boolean).join(' ');
      cell.textContent = piece ? `${GLYPH[piece.toLowerCase()]}\uFE0E` : ''; // FE0E asks for text, not emoji
      const what = piece ? `${white ? 'white' : 'black'} ${NAME[piece.toLowerCase()]}` : 'empty';
      cell.setAttribute('aria-label', `${squareName(i)}, ${what}${targets.has(i) ? ', can move here' : ''}`);
    });
    undo.disabled = !history.length || thinking;
    ctx.setScore(count);
    const side = state.white ? 'White' : 'Black';
    ctx.setStatus((check && moves.length ? 'Check. ' : '') + (thinking ? 'The computer is thinking.' : friend ? `${side} to move.` : 'Your move. You are white.'));
  }
  render();
}
