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
