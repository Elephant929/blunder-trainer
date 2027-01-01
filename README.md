# Checkmeow Train

The name players see is in `public/name.js`, `public/index.html` and `public/manifest.webmanifest`. The project itself is still called blunder-trainer.

Turn the mistakes from your own Chess.com games into flashcards, and practise them until they stick.

1. Type your Chess.com username to get your games. **Refresh games** picks up one you just finished.
2. Scan a few games at a time. Stockfish finds your blunders and adds them as flashcards.
3. Or step through a game and mark any of your moves as a mistake, with your own comment and better move.
4. Practise under **Train**. Any move that avoids the danger is accepted. The ones you miss come back sooner. **Puzzles** lists them all, to play whenever you like. It can also look through a few games for positions with one clearly best move, for brilliant moves you could have played, and for losing positions you can turn around.
5. Or play a game under **Play**, against a bot, or a coach who gives advice in their own style. You can leave a game and continue it later, or go through any game with a coach. Each move you make is rated straight away, and your mistakes can become flashcards.

Sign in with your username and a PIN of your choice to open the same flashcards in any browser. To send someone a link that opens with their games, add their username: `?player=USERNAME`.

**Play any opening** lists every named opening and gambit, shows the moves and what each one does, and lets you practise against a bot or move both sides.

The Online page also has Blitz, Rapid and Daily games against anyone on Checkmeow (`public/arena.js`). They run on the game server of the sister app Checkmeow Play (`server/worker.js` in the cat-chess repository), so players of both apps meet. Players have no account and no typed name: a secret key in the browser and one of 32 cats. The engine is off during a game. Bots can be played with the same clock.

Players can add a profile and friends (`public/club.js`): a username, a ready-made picture or their own photo, friend requests and invitations to a game. Profiles live on the same server and work in both apps. Only accepted friends get someone's own photo.

You can also play real people on Lichess with your own account (`public/lichess.js`, using its Board API). The engine is off for the whole game, because Lichess forbids computer help.

**Fun puzzles** gives five short puzzles a day, endless ones, a two-minute rush and another go at the ones you missed. They come from Lichess and from public Chess.com games, found with Stockfish.

Each move gets a type with its own colour and symbol (`public/kinds.js`): brilliant, great, best, good, book, tricky, inaccuracy, mistake, miss or blunder. A brilliant move gives up a piece and is the best move or nearly. A book move is a known opening move and shows the opening's name. A tricky move isn't a bad one. It sets a trap or leaves only one good answer. Brilliant and book follow the same rules as Checkmeow Play.

**Bigger board** under the board hides the menu and fills the height of the window. Escape brings it back.

**Settings** has seven drawn backgrounds or your own colour (`public/themes.js`), board colours, cat pieces, piece size, sounds, voice lines, your own recorded voices, a report after every game with a rating guess and your best and brilliant moves, premoves and what the board shows.

## How it works

- `public/` is the site: plain HTML, CSS and JavaScript modules, with no build step. Games come from Chess.com's public API, straight to the browser, and Stockfish runs in the browser too.
- `src/worker.js` is a small Cloudflare Worker for online decks. Each player's flashcards are in their own SQLite Durable Object. The PIN is hashed in the browser and never sent.
- The browser keeps a copy of the deck, so practice works offline and changes are sent later.

## Run it yourself

It fits in Cloudflare's free plan. In the Cloudflare dashboard, go to **Workers & Pages > Create application > GitHub**, pick your copy of this repository, keep the settings and select **Save and Deploy**. To run it on your computer: `npx wrangler dev`.

## Credits and licence

GPLv3, see [LICENSE](LICENSE). It includes [Stockfish.js 18](https://github.com/nmrugg/stockfish.js) (GPLv3), [chess.js](https://github.com/jhlywa/chess.js) (BSD 2-Clause, see [LICENSE-chess.js](LICENSE-chess.js)), chess pieces by Colin M.L. Burnett (GPLv2+), the voices of Pip, Nora, Bram, Rosa, Olive, Rufus and the seven bots from Lola to Linh made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), the opening names from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0), CC0 cat recordings from Freesound by way of the ESC-50 dataset, the K.O. announcer from Kenney's [Voiceover Pack: Fighter](https://kenney.nl/assets/voiceover-pack-fighter) (CC0), most of the fun puzzles from the [Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0), the K.O. call by [Alivvie](https://freesound.org/people/Alivvie/sounds/555624/) (CC0), the drawn backgrounds and characters made for this app, the [Lilita One](https://fonts.google.com/specimen/Lilita+One) typeface (SIL OFL 1.1, see [LICENSE-lilita-one](LICENSE-lilita-one)), the music by [Seth_Makes_Sounds](https://freesound.org/people/Seth_Makes_Sounds/), [Venus17](https://freesound.org/people/Venus17/), [SciCodeDev](https://freesound.org/people/SciCodeDev/), [caboodle.tools](https://freesound.org/people/caboodle.tools/), [edtijo](https://freesound.org/people/edtijo/) and [Bertsz](https://freesound.org/people/Bertsz/) on Freesound (CC0, tracks listed in `public/music.js`), and the [Rubik](https://github.com/googlefonts/rubik) typeface (SIL OFL 1.1, see [LICENSE-rubik](LICENSE-rubik)).

Not affiliated with Chess.com.
