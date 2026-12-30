// Builds the page around a game and gives the game its tools (ctx).
import { GAMES } from './games.js';
import { el } from './dom.js';
import { getBest, saveBest } from './scores.js';
import { animate, confetti } from './motion.js';

const roomCode = new URLSearchParams(location.hash.slice(1)).get('room');

const game = GAMES.find((g) => g.slug === document.body.dataset.game);
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', ' ': 'action', Enter: 'action',
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.title = `${game.name} | Little Box of Games`;
document.body.style.setProperty('--box', game.color);
document.body.style.setProperty('--box-ink', game.ink);

const bestText = () => {
  const best = getBest(game.slug);
  return best === null ? 'None yet' : `${best}${game.unit}`;
};
const scoreOut = el('output', {}, '0');
const bestOut = el('output', {}, bestText());
const statusLine = el('p', { className: 'status' });
statusLine.setAttribute('role', 'status');
const stage = el('div', { className: 'stage' });
const resultTitle = el('h2');
const resultDetail = el('p');
const againBtn = el('button', { type: 'button' }, 'Play again');
const lookBtn = el('button', { type: 'button', className: 'quiet' }, 'Look at the board');
const result = el('div', { className: 'result', hidden: true }, resultTitle, resultDetail,
  el('div', { className: 'row' }, againBtn, lookBtn));
const restartBtn = el('button', { type: 'button' }, 'Restart');
const options = el('div', { className: 'options' });
const onlinePanel = el('section', { className: 'online', hidden: true });
const inviteBtn = el('button', { type: 'button', hidden: !game.online || roomCode !== null }, 'Play a friend online');
const scores = el('div', { className: 'scores' }, el('p', {}, `${game.scoreLabel ?? 'Score'} `, scoreOut));
if (game.better) scores.append(el('p', {}, 'Best ', bestOut));

document.querySelector('#game').append(
  el('header', { className: 'bar' }, el('a', { className: 'back', href: '../' }, 'All games'), el('h1', {}, game.name), scores),
  onlinePanel,
  statusLine,
  el('div', { className: 'table' }, stage, result),
  el('div', { className: 'controls' }, restartBtn, options, inviteBtn),
  el('p', { className: 'how' }, game.how),
  el('p', { className: 'how-touch' }, game.touch),
);

const selects = new Map();
let run = null;
let create = null;
let session = null; // the online room, when there is one
let round = 0;

