/* ============================================================================
   CHAPTERS: the story and the puzzles. Writers only need to edit this file.

   Chapter fields:
     id           unique, never change it once players have saves (progress is keyed by it)
     title        shown on the chapter card and story screen
     unlockAfter  id of the chapter that must be fully solved first (omit for chapter 1)
     intro        shown the first time the chapter is opened (optional)
     outro        shown when the last puzzle of the chapter is solved
     puzzles      in play order. Each one is either
                    { size, seed, fragment }       generated: same seed = same board forever
                    { rows, sol, fragment }        hand-made, same format as before
                  `fragment` is the story text unlocked by solving it.

   Keep generated boards at 9x9 or smaller for now (10x10 can take ~1s to generate).
   Run validateAll() in the browser console after editing to check every board.

   All story text below is placeholder.
   ============================================================================ */
const CHAPTERS = [
  {
    id: "ch1",
    title: "BOOT SEQUENCE",
    intro:
      "Rain on the lens.\n\n" +
      "Somewhere below the overpass, a head without a body opens one red eye. " +
      "Its memory banks are scrambled into coloured blocks.\n\n" +
      "Sort them. Remember.",
    puzzles: [
      { rows: ["CADBB", "CADBD", "CCDDD", "DDDDD", "DDDEE"], sol: [1, 3, 0, 2, 4],
        fragment: "LOG 001 // Optic unit online. Ambient light: neon. Precipitation: constant." },
      { size: 5, seed: 11,
        fragment: "LOG 002 // Designation recovered: N.E.O.N. Expansion of acronym... corrupted." },
      { size: 5, seed: 12,
        fragment: "LOG 003 // Chassis not detected. Neck coupling shows cut marks. Clean ones." },
      { rows: ["ABBBBB", "ABBBBB", "CCBBBB", "EEBBDD", "EEEEDF", "EEEEDF"], sol: [0, 3, 1, 4, 2, 5],
        fragment: "LOG 004 // Last known location: Kowloon-9 Arcology, floor 88. Current location: gutter." },
      { size: 6, seed: 21,
        fragment: "LOG 005 // Audio fragment: \"...wipe it and dump it where the scavs will find it.\"" },
      { size: 6, seed: 22,
        fragment: "LOG 006 // Voice match: 71%. Name withheld by a lock I did not write." },
      { rows: ["AABBBBB", "ABBBBBB", "EEEECCE", "DEEEEEE", "DDEEEEE", "FFFFEEE", "FFFFEEG"], sol: [1, 3, 5, 0, 4, 2, 6],
        fragment: "LOG 007 // A child's drawing in cache memory. A robot with a smile. Why would I keep this?" },
      { size: 7, seed: 31,
        fragment: "LOG 008 // Footsteps. Someone has found me." }
    ],
    outro:
      "A hand lifts the head out of the water.\n\n" +
      "\"You're still warm,\" says a voice. \"They said you'd be dead by now.\"\n\n" +
      "The red eye focuses. Memory blocks rearrange. One file remains locked, " +
      "and it is labelled with the stranger's name."
  },
  {
    id: "ch2",
    title: "GHOST IN THE GRID",
    unlockAfter: "ch1",
    intro:
      "The stranger calls herself Vesper. She has a workbench, a stolen power cell and a lot of questions.\n\n" +
      "So do you.",
    puzzles: [
      { size: 7, seed: 101, fragment: "LOG 009 // Power cell accepted. 34% and climbing." },
      { size: 7, seed: 102, fragment: "LOG 010 // Vesper's workbench carries a corporate asset tag. Hers is scratched off." },
      { size: 7, seed: 103, fragment: "LOG 011 // Recovered: a floor plan of floor 88. One room has no door." },
      { size: 7, seed: 104, fragment: "LOG 012 // She talks to me while she works. She does not expect an answer." },
      { size: 7, seed: 105, fragment: "LOG 013 // I answer. She drops the solder iron." },
      { size: 8, seed: 201, fragment: "LOG 014 // Locked file integrity: 60%. The lock is older than I am." },
      { size: 8, seed: 202, fragment: "LOG 015 // Network ping from the arcology. Someone is looking for my signal." },
      { size: 8, seed: 203, fragment: "LOG 016 // Vesper kills the lights. We wait in the dark for eleven minutes." },
      { size: 8, seed: 204, fragment: "LOG 017 // The drawing again. Crayon on paper. Signed in a child's hand: V." },
      { size: 8, seed: 205, fragment: "LOG 018 // She was not a stranger." },
      { size: 8, seed: 206, fragment: "LOG 019 // Locked file integrity: 90%." },
      { size: 9, seed: 301, fragment: "LOG 020 // Drones over the canal. Their searchlights are red, like my eye." },
      { size: 9, seed: 302, fragment: "LOG 021 // Vesper: \"If they take you back, they wipe you for good this time.\"" },
      { size: 9, seed: 303, fragment: "LOG 022 // The lock is breaking. Behind it: a room with no door." },
      { size: 9, seed: 304, fragment: "LOG 023 // File open." }
    ],
    outro:
      "The locked file is a recording from floor 88.\n\n" +
      "A girl sits in a room with no door, talking to a robot that has a smile painted on its faceplate. " +
      "The robot is you. The girl is Vesper, twelve years old.\n\n" +
      "Then the recording cuts to red."
  }
];
