// Every game on the shelf. To add one: add an entry here, js/games/<slug>.js and games/<slug>.html.
const N = '#1C2454', W = '#FFFFFF', Y = '#FFD34E', R = '#D8352A', P = '#FF8FA3';
const svg = (body) => `<svg viewBox="0 0 200 130" aria-hidden="true">${body}</svg>`;
const disc = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const box = (x, y, w, h, fill, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const text = (x, y, size, fill, s) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" font-family="Bowlby One, sans-serif">${s}</text>`;
const tilt = (deg, x, y, body) => `<g transform="rotate(${deg} ${x} ${y})">${body}</g>`;
const grid = (cols, rows, fn) => Array.from({ length: cols * rows }, (_, i) => fn(i % cols, Math.floor(i / cols))).join('');
const HEART = 'M0 14C-22-2-12-18 0-7 12-18 22-2 0 14Z';
const SPADE = 'M0-16C22 2 12 14 3 8L7 18H-7L-3 8C-12 14-22 2 0-16Z';

export const GROUPS = [
  {
    name: 'Arcade',
    games: [
      {
        slug: 'snake', name: 'Snake', color: '#1F7A5C', ink: Y, better: 'high', unit: '',
        blurb: 'Eat, grow and stay out of your own way.',
        how: 'Turn with the arrow keys or WASD.', touch: 'Swipe to turn.',
        art: svg(`<path d="M22 104H78V62H36V26H122V88H160" fill="none" stroke="${Y}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>${disc(161, 85, 3.5, N)}${disc(172, 36, 12, R)}<path d="M172 25q2-9 9-9" stroke="${W}" stroke-width="4" fill="none"/>`),
      },
      {
        slug: 'muncher', name: 'Maze Muncher', color: '#1C2454', ink: Y, better: 'high', unit: '',
        blurb: 'Clear the maze before the ghosts reach you.',
        how: 'Steer with the arrow keys or WASD. Big dots let you eat the ghosts for a few seconds.',
        touch: 'Swipe to steer. Big dots let you eat the ghosts for a few seconds.',
        art: svg(`<path d="M52 66L86 44A40 40 0 1 0 86 88Z" fill="${Y}"/>${disc(98, 66, 6, W)}${disc(120, 66, 6, W)}<path d="M138 100V62a22 22 0 0 1 44 0v38l-11-9-11 9-11-9Z" fill="${P}"/>${disc(152, 62, 6, W)}${disc(170, 62, 6, W)}${disc(150, 62, 3, N)}${disc(168, 62, 3, N)}`),
      },
      {
        slug: 'wingit', name: 'Wing It', color: P, ink: N, better: 'high', unit: '',
        blurb: 'Keep a small bird in the air and out of the pipes.',
        how: 'Press space or click to flap.', touch: 'Tap to flap.',
        art: svg(`${box(136, 0, 34, 38, N)}${box(130, 34, 46, 12, N)}${box(136, 100, 34, 30, N)}${box(130, 90, 46, 12, N)}${disc(66, 66, 26, Y)}<path d="M88 58l22 9-22 9Z" fill="${R}"/>${disc(74, 57, 7, W)}${disc(76, 57, 3.5, N)}<ellipse cx="52" cy="72" rx="16" ry="10" fill="${W}"/>`),
      },
      {
        slug: 'pong', name: 'Ping Pong', color: '#D8352A', ink: W, better: null, unit: '',
        blurb: 'First to seven points takes the match.',
        how: 'Move with W and S, the arrow keys or the mouse. With a friend, the right player uses the up and down arrows.',
        touch: 'Drag to move. With a friend, each of you drags on your own half.',
        art: svg(`${tilt(-35, 74, 70, `${disc(74, 54, 32, N)}${box(67, 82, 14, 38, Y, 5)}`)}${disc(146, 40, 13, W)}<path d="M116 62l12-8M122 74l12-10" stroke="${W}" stroke-width="5" stroke-linecap="round"/>`),
      },
    ],
  },
  {
    name: 'Board games',
    games: [
      {
        slug: 'chess', online: true, name: 'Chess', color: '#1F7A5C', ink: W, better: null, unit: '', scoreLabel: 'Move',
        blurb: 'Play the computer at three strengths, or a friend.',
        how: 'Click a piece, then a marked square. Arrow keys and Enter also work. Pawns become queens at the far end.',
        touch: 'Tap a piece, then a marked square. Pawns become queens at the far end.',
        art: svg(`${grid(10, 2, (c, r) => ((c + r) % 2 ? '' : box(c * 20, 90 + r * 20, 20, 20, N)))}<path d="M76 100h50l-5-15c12-28 2-58-26-64l-3-11-10 15c-12 9-20 20-24 32l10 9 20-9c-4 14-12 20-12 43Z" fill="${W}"/>${disc(88, 39, 4, N)}`),
      },
      {
        slug: 'tictactoe', online: true, name: 'Tic Tac Toe', color: '#F2A516', ink: N, better: null, unit: '', scoreLabel: 'Wins this visit',
        blurb: 'Three in a row, against the computer or a friend.',
        how: 'Click a square, or use the arrow keys and Enter.', touch: 'Tap a square.',
        art: svg(`<path d="M80 14v102M120 14v102M44 48h112M44 82h112" stroke="${N}" stroke-width="7" stroke-linecap="round"/><path d="M52 20l18 18m0-18L52 38M91 56l18 18m0-18L91 74M130 90l18 18m0-18l-18 18" stroke="${R}" stroke-width="8" stroke-linecap="round"/><circle cx="139" cy="30" r="9" fill="none" stroke="${W}" stroke-width="7"/><circle cx="61" cy="99" r="9" fill="none" stroke="${W}" stroke-width="7"/>`),
      },
      {
        slug: 'seabattle', online: true, name: 'Sea Battle', color: '#0B6673', ink: W, better: 'low', unit: ' shots', scoreLabel: 'Shots',
        blurb: 'Hide your fleet and find theirs first.',
        how: 'Place your five ships, pressing R to turn them. Then click the enemy sea to fire.',
        touch: 'Place your five ships, then tap the enemy sea to fire.',
        art: svg(`<path d="M22 74h156l-20 30H44Z" fill="${N}"/>${box(70, 52, 60, 22, W)}${box(86, 30, 14, 22, R)}${box(106, 38, 12, 14, R)}${box(128, 60, 32, 6, W)}<path d="M0 112q12-12 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0v18H0Z" fill="${Y}"/>`),
      },
      {
        slug: 'four', online: true, name: 'Four in a Row', color: '#2F62C9', ink: W, better: null, unit: '', scoreLabel: 'Wins this visit',
        blurb: 'Drop discs and line up four of them.',
        how: 'Click a column, or use the arrow keys and Enter.', touch: 'Tap a column.',
        art: svg(grid(5, 4, (c, r) => disc(36 + c * 32, 18 + r * 31, 12, c === 4 - r - 0 ? Y : (r === 3 && c < 4) || (r === 2 && c === 3) ? R : N))),
      },
    ],
  },
  {
    name: 'Card games',
    games: [
      {
        slug: 'lastcard', name: 'Last Card', color: '#D8352A', ink: Y, better: null, unit: '', scoreLabel: 'Wins this visit',
        blurb: 'Match the colour or the number and empty your hand.',
        how: 'Click a raised card to play it, or click the deck to draw.', touch: 'Tap a raised card to play it, or tap the deck to draw.',
        art: svg(`${tilt(-20, 100, 130, `${box(72, 28, 52, 78, '#2F62C9', 6, `stroke="${W}" stroke-width="5"`)}`)}${tilt(18, 100, 130, `${box(78, 28, 52, 78, '#1F7A5C', 6, `stroke="${W}" stroke-width="5"`)}`)}${box(74, 24, 54, 82, Y, 6, `stroke="${W}" stroke-width="5"`)}${text(101, 80, 40, N, '7')}`),
      },
      {
        slug: 'blackjack', name: 'Blackjack', color: '#1C2454', ink: W, better: 'high', unit: ' chips', scoreLabel: 'Chips',
        blurb: 'Get closer to 21 than the dealer. Play chips only.',
        how: 'Pick a bet, then hit, stand or double. The dealer stands on 17.', touch: 'Pick a bet, then hit, stand or double. The dealer stands on 17.',
        art: svg(`${tilt(-10, 80, 70, `${box(48, 20, 60, 88, W, 6)}${text(66, 48, 24, N, 'A')}<path transform="translate(80 78) scale(1.4)" d="${SPADE}" fill="${N}"/>`)}${tilt(10, 124, 70, `${box(92, 22, 60, 88, W, 6, `stroke="${N}" stroke-width="3"`)}${text(110, 50, 24, R, 'K')}<path transform="translate(124 82) scale(1.4)" d="${HEART}" fill="${R}"/>`)}`),
      },
      {
        slug: 'higherlower', name: 'Higher or Lower', color: '#0B6673', ink: Y, better: 'high', unit: '', scoreLabel: 'Streak',
        blurb: 'Guess the next card for as long as you can.',
        how: 'Click a button, or press the up and down arrow keys. Aces are low, and a matching card is safe.',
        touch: 'Tap a button. Aces are low, and a matching card is safe.',
        art: svg(`${box(68, 20, 64, 90, W, 6)}${text(100, 78, 36, N, '?')}<path d="M36 34l20 30H16Z" fill="${Y}"/><path d="M164 96l20-30h-40Z" fill="${P}"/>`),
      },
      {
        slug: 'solitaire', name: 'Solitaire', color: '#6B3FA0', ink: W, better: 'low', unit: ' moves', scoreLabel: 'Moves',
        blurb: 'Sort the whole deck, one suit at a time.',
        how: 'Click a card, then click where it goes. Double-click sends a card to its suit pile.',
        touch: 'Tap a card, then tap where it goes. Tap it twice to send it to its suit pile.',
        art: svg(`${[0, 1, 2].map((i) => box(24 + i * 54, 14 + i * 14, 46, 62, Y, 5, `stroke="${N}" stroke-width="3"`)).join('')}${[0, 1, 2].map((i) => box(24 + i * 54, 32 + i * 18, 46, 62, W, 5, `stroke="${N}" stroke-width="3"`)).join('')}<path transform="translate(47 63)" d="${HEART}" fill="${R}"/><path transform="translate(101 81)" d="${SPADE}" fill="${N}"/><path transform="translate(155 99)" d="${HEART}" fill="${R}"/>`),
      },
    ],
  },
  {
    name: 'Puzzles and classics',
    games: [
      {
        slug: 'doubles', name: '2048', color: '#F2A516', ink: N, better: 'high', unit: '',
        blurb: 'Slide matching tiles together until one says 2048.',
        how: 'Slide the tiles with the arrow keys or WASD.', touch: 'Swipe to slide the tiles.',
        art: svg([['2', W, N], ['4', Y, N], ['8', R, W], ['16', N, W]].map(([n, fill, ink], i) => box(50 + (i % 2) * 52, 14 + (i >> 1) * 52, 47, 47, fill, 5) + text(73.5 + (i % 2) * 52, 46 + (i >> 1) * 52, 22, ink, n)).join('')),
      },
      {
        slug: 'mines', name: 'Mines', color: '#1C2454', ink: P, better: 'low', unit: ' s', scoreLabel: 'Seconds',
        blurb: 'Clear the field without setting anything off.',
        how: 'Click to open a square and right-click to flag it. Arrow keys move, Enter opens, F flags.',
        touch: 'Tap to open a square. Turn on flag mode to place flags.',
        art: svg(`${[0, 45, 90, 135].map((a) => tilt(a, 84, 68, box(78, 18, 12, 100, P, 5))).join('')}${disc(84, 68, 36, P)}${disc(72, 56, 8, W)}${box(146, 40, 6, 72, W)}<path d="M152 40l32 14-32 14Z" fill="${R}"/>`),
      },
      {
        slug: 'bricks', name: 'Bricks', color: '#2F62C9', ink: Y, better: 'high', unit: '',
        blurb: 'Keep the ball up and take the wall apart.',
        how: 'Move with the mouse or the left and right arrow keys. Space or a click launches the ball.',
        touch: 'Drag to move and tap to launch.',
        art: svg(`${grid(4, 3, (c, r) => (r === 2 && c === 2 ? '' : box(16 + c * 43, 16 + r * 19, 38, 14, [Y, W, P][r], 2)))}${disc(122, 72, 8, W)}${box(66, 104, 68, 12, Y, 6)}`),
      },
      {
        slug: 'pairs', name: 'Pairs', color: P, ink: N, better: 'low', unit: ' moves', scoreLabel: 'Moves',
        blurb: 'Remember where things are and match them up.',
        how: 'Click two cards to turn them over.', touch: 'Tap two cards to turn them over.',
        art: svg([[-10, 62], [9, 138]].map(([a, x]) => tilt(a, x, 65, `${box(x - 28, 22, 56, 82, W, 6, `stroke="${N}" stroke-width="4"`)}<path transform="translate(${x} 63)" d="M0-20L6-6 20-6 9 4 13 18 0 9-13 18-9 4-20-6-6-6Z" fill="${R}"/>`)).join('')),
      },
    ],
  },
];

export const GAMES = GROUPS.flatMap((group) => group.games);