function makeContext(run) {
  const { signal } = run.abort;
  const active = () => run === current() && !run.ended;

  const ctx = {
    stage,
    reducedMotion,
    active,
    // Set only in online games. Entries arrive in the same order for both players.
    online: session && {
      first: (session.seat === 0) === (round % 2 === 0), // players take turns to go first
      key: `${roomCode}.${round}`,
      busy: session.busy,
      send: (text) => { if (active()) session.send(text); },
      receive: (fn) => { run.receive = fn; }, // fn(text, fromMe)
      idle: (fn) => { run.idle = fn; }, // fn() when every entry so far has been handled
    },
    setScore: (value) => {
      const text = String(value);
      if (text === scoreOut.textContent) return;
      scoreOut.textContent = text;
      if (game.better === 'high') animate(scoreOut, [{ scale: 1.5 }, { scale: 1 }]);
    },
    setStatus: (text) => { statusLine.textContent = text; },

    // Listener that is removed on restart and ignored once the game ends.
    on(target, type, fn, opts = {}) {
      target.addEventListener(type, (event) => { if (active()) fn(event); }, { ...opts, signal });
    },
    button(text, fn, className = '') {
      const b = el('button', { type: 'button', className }, text);
      ctx.on(b, 'click', fn);
      return b;
    },
    after(ms, fn) {
      run.timers.add(setTimeout(() => { if (active()) fn(); }, ms));
    },
    // fn(dt) runs every frame. outro(dt) takes over for a moment after the game ends.
    loop(fn, outro) {
      let last = null;
      const tick = (now) => {
        if (run !== current() || (run.ended && !(outro && now < run.endedAt + 1500))) return;
        run.frame = requestAnimationFrame(tick);
        if (document.hidden) { last = null; return; }
        const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
        last = now;
        (run.ended ? outro : fn)(dt);
      };
      run.frame = requestAnimationFrame(tick);
    },

    canvas(w, h, label) {
      const canvas = el('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', label);
      canvas.style.setProperty('--w', w);
      canvas.style.setProperty('--h', h);
      stage.append(canvas);
      stage.classList.add('captures-touch');
      // Enough pixels to stay sharp when a big screen enlarges the board.
      const dpr = window.devicePixelRatio || 1;
      const scale = Math.min(Math.max(Math.min(dpr, 2), canvas.getBoundingClientRect().width / w * dpr), 4);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const g = canvas.getContext('2d');
      g.scale(scale, scale);
      const toLocal = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
      };
      return { canvas, g, toLocal };
    },

    // fn(key, event): key is up, down, left, right, action or the raw key. Return true if handled.
    onKey(fn) {
      ctx.on(window, 'keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('select')) return;
        const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? e.key;
        if (k === 'action' && e.target.closest?.('button, a')) return;
        if (fn(k, e)) e.preventDefault();
      });
    },
    // Live set of held key codes, for games with continuous movement.
    heldKeys() {
      const held = new Set();
      ctx.on(window, 'keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('select')) return;
        held.add(e.code);
        if (e.code.startsWith('Arrow')) e.preventDefault();
      });
      ctx.on(window, 'keyup', (e) => held.delete(e.code));
      ctx.on(window, 'blur', () => held.clear());
      return held;
    },
    onSwipe(fn, { repeat = false } = {}) {
      stage.classList.add('captures-touch');
      let from = null;
      ctx.on(stage, 'pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; });
      ctx.on(window, 'pointermove', (e) => {
        if (!from) return;
        const dx = e.clientX - from.x;
        const dy = e.clientY - from.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        from = repeat ? { x: e.clientX, y: e.clientY } : null;
        fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      });
      for (const type of ['pointerup', 'pointercancel']) ctx.on(window, type, () => { from = null; });
    },
    // Arrow keys move focus around a grid of buttons. Pass a function if the active grid can change.
    gridNav(grid, cols) {
      ctx.onKey((k) => {
        const cells = typeof grid === 'function' ? grid() : grid;
        const step = { left: -1, right: 1, up: -cols, down: cols }[k];
        if (!step) return false;
        const at = cells.indexOf(document.activeElement);
        const to = at + step;
        if (at < 0) cells[0].focus();
        else if (Math.abs(step) === 1 ? Math.floor(to / cols) === Math.floor(at / cols) : cells[to]) cells[to]?.focus();
        return true;
      });
    },

    // Drop-down setting that is remembered and restarts the game when changed.
    option(name, label, choices, fallback) {
      if (session) return fallback;
      const store = `littlebox.option.${game.slug}.${name}`;
      if (!selects.has(name)) {
        const select = el('select', {}, ...choices.map(([value, text]) => el('option', { value }, text)));
        let saved = null;
        try { saved = localStorage.getItem(store); } catch { /* storage blocked */ }
        select.value = choices.some(([value]) => value === saved) ? saved : fallback;
        select.addEventListener('change', () => {
          try { localStorage.setItem(store, select.value); } catch { /* storage blocked */ }
          start();
        });
        options.append(el('label', {}, `${label} `, select));
        selects.set(name, select);
      }
      return selects.get(name).value;
    },

    // Save a best score without ending the game.
    record(score) {
      const isBest = saveBest(game, score);
      if (isBest) bestOut.textContent = bestText();
      return isBest;
    },
    end({ title, detail = '', score, won = false, delay = 500 }) {
      if (!active()) return;
      run.ended = true;
      run.endedAt = performance.now();
      const isBest = ctx.record(score);
      run.timers.add(setTimeout(() => {
        if (run !== current()) return;
        resultTitle.textContent = title;
        resultDetail.textContent = isBest ? `${detail} That is a new best.` : detail;
        result.hidden = false;
        if (won || isBest) confetti(stage.parentElement);
        // Wait before taking focus so a held game key does not press the button.
        run.timers.add(setTimeout(() => againBtn.focus({ preventScroll: true }), 400));
      }, delay));
    },
  };
  return ctx;
}

function current() { return run; }

