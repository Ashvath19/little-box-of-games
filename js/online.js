// Two-player rooms on Firebase. A room holds an append-only log of short text entries.
// Both browsers read the same log in the same order, so they always agree on the game,
// and reopening the link replays it. Access is controlled by database.rules.json.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';
// This config only names the project. It is meant to be public.
const CONFIG = {
  apiKey: 'AIzaSyCk_37lympjtHJyjBjod7yVefWiM7jrrJ4',
  authDomain: 'little-box-of-games.firebaseapp.com',
  databaseURL: 'https://little-box-of-games-default-rtdb.firebaseio.com',
  projectId: 'little-box-of-games',
  storageBucket: 'little-box-of-games.firebasestorage.app',
  messagingSenderId: '3733406246',
  appId: '1:3733406246:web:6a1d9774c80435d3361ce7',
};
const DAY = 24 * 60 * 60 * 1000;
const MINE = 'littlebox.rooms';
const CODE = /^[a-z0-9]{10}$/;
const SLOTS = ['s0', 's1', 's2', 's3', 's4']; // each player can have this many rooms at once

// An error whose message can be shown to the player.
export class RoomError extends Error {}

// Firebase waits forever when there is no connection, so give up after a while.
const soon = (promise) => Promise.race([promise, new Promise((_, reject) => { setTimeout(() => reject(new Error('Timed out')), 15000); })]);

let connecting = null;
function connect() {
  connecting ??= (async () => {
    const [{ initializeApp }, A, D] = await Promise.all(['app', 'auth', 'database'].map((name) => import(`${SDK}/firebase-${name}.js`)));
    const app = initializeApp(CONFIG);
    // Not getAuth(), which also loads Google's pop-up sign-in code on phones.
    const auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence, A.browserSessionPersistence] });
    D.forceWebSockets(); // the fallback adds scripts to the page, which the pages' security policy blocks
    const db = D.getDatabase(app);
    // Tests only: add ?emulator on localhost to use the Firebase emulator.
    if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emulator')) {
      A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      D.connectDatabaseEmulator(db, '127.0.0.1', 9000);
    }
    await auth.authStateReady();
    const user = auth.currentUser ?? (await A.signInAnonymously(auth)).user;
    return { D, db, uid: user.uid };
  })();
  connecting.catch(() => { connecting = null; });
  return connecting;
}

function newCode() {
  const letters = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 letters, without the lookalikes l, o, 0 and 1
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => letters[n % 32]).join('');
}

// Remembers the rooms made in this browser so that old ones can be deleted.
function myRooms() {
  try {
    const list = JSON.parse(localStorage.getItem(MINE));
    return Array.isArray(list) ? list.filter((r) => CODE.test(r?.code)) : [];
  } catch { return []; }
}

export async function createRoom(game) {
  const { D, db, uid } = await soon(connect());
  const code = newCode();
  const room = { game, host: uid, created: D.serverTimestamp() };
  // null means the database still has the older rules, which know nothing about slots.
  const slots = await soon(D.get(D.ref(db, `hosts/${uid}`))).then((s) => s.val() ?? {}, () => null);
  if (!slots) await soon(D.set(D.ref(db, `rooms/${code}`), room));
  else {
    // Use a free slot. If all are taken, the oldest room makes way for the new one.
    const madeAt = (slot) => (slots[slot] ? myRooms().find((r) => r.code === slots[slot])?.at ?? 1 : 0);
    const slot = SLOTS.reduce((a, b) => (madeAt(b) < madeAt(a) ? b : a));
    const changes = { [`rooms/${code}`]: { ...room, slot }, [`hosts/${uid}/${slot}`]: code };
    if (slots[slot]) changes[`rooms/${slots[slot]}`] = null;
    await soon(D.update(D.ref(db), changes));
  }
  const old = myRooms().filter((r) => !(Date.now() - r.at < DAY));
  const keep = myRooms().filter((r) => Date.now() - r.at < DAY);
  try { localStorage.setItem(MINE, JSON.stringify([...keep, { code, at: Date.now() }])); } catch { /* storage blocked */ }
  old.forEach((r) => D.remove(D.ref(db, `rooms/${r.code}`)).catch(() => {}));
  return code;
}

// on.friend({ joined, here }), on.connection(online), on.entry(text, fromMe), on.idle(), on.closed()
export async function joinRoom(game, code, on) {
  if (!CODE.test(code)) throw new RoomError('This invite link is not complete. Ask your friend to send it again.');
  const { D, db, uid } = await soon(connect());
  const at = (path) => D.ref(db, `rooms/${code}${path}`);
  let room = (await soon(D.get(at('')))).val();
  if (!room) throw new RoomError('This game has ended or the link is wrong. Start a new one and send the new link.');
  if (room.game !== game) throw new RoomError('This link is for a different game. Ask your friend to send it again.');
  if (room.host !== uid && !room.guest) {
    await soon(D.set(at('/guest'), uid)).catch(() => {}); // refused if someone else got there first
    room = (await soon(D.get(at('')))).val() ?? {};
  }
  if (room.host !== uid && room.guest !== uid) throw new RoomError('Two people are already playing with this link. Start a new game to invite someone.');

  const seat = room.host === uid ? 'host' : 'guest';
  const other = seat === 'host' ? 'guest' : 'host';
  let log = {}, done = 0, pending = -1, draining = false, closed = false;
  const outbox = [];

  function drain() {
    if (draining || closed) return;
    draining = true;
    try {
      while (log[done] && done !== pending) {
        const { by, v } = log[done++];
        on.entry(String(v), by === uid);
      }
    } finally { draining = false; }
    if (pending >= 0) return;
    if (outbox.length) post();
    else on.idle();
  }
  // Entries count only after the server accepts them, so both sides see one order.
  async function post() {
    const n = pending = done;
    try {
      await D.set(at(`/log/${n}`), { by: uid, v: outbox[0] });
      outbox.shift();
    } catch (error) {
      if (!log[n] || log[n].by === uid) { // refused for some reason other than losing a race
        console.error(error);
        outbox.length = 0;
        pending = -1;
        on.failed();
        return;
      }
    }
    pending = -1;
    drain();
  }

  let friend = { joined: Boolean(room.guest), here: false };
  const tell = (change) => { friend = { ...friend, ...change }; on.friend(friend); };
  const mark = at(`/here/${seat}`);
  let online = false;
  const lost = () => { if (!closed) { closed = true; on.closed(); } };
  const announce = async () => {
    try { await D.onDisconnect(mark).remove(); await D.set(mark, true); } catch { /* the room is gone */ }
  };
  D.onValue(D.ref(db, '.info/connected'), (s) => { online = s.val() === true; on.connection(online); if (online) announce(); });
  // A second tab closing clears the mark, so put it back.
  D.onValue(mark, (s) => { if (online && !closed && !s.exists()) announce(); });
  D.onValue(at('/host'), (s) => { if (!s.exists()) lost(); }, lost);
  D.onValue(at('/guest'), (s) => { if (s.exists()) tell({ joined: true }); });
  D.onValue(at(`/here/${other}`), (s) => tell({ here: s.val() === true }));

  return {
    seat: seat === 'host' ? 0 : 1,
    // Call once the game is on screen and ready for entries.
    listen() { D.onValue(at('/log'), (s) => { log = s.val() ?? {}; drain(); }); },
    send(text) {
      if (closed) return;
      outbox.push(text);
      if (pending < 0 && !draining) post();
    },
    busy: () => pending >= 0 || outbox.length > 0,
  };
}
