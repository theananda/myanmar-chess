# စစ်တုရင် · Sittuyin

Myanmar traditional chess in the browser, in Burmese and English.

**Play:** the app lives in [`/sittuyin`](sittuyin/) and is published with GitHub Pages.

## Features

- Step-by-step tutorial (11 interactive lessons): every piece, the setup phase, promotion, checkmate, draws and the counting rule
- Play the computer (easy, medium, hard) or a friend on the same device
- Traditional deployment phase: arrange your eight pieces behind the staggered pawns
- Burmese / English interface switch
- Installable app (PWA): install from Chrome's address bar or the in-app Install button; works offline after the first visit
- Piece set drawn in the Material icon style, with Myanmar motifs: a tiered pyatthat king, a parasol general, an elephant with howdah, a plumed horse, a canopied chariot and stupa pawns
- Material Design 3 interface (baseline colour scheme) with automatic light and dark themes

## Rules implemented

- Pawns start on a3–d3, e4–h4 (Red) and a5–d5, e6–h6 (Black); Red arranges first and moves first
- Pieces are placed behind your own pawns; chariots only on the back row
- Pawns promote to a general only when your general has been captured, on the long diagonals in the opponent's half (or anywhere if it is your last pawn). Promotion takes a move, in place or one diagonal step, and the new general may not capture, attack an enemy piece or give discovered check
- Draws: stalemate, threefold repetition, 50-move rule, bare kings, and the counting rule (16 / 44 / 64 moves)

Regional rules vary; these follow the rules most used in online play today.

## Code

Plain HTML, CSS and JavaScript, no build step.

- `sittuyin/js/engine.js` rules engine
- `sittuyin/js/ai.js`, `ai-worker.js` alpha-beta search run in a Web Worker
- `sittuyin/js/pieces.js` SVG piece set
- `sittuyin/js/i18n.js` Burmese and English text
- `sittuyin/js/app.js` interface

Fonts: Roboto and Noto Sans Myanmar, self-hosted (SIL Open Font License, see `sittuyin/fonts`).
