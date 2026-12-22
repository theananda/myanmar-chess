# စစ်တုရင် · Sittuyin

Myanmar traditional chess in the browser, in Burmese and English.

**Play:** the app lives in [`/sittuyin`](sittuyin/) and is published with GitHub Pages.

## Features

- Step-by-step tutorial (11 interactive lessons): every piece, the setup phase, promotion, checkmate, draws and the counting rule
- Play the computer (easy, medium, hard) or a friend on the same device
- Traditional deployment phase: arrange your eight pieces behind the staggered pawns
- Burmese / English interface switch
- Installable app (PWA): install from Chrome's address bar or the in-app Install button; works offline after the first visit
- Piece set after traditional carved Myanmar pieces: seated king (tiered crown), general (rounded crown) and pawns (cone helmet and shield), elephant and horse with riders, and a tiered-shrine chariot
- Interface built on the MIGC design system's colours, type and component rules (no logos, names or graphic motifs), with automatic light and dark themes and a phone-first layout
- Two piece sets, chosen by name and remembered: Carved (ရုပ်ထု; carved red and black pieces on gold panels) and Modern (ခေတ်ပေါ်; filled red and black icon pieces, with a white-outlined version in dark mode)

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

Fonts, self-hosted with their licences in `sittuyin/fonts`: Archivo and Noto Sans (SIL OFL), MyanmarThuriya (Apache 2.0), Yunghkio (SIL OFL), Noto Sans Myanmar (SIL OFL).
