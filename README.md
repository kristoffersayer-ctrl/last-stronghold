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
| Move | A / D |
| Jump | W or Space |
| Aim and shoot | Arrow keys (8 directions, hold to fire), or the mouse (gun follows the cursor, hold the button to fire) |
| Climb ladders | W / S |
| Drop through a ledge | S + Space |
| Dig | C (hold W or S to dig up or down) |
| Duck | S |
| Dodge roll | F or Shift (the fox rolls farther) |
| Talk | E |
| Pause | P or Esc |
| Mute | M |

## How it plays

- **Free-roam levels.** Each level is a fortress maze carved out of stone. You start at 0,0 and the exit can be in any direction: up, down, left or right. Levels grow with depth, from 120 by 80 tiles to as much as 2000 by 2000.
- **One solution.** The rooms are joined as a tree, and stone can't be dug, so exactly one route leads to the exit. A solver (`src/levelgen.js`) checks it in the tests and when smaller levels load.
- **Map and compass.** Each level hides two special chests. The map shows every room on your minimap. The compass points to the exit and marks where the keys are.
- **Dig and climb.** Dirt plugs block some passages and anyone can dig them. Vertical shafts have ladders. Locked gates need a key that is hidden in a side branch.
- **Animals.** The cat double-jumps, the dog digs fastest and can break clay, the raccoon climbs walls, the kangaroo jumps highest, and the fox rolls farther and digs. Every ledge is within jumping reach (high ones have a step), and clay caches hold better chests for the diggers.
- **Five skills, levels 1 to 50, using the Old School RuneScape XP curve. XP comes in at twice the OSRS rate.**
  - Attack gives more damage. You train it by dealing damage.
  - Defense gives more hearts and a chance to block. You train it by taking hits.
  - Agility gives speed and jump height. You train it by moving, jumping and climbing.
  - Engineering makes digging faster and breaks clay at level 10. You train it by digging, opening chests and unlocking gates.
  - Stealth shortens how far guards can see you and adds sneak-attack damage. You train it with sneak attacks.

  Each animal starts between 4 and 8 in every skill, with 30 points in total.
- **Semi-realistic weapons.** Pistol, SMG, assault rifle, rifle and rocket launcher, each in five tiers: Common, Uncommon, Rare, Epic and Legendary. Rockets also blast dirt.
- **Hostages.** You can talk to them, trade scrap for loot, take a small job, then free and recruit them.
- **Bright to dark.** Level 1 is sunlit sandstone. By level 6 it is a dim, burning keep.
- **Layout.** The screen is set out like an old-school online RPG: a game log and dialogue box under the screen, and a side panel with Pack, Gear, Skills and Options. A status box shows a minimap of the rooms you have explored.

## Code map

| File | What it does |
| --- | --- |
| `src/levelgen.js` | Free-roam maze generator, fixed rooms and the movement solver (no browser needed) |
| `src/skills.js` | Skills, XP curve and what each level does |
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

The tests check that levels can be solved and have exactly one route, that gates need their keys, that the hand-made rooms are present, that the exit's direction varies, and that the XP curve matches OSRS.
