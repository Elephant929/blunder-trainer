# Blunder trainer

Turn the mistakes from your own Chess.com games into puzzles, and practise them until they stick.

Open it at **https://elephant929.github.io/blunder-trainer/**. There is nothing to install and no account.

1. Type your Chess.com username to get your games.
2. Tap a game. Stockfish checks your moves and lists your blunders and mistakes.
3. Save the ones worth learning, with a note.
4. Practise them under **Train**. The ones you miss come back sooner.

To send someone a link that opens with their games, add their username: `?player=USERNAME`.

## How it works

- It is a static site: plain HTML, CSS and JavaScript modules, with no build step. Serve the folder with any web server, for example `python3 -m http.server`.
- Games come from Chess.com's public API, straight to the browser. PGN and FEN can also be pasted in.
- Puzzles are saved in the browser's local storage, one deck per username. **Deck > Save a backup** exports them to a file.

## Credits and licence

GPLv3, see [LICENSE](LICENSE). It includes [Stockfish.js 18](https://github.com/nmrugg/stockfish.js) (GPLv3), [chess.js](https://github.com/jhlywa/chess.js) (BSD 2-Clause, see [LICENSE-chess.js](LICENSE-chess.js)), chess pieces by Colin M.L. Burnett (GPLv2+) and the [Rubik](https://github.com/googlefonts/rubik) typeface (SIL OFL 1.1, see [LICENSE-rubik](LICENSE-rubik)).

Not affiliated with Chess.com.
