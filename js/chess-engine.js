// Chess rules and a small search. Squares are 0 (a8) to 63 (h1). White pieces are capitals.
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL = [...DIAGONAL, ...STRAIGHT];
const isWhite = (p) => p !== '' && p < 'a';
const on = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;

export function fromFen(fen) {
  const [rows, turn, castle, ep, half] = fen.split(' ');
  const b = [...rows.replaceAll('/', '')].flatMap((c) => (/\d/.test(c) ? Array(+c).fill('') : [c]));
  return { b, white: turn === 'w', castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : 'abcdefgh'.indexOf(ep[0]) + (8 - ep[1]) * 8, half: +(half ?? 0) };
}
export const startPosition = () => fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

export function attacked(b, sq, byWhite) {
  const x = sq % 8, y = sq >> 3;
  const own = (p) => (byWhite ? p.toUpperCase() : p);
  const at = (dx, dy) => (on(x + dx, y + dy) ? b[(y + dy) * 8 + x + dx] : null);
  const pawnY = byWhite ? 1 : -1;
  if (at(-1, pawnY) === own('p') || at(1, pawnY) === own('p')) return true;
  if (KNIGHT.some(([dx, dy]) => at(dx, dy) === own('n'))) return true;
  if (ALL.some(([dx, dy]) => at(dx, dy) === own('k'))) return true;
  for (const [dirs, slider] of [[DIAGONAL, 'b'], [STRAIGHT, 'r']]) {
    for (const [dx, dy] of dirs) {
      for (let i = 1; i < 8; i++) {
        const p = at(dx * i, dy * i);
        if (p === null) break;
        if (p === '') continue;
        if (p === own(slider) || p === own('q')) return true;
        break;
      }
    }
  }
  return false;
}
export const inCheck = (s, white = s.white) => attacked(s.b, s.b.indexOf(white ? 'K' : 'k'), !white);

function pseudoMoves(s, capturesOnly = false) {
  const { b, white } = s;
  const moves = [];
  for (let from = 0; from < 64; from++) {
    const p = b[from];
    if (p === '' || isWhite(p) !== white) continue;
    const x = from % 8, y = from >> 3, kind = p.toLowerCase();
    if (kind === 'p') {
      const dy = white ? -1 : 1;
      const push = (to) => {
        if (to >> 3 === (white ? 0 : 7)) for (const promo of 'qrbn') moves.push({ from, to, promo });
        else moves.push({ from, to });
      };
      if (!capturesOnly && b[from + dy * 8] === '') {
        push(from + dy * 8);
        if (y === (white ? 6 : 1) && b[from + dy * 16] === '') moves.push({ from, to: from + dy * 16 });
      }
      for (const dx of [-1, 1]) {
        if (!on(x + dx, y + dy)) continue;
        const to = from + dy * 8 + dx;
        if (b[to] !== '' ? isWhite(b[to]) !== white : to === s.ep) push(to);
      }
      continue;
    }
    const slides = 'brq'.includes(kind);
    for (const [dx, dy] of { n: KNIGHT, b: DIAGONAL, r: STRAIGHT, q: ALL, k: ALL }[kind]) {
      for (let i = 1; i < (slides ? 8 : 2) && on(x + dx * i, y + dy * i); i++) {
        const to = (y + dy * i) * 8 + x + dx * i;
        if (b[to] === '') { if (!capturesOnly) moves.push({ from, to }); continue; }
        if (isWhite(b[to]) !== white) moves.push({ from, to });
        break;
      }
    }
    if (kind === 'k' && !capturesOnly && s.castle) {
      const [short, long] = white ? 'KQ' : 'kq';
      const safe = (...squares) => squares.every((q) => !attacked(b, q, !white));
      if (s.castle.includes(short) && !b[from + 1] && !b[from + 2] && safe(from, from + 1, from + 2)) moves.push({ from, to: from + 2 });
      if (s.castle.includes(long) && !b[from - 1] && !b[from - 2] && !b[from - 3] && safe(from, from - 1, from - 2)) moves.push({ from, to: from - 2 });
    }
  }
  return moves;
}

