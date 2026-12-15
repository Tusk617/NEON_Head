# N.E.O.N Head

A neon, cyberpunk take on the Queens logic puzzle, in a single HTML file.

Place one crown in every row, every column and every coloured zone, without letting any two crowns touch.

## Features

- A neon title screen where the "O" is a glowing red robot eye that follows your cursor
- Three puzzles: 5×5, 6×6 and 7×7
- Pixel-art rain, CRT scanlines and glowing colour blocks
- A ripple across the board when you place a correct crown, and a glitch-and-drip finale in red binary when you solve a puzzle
- A timer, undo, reset, and full keyboard play
- Progress kept for each puzzle while you switch between them

## Running it

Nothing to install or build. Open `index.html` in any modern browser.

The pixel fonts load from Google Fonts, so you need an internet connection to see them. Offline, the game falls back to the system's monospace fonts.

## How to play

**Goal:** one ♛ in every row, every column and every colour zone.

**No touching:** two crowns can't be next to each other, not even diagonally.

**Mouse:** click a block to cycle through empty → × → ♛. Use × to mark cells you've ruled out.

**Keyboard** (click the board first):

| Key | Action |
| --- | --- |
| Arrow keys | Move around the board |
| Space / Enter | Cycle the cell (empty → × → ♛) |
| X | Mark or unmark × |
| Q | Place or remove ♛ |
| Backspace / Delete | Clear the cell |

The timer starts on your first move.

## Adding puzzles

Puzzles live in the `PUZZLES` array near the top of the `<script>` in `index.html`:

```js
{ rows: ["CADBB", "CADBD", "CCDDD", "DDDDD", "DDDEE"], sol: [1, 3, 0, 2, 4] }
```

- `rows`: one string per row. Each letter is a colour zone (`A`, `B`, `C`, …), and every row must be the same length as the number of rows.
- `sol`: the solution. For each row, the column index (starting at 0) where its crown goes.

Add another object to the array and it appears on the level select screen.

Two things to update by hand when you do:

- **Colours:** the CSS defines seven zone colours (`.c0` to `.c6`, for letters `A` to `G`). A puzzle bigger than 7×7 needs a colour rule for each extra letter.
- **Menu text:** the title screen says "3 boards". Change that line to match.

## Project structure

Everything (HTML, CSS and JavaScript) is in `index.html`. There are no dependencies.
