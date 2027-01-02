# စစ်တုရင် · Sittuyin

Myanmar traditional chess in the browser, in Burmese and English.

**Play:** https://www.sittuyin.org. The app lives in [`/sittuyin`](sittuyin/). The old address on GitHub Pages asks players to move there.

## Features

- Step-by-step tutorial (57 lessons): every piece, the setup phase, promotion, checkmate, draws and the counting rule, piece values, and the game's history, with notes where traditional rules differ
- Play the computer (easy, medium, hard) or a friend on the same device
- Tutorial in six chapters, in the order of a game: Basics, Using your pieces, Starting positions (the eight standard setups, built by placing the named pieces), Openings and gambits, Checks and attacks, and Endgames. The lessons are drawn from U Bha's book, Maung Maung Aye's 1989 book and U Kyin Maung and U Tun Hla's 1965 book, with moves to step through. `LESSON_CHAPTERS` in `sittuyin/js/i18n.js` sets the order; a lesson's number never changes, as progress is saved by it
- Books: three more books on Myanmar chess, with a Buy Book link for Maung Maung Latt's 2026 book, and a page celebrating Shwegyin U Bha's *Myanma Sit-bayin Lan-hnyun Sa-ok Gyi* (about 1924), with the scanned PDF to download
- Puzzles: 43 non-stop-check mating puzzles (ခွေသံမစဲ) read from chapter 17 of U Bha's book, from 2 to 12 checks, plus 33 forced mates in 2 to 5 moves from the endings in U Kyin Maung and U Tun Hla's 1965 book (28) and Maung Maung Aye's 1989 book (5); each verified by the engine, with hints, solutions and saved progress
- Famous games: replay the book's 1924 demonstration game, three sample games from 1965 and four Burmese tournament games from 1983 and 1986 move by move, with autoplay and a clickable move list
- Traditional deployment phase (sit-tee): arrange your eight pieces behind the staggered pawns by hand, or pick a named arrangement: the eight standard setups from U Bha's book (Min Gyi Pone, Myin Set, Myin Shin, Myin Chate, Myin Htat, Myin Khwa, Atwin Sitke Pauk, Sin Shin Myin Khwa), the 1980s championship setups, or one of four starter setups
- Burmese / English interface switch
- Installable app (PWA): install from Chrome's address bar or the in-app Install button; works offline after the first visit
- Android app: [sittuyin.apk](https://www.sittuyin.org/download/sittuyin.apk), linked from the home screen; see [`android/README.md`](android/README.md)
- Piece set after traditional carved Myanmar pieces: seated king (tiered crown), general (rounded crown) and pawns (cone helmet and shield), elephant and horse with riders, and a tiered-shrine chariot
- Game-style interface: a lacquer-table look in deep red-black and gold, a carved wooden board, a title screen with big menu buttons, player cards with captured pieces and material score, and round action buttons; three-column screens on desktop and a single column with a bottom action bar on phones
- Four piece sets, chosen by name and remembered: Carved (ရုပ်ထု; carved red and black pieces with gold details), Konbaung (ကုန်းဘောင်; court and army figures in Konbaung-era dress, with a wheeled chariot), Modern (ခေတ်ပေါ်; filled red and black icon pieces, with a white-outlined version in dark mode) and Shwe Kyin U Bha (Modern) (ရွှေကျင် ဦးဘ (ခေတ်ပေါ်); red and black line-drawn figures on plinths)
- Board color (Wooden / White) and size (Normal with the full frame / Bigger with a slim frame and bigger pieces, for players who want everything easier to see), chosen separately on the home screen and remembered

## Rules implemented

- Pawns start on a3–d3, e4–h4 (Red) and a5–d5, e6–h6 (Black); Red arranges first and moves first
- Pieces are placed behind your own pawns; chariots only on the back row
- Pawns promote to a general only when your general has been captured, on the long diagonals in the opponent's half (or anywhere if it is your last pawn). Promotion takes a move, in place or one diagonal step, and the new general may not capture, attack an enemy piece or give discovered check
- Draws: stalemate, threefold repetition, 50-move rule, bare kings, and the counting rule (16 / 44 / 64 moves)

Regional rules vary; these follow the rules most used in online play today. The tutorial notes the main traditional differences: a move that stalemates is not allowed, promotion is a general-style step that may not give check or capture, and the count against a lone king in the centre starts after its fifth move.

## Sources and credits

The tutorial and the named arrangements draw on:

- Shwegyin U Bha, with U Maung Galay, U Ha Mak and U Hmat, *Myanma Sit-bayin Lan-hnyun Sa-ok Gyi* (about 1924), Part 1, scanned copy in `sittuyin/book/`: the beginner's advice and strategy lessons, the eight standard setups, and the chapter 15 demonstration game (U Sein Han v U Hmat), transcribed from the book's square numbers and checked move by move with the engine
- U Kyin Maung (Shwedaung) and Lawkadan U Tun Hla, *Saya-lut A-tat-thin Sit-bayin Kasa-ni* (Lawkadan Sarpay, Yangon, 1965): the three 1965 sample games, the opening moves for five pairs of setups (pp. 266–270, with three misprints read from the diagrams) and the chariot catch
- Maung Maung Aye (Hsatthwagon), *Myanma Yoya Sit-tuyin* (Tun Aye Sarpay, Yangon, 1989): the kinds of check, the attack and defence setup pairs, the swapped general, opening advice, why a general is given up early, the five ways to catch a lone king, drawn endings, and Myo Nyunt v Thein Zaw (1983). Lessons are in our own words, and every line is checked with the engine. The books themselves are not in this repository
- Burmese Wikipedia, [မြန်မာ့ရိုးရာ စစ်တုရင်](https://my.wikipedia.org/wiki/%E1%80%99%E1%80%BC%E1%80%94%E1%80%BA%E1%80%99%E1%80%AC%E1%80%B7%E1%80%9B%E1%80%AD%E1%80%AF%E1%80%B8%E1%80%9B%E1%80%AC_%E1%80%85%E1%80%85%E1%80%BA%E1%80%90%E1%80%AF%E1%80%9B%E1%80%84%E1%80%BA): history, the name စတုရင်္ဂ, piece values and the traditional promotion rule
- Peter Nicolaus, [Burmese Chess](https://www.chessvariants.org/oriental.dir/burmesechess.html) (Chess Variant Pages): named arrangements, and the setups and full move records of the 1983 and 1986 championship games replayed in Famous games (Tun Aung, Thein Zaw, Maung Maung Latt, Chit Sein). Black's elephant and horse squares in the 1983 game are worked out from the moves, because the page lists them with a typo; it cites Maung Maung Aye, *Myanmar Traditional Chess* (Yangon, 1989)
- Hans Bodlaender, [Burmese Chess](https://www.chessvariants.com/oriental.dir/burmese.html) (Chess Variant Pages), following D. B. Pritchard's account of Shwei-gyin U Bha's *Myan-ma sit bayin lan-nyunt sa-ok gyi* (about 1924): U Bha's first setup and the traditional rule differences

Further reading: Maung Maung Latt (မောင်မောင်လတ်), [ပြိုင်ပွဲဝင် မြန်မာ့ရိုးရာစစ်တုရင်](https://www.pannsattlann.com/product/contestant/) (Ko Latt Sarpay, 2026); Maung Maung Lat (မောင်မောင်လတ်), [မြန်မာ့ရိုးရာ စစ်တုရင်](https://online.fliphtml5.com/zlxdu/mgrf/).

## Code

Plain HTML, CSS and JavaScript, no build step.

- `sittuyin/js/engine.js` rules engine
- `sittuyin/js/ai.js`, `ai-worker.js` alpha-beta search run in a Web Worker
- `sittuyin/js/pieces.js` SVG piece set
- `sittuyin/js/games.js` famous game records
- `sittuyin/js/i18n.js` Burmese and English text
- `sittuyin/js/app.js` interface
- `sittuyin/js/account.js` Google Sign-In, nickname and XP; `sittuyin/privacy.html` privacy policy
- `sittuyin/js/sync.js` keeps lessons, puzzles and past games the same on the account and the device
- `sittuyin/js/review.js` finds the turning point of a past game and judges a new try; it runs on the device in `review-worker.js`
- `sittuyin/js/online.js` connection to the online game server; `config.js` holds its address
- `server/` online game server (Node.js, WebSocket), see [`server/README.md`](server/README.md)

Fonts, self-hosted with their licences in `sittuyin/fonts`: Archivo and Noto Sans (SIL OFL), MyanmarThuriya (Apache 2.0), Yunghkio (SIL OFL), Noto Sans Myanmar (SIL OFL).
