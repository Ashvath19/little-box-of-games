import { el, pick } from '../dom.js';
import { animate, pop, shake } from '../motion.js';

const N = 10;
const UNKNOWN = 5;
const FLEET = [['Carrier', 5], ['Battleship', 4], ['Cruiser', 3], ['Submarine', 3], ['Destroyer', 2]];

export function shipCells(at, size, down) {
  const x = at % N, y = Math.floor(at / N);
  if ((down ? y : x) + size > N) return null;
  return Array.from({ length: size }, (_, i) => at + i * (down ? N : 1));
}
const fits = (sea, cells) => cells !== null && cells.every((i) => sea.ship[i] === -1);
const newSea = () => ({ ship: Array(N * N).fill(-1), shot: Array(N * N).fill(false), left: FLEET.map(([, size]) => size) });
function place(sea, id, cells) { cells.forEach((i) => { sea.ship[i] = id; }); }
export function randomSea() {
  const sea = newSea();
  FLEET.forEach(([, size], id) => {
    let cells;
    do cells = shipCells(Math.floor(Math.random() * N * N), size, Math.random() < 0.5); while (!fits(sea, cells));
    place(sea, id, cells);
  });
  return sea;
}
// Returns { hit, sunk } where sunk is a ship number or -1.
export function fire(sea, i) {
  sea.shot[i] = true;
  const id = sea.ship[i];
  if (id === -1) return { hit: false, sunk: -1 };
  return { hit: true, sunk: --sea.left[id] === 0 ? id : -1 };
}

// The computer only uses what a player could see: shots, hits and which ships are sunk.
export function chooseShot(sea, skill) {
  const open = sea.shot.flatMap((shot, i) => (shot ? [] : [i]));
  if (Math.random() > skill) return pick(open);
  const heat = Array(N * N).fill(0);
  const wounded = (i) => sea.shot[i] && sea.ship[i] !== -1 && sea.left[sea.ship[i]] > 0;
  const blocked = (i) => sea.shot[i] && !wounded(i);
  FLEET.forEach(([, size], id) => {
    if (sea.left[id] === 0) return;
    for (let at = 0; at < N * N; at++) {
      for (const down of [false, true]) {
        const cells = shipCells(at, size, down);
        if (!cells || cells.some(blocked)) continue;
        const weight = 1 + 40 * cells.filter(wounded).length ** 2;
        cells.forEach((i) => { if (!sea.shot[i]) heat[i] += weight; });
      }
    }
  });
  const top = Math.max(...open.map((i) => heat[i]));
  return pick(open.filter((i) => heat[i] === top));
}

