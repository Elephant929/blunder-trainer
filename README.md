# Blunder trainer

Turn the mistakes from your own Chess.com games into puzzles, and practise them until they stick.

1. Type your Chess.com username to get your games.
2. Tap a game. Stockfish checks your moves and lists your blunders and mistakes.
3. Save the ones worth learning, with a note.
4. Practise them under **Train**. The ones you miss come back sooner.

Sign in with your username and a PIN of your choice to open the same puzzles in any browser. To send someone a link that opens with their games, add their username: `?player=USERNAME`.

## How it works

- `public/` is the site: plain HTML, CSS and JavaScript modules, with no build step. Games come from Chess.com's public API, straight to the browser, and Stockfish runs in the browser too.
- `src/worker.js` is a small Cloudflare Worker for online decks. Each player's puzzles are in their own SQLite Durable Object. The PIN is hashed in the browser and never sent.
- The browser keeps a copy of the deck, so practice works offline and changes are sent later.

## Run it yourself

It fits in Cloudflare's free plan. In the Cloudflare dashboard, go to **Workers & Pages > Create application > GitHub**, pick your copy of this repository, keep the settings and select **Save and Deploy**. To run it on your computer: `npx wrangler dev`.

## Credits and licence

GPLv3, see [LICENSE](LICENSE). It includes [Stockfish.js 18](https://github.com/nmrugg/stockfish.js) (GPLv3), [chess.js](https://github.com/jhlywa/chess.js) (BSD 2-Clause, see [LICENSE-chess.js](LICENSE-chess.js)), chess pieces by Colin M.L. Burnett (GPLv2+) and the [Rubik](https://github.com/googlefonts/rubik) typeface (SIL OFL 1.1, see [LICENSE-rubik](LICENSE-rubik)).

Not affiliated with Chess.com.