function start() {
  if (run) {
    run.abort.abort();
    cancelAnimationFrame(run.frame);
    run.timers.forEach(clearTimeout);
  }
  run = { abort: new AbortController(), timers: new Set(), frame: 0, ended: false };
  result.hidden = true;
  stage.parentElement.querySelector('.confetti')?.remove();
  stage.replaceChildren();
  stage.className = 'stage';
  scoreOut.textContent = '0';
  statusLine.textContent = '';
  run.ctx = makeContext(run);
  create(run.ctx);
}

function restart() {
  document.activeElement?.blur();
  start();
}
restartBtn.addEventListener('click', () => {
  if (!session) restart();
  else if (!run?.ended && confirm('Give up this game?')) session.send('resign');
});
againBtn.addEventListener('click', () => { if (session) session.send('new'); else restart(); });
lookBtn.addEventListener('click', () => { result.hidden = true; restartBtn.focus(); });

// Online games. The room code is in the part of the address after #, which is not sent to the web server.
addEventListener('hashchange', () => location.reload());

inviteBtn.addEventListener('click', async () => {
  inviteBtn.disabled = true;
  inviteBtn.textContent = 'Making a link';
  try {
    const { createRoom } = await import('./online.js');
    location.hash = `room=${await createRoom(game.slug)}`; // hashchange reloads the page into the room
  } catch (error) {
    console.error(error);
    statusLine.textContent = 'The link could not be made. Check your connection and try again.';
    inviteBtn.disabled = false;
    inviteBtn.textContent = 'Play a friend online';
  }
});

async function goOnline() {
  const message = el('p', {}, 'Connecting.');
  message.setAttribute('role', 'status');
  const link = el('input', { type: 'text', readOnly: true, value: location.href });
  link.setAttribute('aria-label', 'Invite link');
  link.addEventListener('focus', () => link.select());
  const copy = el('button', { type: 'button' }, 'Copy link');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link.value); copy.textContent = 'Copied'; } catch { link.focus(); }
  });
  const share = el('button', { type: 'button', hidden: !navigator.share }, 'Share link');
  share.addEventListener('click', () => navigator.share({ title: game.name, url: link.value }).catch(() => {}));
  const invite = el('div', { className: 'row', hidden: true }, link, copy, share);
  const leave = el('a', { href: location.pathname + location.search }, 'Leave online game');
  onlinePanel.append(message, invite, leave);
  onlinePanel.hidden = false;
  stage.parentElement.hidden = true;
  restartBtn.hidden = true;
  restartBtn.textContent = 'Give up';

  let friend = { joined: false, here: false }, connected = true, closed = false;
  function show() {
    if (!session || closed) return;
    invite.hidden = friend.joined;
    message.textContent = !connected ? 'Connection lost. Trying to reconnect.'
      : !friend.joined ? 'Send this link to a friend. The game starts when they open it.'
        : friend.here ? 'Playing online with a friend.'
          : 'Your friend is not here right now. They can come back with the same link.';
    if (friend.joined && !run) {
      restartBtn.hidden = false;
      stage.parentElement.hidden = false;
      start();
      session.listen();
    }
  }
  try {
    const { joinRoom, RoomError } = await import('./online.js');
    try {
      session = await joinRoom(game.slug, roomCode, {
        friend: (now) => { friend = now; show(); },
        connection: (now) => { connected = now; show(); },
        entry(text, fromMe) {
          if (text === 'new') {
            if (run.ended) { round++; restart(); }
          } else if (run.ended) { /* late entry */
          } else if (text === 'resign') {
            run.ctx.end({ title: fromMe ? 'You gave up' : 'You win', won: !fromMe, detail: fromMe ? 'Your friend wins this one.' : 'Your friend gave up.' });
          } else run.receive?.(text, fromMe);
        },
        idle: () => { if (!run.ended) run.idle?.(); },
        failed: () => { statusLine.textContent = 'That did not go through. Refresh the page to carry on.'; },
        closed: () => { closed = true; message.textContent = 'This online game was closed.'; },
      });
      show();
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      message.textContent = error.message;
    }
  } catch (error) {
    console.error(error);
    message.textContent = 'The online game could not connect. Check your connection and refresh the page.';
  }
}

try {
  ({ default: create } = await import(`./games/${game.slug}.js`));
  if (game.online && roomCode !== null) await goOnline();
  else start();
} catch (error) {
  console.error(error);
  statusLine.textContent = 'This game did not load. Refresh the page to try again.';
}
