# Little Box of Games

Sixteen small browser games in plain HTML, CSS and JavaScript. There is no build step, so GitHub Pages serves the files as they are.

## Run it locally

```bash
python3 -m http.server 8200 --bind 127.0.0.1
```

Run that from inside this folder, then open http://localhost:8200. Opening `index.html` as a file does not work, because browsers block JavaScript modules there.

## Add a game

1. Add an entry to `js/games.js`.
2. Create `js/games/<slug>.js` with a default export `create(ctx)`. `js/shell.js` documents what `ctx` offers.
3. Copy any file in `games/` to `games/<slug>.html` and change `data-game`.

## Online play

Chess, Tic Tac Toe, Four in a Row and Sea Battle can be played online through an invite link. `js/online.js` keeps each game as a list of moves in Firebase Realtime Database, with anonymous sign-in.

`database.rules.json` decides who can read and write. Each player can have five rooms at once, tracked under `hosts`; making a sixth replaces their oldest. GitHub Pages does not apply it: after changing it, paste it into the Rules tab of the database in the Firebase console.

To test without touching the real database, run the Firebase emulators for auth (port 9099) and database (port 9000), then add `?emulator` to a game's address on localhost.