export function play(s, { from, to, promo }) {
  const b = s.b.slice();
  const p = b[from], kind = p.toLowerCase(), capture = b[to] !== '';
  b[to] = promo ? (s.white ? promo.toUpperCase() : promo) : p;
  b[from] = '';
  let { castle } = s, ep = -1;
  if (kind === 'p') {
    if (to === s.ep) b[to + (s.white ? 8 : -8)] = '';
    if (Math.abs(to - from) === 16) ep = (from + to) / 2;
  }
  if (kind === 'k') {
    if (to - from === 2) { b[from + 1] = b[from + 3]; b[from + 3] = ''; }
    if (to - from === -2) { b[from - 1] = b[from - 4]; b[from - 4] = ''; }
  }
  if (castle) {
    for (const [square, rights] of [[0, 'q'], [4, 'kq'], [7, 'k'], [56, 'Q'], [60, 'KQ'], [63, 'K']]) {
      if (from === square || to === square) for (const r of rights) castle = castle.replace(r, '');
    }
  }
  return { b, white: !s.white, castle, ep, half: kind === 'p' || capture ? 0 : s.half + 1 };
}

export const legalMoves = (s) => pseudoMoves(s).filter((m) => !inCheck(play(s, m), s.white));

export function onlyKingsCanPlay(s) {
  const rest = s.b.filter((p) => p !== '' && !'kK'.includes(p)).map((p) => p.toLowerCase());
  return rest.length === 0 || (rest.length === 1 && 'bn'.includes(rest[0]));
}
// En passant only counts for repetition when a pawn could actually take.
export const positionKey = (s) => {
  const ep = s.ep >= 0 && legalMoves(s).some((m) => m.to === s.ep && s.b[m.from].toLowerCase() === 'p') ? s.ep : -1;
  return `${s.b.map((p) => p || '.').join('')}${s.white}${s.castle}${ep}`;
};

const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
function squareBonus(kind, x, y, endgame) { // y counts from the piece's own back row
  const centre = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
  switch (kind) {
    case 'p': return y * 5 + (x > 1 && x < 6 ? centre * 6 : 0) + (y === 6 ? 40 : 0);
    case 'n': return centre * 14 - 20;
    case 'b': return centre * 7 - (y === 0 ? 8 : 0);
    case 'r': return y === 6 ? 20 : x === 3 || x === 4 ? 6 : 0;
    case 'q': return centre * 3;
    default: return endgame ? centre * 12 : (y === 0 ? 0 : -25 * y) + (x === 6 || x === 2 ? 25 : 0);
  }
}
function evaluate(s) {
  let total = 0, officers = 0;
  for (const p of s.b) if (p && !'kKpP'.includes(p)) officers += VALUE[p.toLowerCase()];
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const w = isWhite(p), kind = p.toLowerCase();
    const worth = VALUE[kind] + squareBonus(kind, i % 8, w ? 7 - (i >> 3) : i >> 3, officers < 2600);
    total += w ? worth : -worth;
  }
  return s.white ? total : -total;
}

const gain = (s, m) => (s.b[m.to] ? VALUE[s.b[m.to].toLowerCase()] * 10 - VALUE[s.b[m.from].toLowerCase()] + 1000 : 0) + (m.promo === 'q' ? 9000 : 0);
const ordered = (s, moves) => moves.map((m) => [gain(s, m), m]).sort((a, b) => b[0] - a[0]).map(([, m]) => m);

function settle(s, alpha, beta) { // keep going through captures so trades are counted fully
  const still = evaluate(s);
  if (still >= beta) return beta;
  alpha = Math.max(alpha, still);
  for (const m of ordered(s, pseudoMoves(s, true))) {
    const next = play(s, m);
    if (inCheck(next, s.white)) continue;
    const score = -settle(next, -beta, -alpha);
    if (score >= beta) return beta;
    alpha = Math.max(alpha, score);
  }
  return alpha;
}
function search(s, depth, alpha, beta) {
  if (s.half >= 100) return 0;
  if (depth === 0) return settle(s, alpha, beta);
  let any = false;
  for (const m of ordered(s, pseudoMoves(s))) {
    const next = play(s, m);
    if (inCheck(next, s.white)) continue;
    any = true;
    const score = -search(next, depth - 1, -beta, -alpha);
    if (score >= beta) return beta;
    alpha = Math.max(alpha, score);
  }
  if (!any) return inCheck(s) ? -100000 - depth : 0;
  return alpha;
}

// noise makes weaker levels misjudge positions. seen(state) counts earlier visits, to avoid repeating.
export function bestMove(s, depth, noise = 0, seen = () => 0) {
  let best = null, top = -Infinity;
  for (const m of ordered(s, legalMoves(s))) {
    const next = play(s, m);
    // A little slack keeps scores near the top exact enough for the random nudge.
    let score = -search(next, depth - 1, -Infinity, noise ? Infinity : -top + 1);
    if (seen(next) >= 2) score = 0;
    score += Math.random() * noise;
    if (score > top) { top = score; best = m; }
  }
  return best;
}
