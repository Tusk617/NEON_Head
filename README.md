# N.E.O.N Head

A story-driven, neon cyberpunk take on the Queens logic puzzle.

A robot head wakes up in a gutter with its memory scrambled into coloured blocks. Every board you solve recovers a log fragment. Finish a chapter and the story moves forward, and the next chapter unlocks.

Place one crown in every row, every column and every coloured zone, without letting any two crowns touch.

## Features

- **Chapters**: each one is a run of puzzles that gets harder through board size. Chapter 1 has 8 puzzles (5×5 to 7×7). Chapter 2 has 15 (7×7 to 9×9).
- **Story**: each chapter has an intro, a log fragment for every puzzle, and an outro that unlocks the next chapter. The **Logs** button on a chapter's puzzle list replays everything recovered so far.
- **Generated puzzles**: boards are built from a seed, and each one is checked to have exactly one solution. The same seed always gives the same board.
- **Saved progress**: solved boards, best times, unfinished boards and story already seen all survive a reload.
- A neon title screen with a robot eye that follows your cursor, pixel-art rain, CRT scanlines, a ripple when you place a correct crown, and a glitch-and-drip finale in red binary when you solve a board.
- A timer, undo, reset, and full keyboard play.
- **Daily Signal**: one extra generated board per calendar day, from the main menu, with a streak counter. It sits outside the story. Board size follows the weekday (6×6 on Monday up to 9×9 at the weekend).
- **Scan**: a hint that shows the next logical step and says why. It first points out any bug or × that's wrong.
- **Auto ×**: an optional assist that marks every block a new bug rules out. These marks are dimmer, and they clear themselves if the bug is removed.
- **Drag to paint**: drag across the board to mark × on several blocks at once. One undo takes back a whole drag, or a bug together with its auto marks.
- **Ranks**: every solve is ranked S, A, B or C on time and scans used. Par is 2.2 seconds per block; S needs par with no scans. The best rank shows on the puzzle card.
- **Sound**: effects and a quiet rain ambience, all synthesised in the browser (no audio files). The **Sound** button in the bottom-right corner turns it off.

## Running it

Nothing to install or build. Open `index.html` in any modern browser, straight from disk.

The pixel fonts load from Google Fonts, so you need an internet connection to see them. Offline, the game falls back to the system's monospace fonts.

**Dev shortcut:** open `index.html?unlock` to play any chapter or puzzle without unlocking it first.

## How to play

**Goal:** one ♛ in every row, every column and every colour zone.

**No touching:** two crowns can't be next to each other, not even diagonally.

**Mouse or touch:** tap a block to cycle through empty → × → ♛. Use × to mark cells you've ruled out. Drag to mark several at once; a drag that starts on a × wipes ×s instead.

**Keyboard** (click the board first):

| Key | Action |
| --- | --- |
| Arrow keys | Move around the board |
| Space / Enter | Cycle the cell (empty → × → ♛) |
| X | Mark or unmark × |
| Q | Place or remove ♛ |
| Backspace / Delete | Clear the cell |
| Z | Undo |
| H | Scan (hint) |

The timer starts on your first move.

## Writing chapters and puzzles

All story text and puzzles live in `js/story.js`, and that's the only file a writer needs to edit. The story there now is placeholder.

```js
{
  id: "ch3",                        // never rename once players have saves
  title: "NIGHT MARKET",
  unlockAfter: "ch2",               // opens when chapter 2 is fully solved
  intro: "Shown the first time the chapter opens.",
  puzzles: [
    { size: 8, seed: 401, fragment: "LOG 024 // ..." },                 // generated
    { rows: ["CADBB", "CADBD", "CCDDD", "DDDDD", "DDDEE"],               // hand-made
      sol: [1, 3, 0, 2, 4], fragment: "LOG 025 // ..." }
  ],
  outro: "Shown when the last puzzle is solved. Use \n\n between paragraphs."
}
```

- **Generated puzzles** need a `size` and a `seed`. Any whole number works as a seed. To get a different board, change the seed. Don't change a seed after release, though, or players' saved progress on that board will no longer match it.
- **Hand-made puzzles** use `rows` (one string per row, each letter a colour zone, `A` first) and `sol` (the column of the crown in each row, counting from 0).
- **Check your work:** open the game, open the browser console and run `validateAll()`. It reports any board that doesn't have exactly one solution, or a hand-made `sol` that's wrong.
- **Size limit:** keep boards at 9×9 or smaller. There are 10 zone colours (`.c0` to `.c9` in `css/neon.css`), and a 10×10 board can take about a second to generate. Bigger boards should be generated ahead of time and pasted in as hand-made puzzles.

Within a chapter, each puzzle unlocks when the one before it is solved. To open every puzzle in an unlocked chapter instead, set `SEQUENTIAL = false` in `js/screens.js`.

## Project structure

| File | What it does |
| --- | --- |
| `index.html` | Markup for every screen, plus the script tags |
| `css/neon.css` | All styles |
| `js/story.js` | Chapters, story text and puzzle list |
| `js/generator.js` | Puzzle generator, solution counter and `validateAll()` |
| `js/rng.js` | Seeded random numbers |
| `js/game.js` | The board: rules, input, animations, timer, ranks, the daily board, saving each move |
| `js/hints.js` | The Scan hint logic |
| `js/audio.js` | Synthesised sound effects and ambience |
| `js/screens.js` | Menu → chapters → puzzles → game, unlocking, and the story screens |
| `js/storage.js` | Where progress is saved (localStorage) |
| `js/scene.js` | The main-menu backdrop: the head in the ruins, drawn as one SVG |
| `js/motion.js` | Spring physics for the board and menus: blocks, cards and buttons squash, tilt toward the cursor, hop and settle |
| `js/fx.js` | Pixel rain and the eyes that follow the cursor |

The scripts are plain `<script>` tags, not ES modules, because browsers block modules on pages opened from disk. They load in the order listed in `index.html`.

## Going mobile

The game is meant to be wrapped as a phone app later (for example with Capacitor), and the code is already set up for that. It has touch input, safe-area padding for notches, and no build step. When you wrap it, replace the three functions in `js/storage.js` with the native storage API. They're already async, so nothing else needs to change.
