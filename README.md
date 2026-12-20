# Last Stronghold

A tiny pixel-art side-scrolling shooter. After forty years of war, the animals have breached humanity's final fortress. Pick a cat, dog, raccoon, kangaroo or fox and fight your way in, level by level. It starts on a bright morning outside the walls and grows darker the deeper you go.

The whole game is about 90 KB: plain JavaScript and a canvas, no engine, no build step, and every sprite is drawn in code. It uses about 4 MB of memory while running.

## Play

Open `index.html` through any static web server:

```sh
npm start          # python3 -m http.server 8000, then open http://localhost:8000
```

| Action | Keys |
| --- | --- |
| Move | Arrows or A / D |
| Jump | Z or Space |
| Shoot | X or J |
| Talk / choose | Up, W or E |
| Dash (fox) | Shift |
| Pause | P or Esc |
| Mute | M |

## What's in this first version

- **Five animals** with their own stats: the cat double-jumps, the dog has extra hearts, the raccoon finds better loot, the kangaroo jumps highest, the fox is fastest and can dash.
- **Random levels with one solution.** Each level is generated from a seed. Forks split the route into two corridors, and only one leads on; some hide the key to a locked gate in the dead end. A solver (`src/levelgen.js`) proves the exit is reachable and that it can't be reached any other way, or the level is rebuilt.
- **Two hand-made rooms** that never change: the cell block where a hostage is kept, and the gatehouse exit.
- **Tiered loot**: Common, Uncommon, Rare, Epic and Legendary weapons from guards, turrets, chests and trades.
- **Hostages**: talk to them, trade scrap for loot, take a small job, then free and recruit them into your band.
- **Bright to dark**: the palette, sky and lighting shift from morning to dusk to a burning night by level 6.
- **Layout** inspired by old-school online RPGs: game log and dialogue box under the screen, and a side panel with Pack (inventory), Gear, Skills and Options.

## Code map

| File | What it does |
| --- | --- |
| `src/levelgen.js` | Level generator, fixed rooms and the movement solver (no browser needed) |
| `src/game.js` | Game states, physics, enemies, loot, dialogue, drawing |
| `src/ui.js` | Log box, dialogue box, side panel tabs and status box |
| `src/art.js` | All sprites, tiles and backdrops, drawn in code |
| `src/theme.js` | Per-level palette from bright to dark |
| `src/animals.js` | Playable animals and hostages |
| `src/loot.js` | Loot tiers, drop tables, weapons |
| `src/font.js` | 3x5 pixel font for the game screen |
| `src/sfx.js` | Synthesised sound effects |

## Tests

```sh
npm test
```

Generates 300 levels and checks that each one is solvable, that every fork has only one way on, that key gates can't be bypassed, and that the hand-made rooms are intact.