export default function create(ctx) {
  const level = ctx.option('level', 'Computer', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], 'medium');
  const skill = { easy: 0.35, medium: 0.75, hard: 1 }[level];
  let mine = newSea();
  const { online } = ctx;
  // Online, the friend's ships stay in their browser. UNKNOWN marks a hit on a ship that is still afloat.
  const theirs = online ? { ...newSea(), left: [...FLEET.map(([, size]) => size), 1] } : randomSea();
  let next = 0, down = false, hover = -1, phase = 'place', shots = 0;

  const makeGrid = (fn) => {
    const cells = Array.from({ length: N * N }, (_, i) => ctx.button('', () => fn(i)));
    const grid = el('div', { className: 'grid' }, ...cells);
    grid.style.setProperty('--cols', N);
    return { cells, grid };
  };
  const enemy = makeGrid(shoot);
  const own = makeGrid(put);
  const enemySide = el('section', { className: 'sea', hidden: true }, el('h2', {}, online ? "Your friend's sea" : 'Enemy sea'), enemy.grid);
  const ownSide = el('section', { className: 'sea' }, el('h2', {}, 'Your sea'), own.grid);
  const turnBtn = ctx.button('Turn ship', () => { down = !down; render(); });
  const randomBtn = ctx.button('Place them for me', () => { mine = randomSea(); next = FLEET.length; render(); });
  const startBtn = ctx.button('Start battle', () => {
    if (!online) begin();
    else if (!online.busy()) { saveFleet(); online.send('ready'); }
  });
  const tools = el('div', { className: 'row' }, turnBtn, randomBtn, startBtn);
  ctx.stage.append(el('div', { className: 'seas' }, enemySide, ownSide), tools);

  own.cells.forEach((cell, i) => {
    for (const type of ['pointerenter', 'focus']) ctx.on(cell, type, () => { hover = i; if (phase === 'place') render(); });
  });
  ctx.on(own.grid, 'pointerleave', () => { hover = -1; if (phase === 'place') render(); });
  ctx.gridNav(() => (phase === 'place' ? own.cells : enemy.cells), N);
  ctx.onKey((k) => {
    if (k.toLowerCase() !== 'r' || phase !== 'place') return false;
    down = !down; render(); return true;
  });

  function put(i) {
    if (phase !== 'place' || next >= FLEET.length) return;
    const cells = shipCells(i, FLEET[next][1], down);
    if (!fits(mine, cells)) { ctx.setStatus('That ship does not fit there.'); return; }
    place(mine, next++, cells);
    render();
  }
  // Online: 'ready', then 's:square' for a shot and 'r:square:hit:ship:start:down' for its result.
  // The player who was shot at sends the result. Both sides act on the result, not on the shot.
  const fleetKey = online && `littlebox.fleet.${online.key}`;
  const ready = { me: false, friend: false };
  let myTurn = online?.first, aimed = -1, owed = null, story = '';
  function saveFleet() {
    try { localStorage.setItem(fleetKey, JSON.stringify(mine.ship)); } catch { /* storage blocked */ }
  }
  function loadFleet() {
    if (next >= FLEET.length) return; // still in memory
    try {
      const ship = JSON.parse(localStorage.getItem(fleetKey));
      if (Array.isArray(ship) && ship.length === N * N) { mine.ship = ship; next = FLEET.length; }
    } catch { /* storage blocked */ }
  }
  function sayTurn() {
    ctx.setStatus(!ready.friend ? 'Your fleet is ready. Waiting for your friend to place their ships.'
      : `${story}${myTurn ? 'Your turn. Fire at the sea.' : "Your friend's turn."}`);
  }
  function resultOf(i) {
    const id = mine.ship[i];
    if (id < 0) return `r:${i}:0:-1:0:0`;
    const cells = mine.ship.flatMap((s, at) => (s === id ? [at] : []));
    const sunk = cells.every((at) => at === i || mine.shot[at]);
    return sunk ? `r:${i}:1:${id}:${cells[0]}:${cells[1] - cells[0] === N ? 1 : 0}` : `r:${i}:1:-1:0:0`;
  }
  online?.receive((text, fromMe) => {
    if (text === 'ready') {
      if (ready[fromMe ? 'me' : 'friend']) return;
      ready[fromMe ? 'me' : 'friend'] = true;
      if (fromMe) {
        loadFleet();
        saveFleet();
        begin();
        phase = 'wait';
      }
    } else if (/^s:\d{1,2}$/.test(text)) {
      const i = Number(text.slice(2)), sea = fromMe ? theirs : mine;
      if (!ready.me || !ready.friend || aimed >= 0 || fromMe !== myTurn || sea.shot[i]) return;
      aimed = i;
      if (!fromMe) owed = resultOf(i); // sent from idle, so a replay does not send it twice
      return;
    } else if (/^r(:-?\d{1,2}){5}$/.test(text)) {
      const [i, hit, id, start, down] = text.split(':').slice(1).map(Number);
      if (i !== aimed || fromMe === myTurn) return;
      if (fromMe) fire(mine, i);
      else {
        const cells = FLEET[id] && theirs.left[id] > 0 ? shipCells(start, FLEET[id][1], down === 1) : null;
        theirs.shot[i] = true;
        if (hit) theirs.ship[i] = UNKNOWN;
        if (cells?.includes(i) && cells.every((at) => theirs.ship[at] === UNKNOWN)) {
          place(theirs, id, cells);
          theirs.left[id] = 0;
        }
        ctx.setScore(++shots);
      }
      const sank = FLEET[id]?.[0].toLowerCase();
      story = fromMe ? (sank ? `Your friend sank your ${sank}. ` : hit ? 'Your friend hit one of your ships. ' : 'Your friend missed. ')
        : sank ? `You sank the ${sank}. ` : hit ? 'Hit. ' : 'Miss. ';
      aimed = -1;
      owed = null;
      myTurn = !myTurn;
    } else return;
    if (!ready.me) return; // still placing ships
    phase = ready.friend && myTurn ? 'you' : 'wait';
    render();
    sayTurn();
    if (theirs.left.slice(0, FLEET.length).every((n) => n === 0)) ctx.end({ title: 'You win', detail: `You sank the whole fleet in ${shots} shots.`, won: true, delay: 1300 });
    else if (mine.left.every((n) => n === 0)) ctx.end({ title: 'Your friend wins', detail: 'Your last ship went down.', delay: 900 });
  });
  online?.idle(() => { if (owed && !online.busy()) online.send(owed); });

  function begin() {
    phase = 'you';
    tools.hidden = true;
    enemySide.hidden = false;
    animate(enemySide, [{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], { duration: 320 });
    hover = -1;
    render();
    ctx.setStatus('Your turn. Fire at the enemy sea.');
  }
  function shoot(i) {
    if (phase !== 'you' || theirs.shot[i]) return;
    if (online) {
      if (!online.busy() && aimed < 0) online.send(`s:${i}`);
      return;
    }
    const { hit, sunk } = fire(theirs, i);
    ctx.setScore(++shots);
    phase = 'computer';
    render();
    if (theirs.left.every((n) => n === 0)) {
      ctx.end({ title: 'You win', detail: `You sank the whole fleet in ${shots} shots.`, score: shots, won: true, delay: 1300 });
      return;
    }
    const report = sunk >= 0 ? `You sank the ${FLEET[sunk][0].toLowerCase()}.` : hit ? 'Hit.' : 'Miss.';
    ctx.setStatus(report);
    ctx.after(850, () => answer(report));
  }
  function answer(report) {
    const result = fire(mine, chooseShot(mine, skill));
    phase = 'you';
    render();
    if (mine.left.every((n) => n === 0)) {
      ctx.end({ title: 'Computer wins', detail: 'Your last ship went down.', delay: 900 });
      return;
    }
    const reply = result.sunk >= 0 ? `The computer sank your ${FLEET[result.sunk][0].toLowerCase()}.` : result.hit ? 'The computer hit one of your ships.' : 'The computer missed.';
    ctx.setStatus(`${report} ${reply} Your turn.`);
  }

  // Shows what just happened on one square. A sunk ship goes down square by square.
  function react(cell, kind, at) {
    if (kind === 'ship') { pop(cell, at * 30); return; }
    const wave = (color, size) => animate(cell, [{ boxShadow: `0 0 0 0 ${color}`, zIndex: 3 }, { boxShadow: `0 0 0 ${size}px transparent`, zIndex: 3 }], { duration: 550, delay: at * 70 });
    if (kind === 'miss') {
      wave('#fff', 16);
      animate(cell, [{ scale: 0.4 }, { scale: 1 }], { duration: 300 });
    } else {
      wave('#FFD34E', kind === 'hit' ? 26 : 18);
      animate(cell, [{ scale: 1.7, backgroundColor: '#FFD34E', zIndex: 4 }, { scale: 0.85, zIndex: 4, offset: 0.6 }, { scale: 1, zIndex: 4 }], { duration: 380, delay: at * 70, fill: 'backwards' });
    }
  }
  function paint(cells, sea, showShips) {
    let changed = 0;
    cells.forEach((cell, i) => {
      const id = sea.ship[i], sunk = id >= 0 && sea.left[id] === 0;
      const kind = sea.shot[i] ? (id < 0 ? 'miss' : sunk ? 'hit sunk' : 'hit') : showShips && id >= 0 ? 'ship' : '';
      if ((cell.dataset.kind ?? '') !== kind) {
        cell.dataset.kind = kind;
        if (kind) react(cell, kind, changed++);
        if (kind.startsWith('hit') && changed === 1) shake(cell.parentElement);
      }
      cell.className = kind;
      cell.setAttribute('aria-label', `${'ABCDEFGHIJ'[Math.floor(i / N)]}${i % N + 1}, ${kind || 'open water'}`);
    });
  }
  function render() {
    paint(own.cells, mine, true);
    paint(enemy.cells, theirs, false);
    if (phase !== 'place') return;
    const placing = next < FLEET.length;
    startBtn.hidden = placing;
    turnBtn.hidden = !placing;
    if (placing) {
      const [name, size] = FLEET[next];
      ctx.setStatus(`Place your ${name.toLowerCase()}, ${size} squares long and pointing ${down ? 'down' : 'right'}.`);
      const cells = hover >= 0 ? shipCells(hover, size, down) : null;
      const ok = fits(mine, cells);
      if (hover >= 0) (cells ?? [hover]).forEach((i) => own.cells[i].classList.add(ok ? 'preview' : 'bad'));
    } else ctx.setStatus('Your fleet is ready. Start the battle, or shuffle the ships again.');
  }
  render();
}
