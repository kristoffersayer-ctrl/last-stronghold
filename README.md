# Final Dawn

A tiny pixel-art side-scrolling shooter. After forty years of war, the animals have breached humanity's final fortress. Pick a cat, dog, raccoon, kangaroo or fox and fight your way in, level by level. It starts on a bright morning outside the walls and grows darker the deeper you go.

The whole game is about 90 KB: plain JavaScript and a canvas, no engine, no build step, and every sprite is drawn in code. It uses about 4 MB of memory while running.

## Play

**Offline, no install:** double-click `FinalDawn-offline.html` (it's in the repo, so it's also in GitHub's Download ZIP). It is the whole game in one file and runs from disk in Chrome, Edge or Firefox. It's a snapshot: rebuild it with `npm run offline` after changes (needs Node; esbuild comes through npx). Saves in the offline file are kept apart from the online version.

Or open `index.html` through any static web server:

```sh
npm start          # python3 -m http.server 8000, then open http://localhost:8000
```

| Action | Keys |
| --- | --- |
| Move | A / D |
| Jump | W |
| Aim and shoot | Arrow keys (8 directions, hold to fire), or the mouse (gun follows the cursor, hold the button to fire) |
| Use a potion or food · switch gun | 1 to 4 · 5 to 8, or the mouse wheel for guns |
| Reload | R (also reloads by itself when the magazine runs dry) |
| Semi / burst (assault rifle) | V |
| Climb ladders | W / S (S slides down fast), with A / D to shuffle sideways; slide off a side to hop onto a ledge; Space rolls off (the way you hold A / D, else the way you face; hold W too and the roll arcs upward, ladders only) |
| Drop through a ledge | Double-tap S and hold |
| Place dirt | Right click: on the tile next to you toward the pointer (8 directions). Hold it to keep placing, one block per tick (0.6 s), e.g. aim down and jump to build a pillar; clicking again places straight away. Hold F and right click to place on the tile under the pointer, up to 4 tiles away (Shift works too, except in Firefox, which always opens its own menu on Shift + right click). B places in front of you |
| Load an FMJ round | X (the next shot goes through dirt and clay, not concrete) |
| Dig | Hold A, D, W or S against dirt (any dirt in front of you counts, even at head height) (S takes a moment longer, so a quick duck doesn't dig). Also C (hold W or S to dig up or down), or double-tap and hold a direction |
| Duck / crouch-walk | S (hold A or D too to crawl; you must crouch to fit under a one-tile gap) |
| Dodge roll | Space; the fox rolls farther |
| Talk | E |
| Pause | P or Esc (Space also resumes) |
| Map view (pauses; move the mouse to look around the level) | M or Tab, or click the minimap |
| Mute | N |

## How it plays

- **Free-roam levels.** Each level is a fortress maze carved out of stone. You start at 0,0 and the exit can be in any direction: up, down, left or right. Levels grow with depth, from 120 by 80 tiles to as much as 2000 by 2000.
- **One solution.** The rooms are joined as a tree, and stone can't be dug, so exactly one route leads to the exit. A solver (`src/levelgen.js`) checks it in the tests and when smaller levels load.
- **Map and compass.** Each level hides two special chests. The map shows every room on your minimap. The compass points to the exit, marks where the keys are, and shows which room you are in (red). With both, yellow dots mark every doorway between rooms.
- **Dig and climb.** Dirt plugs block some passages and anyone can dig them. Vertical shafts have ladders. The exit door is locked: its key is hidden in a side room on the opposite side of the start from the exit, as far out as possible, so you explore the other half of the dungeon (the compass marks it), and unlocking the door gives 100 Engineering XP (`EXIT_UNLOCK_XP` in `src/game.js`). Dungeons no longer have gates (puzzle rooms and the practice room still do).
- **Animals.** The cat double-jumps, the dog digs fastest and can break clay, the raccoon climbs walls, the kangaroo jumps highest, and the fox rolls farther and digs. Every ledge is within jumping reach (high ones have a step), and clay caches hold better chests for the diggers. In the Castle and the Dungeon (phases 4-5) about half the caches are grey reinforced concrete instead, which only Engineering 20 breaks (no animal can dig it without that; `CONCRETE_ENG` in `src/skills.js`). Concrete is never on the way to the exit.
- **Six skills, levels 1 to 30, using the Old School RuneScape XP curve. XP comes in slowly (0.4x per action; walking and jumping give little), with extra multipliers for Engineering (3x), Arcana (2.5x), Stealth (5x) and Agility (1.75x). These were balanced (Dec 2026) with an autoplay bot over six full runs so every skill ends a run around 16-20 for a player who heads for the exit and around 20-26 for one who clears everything; maxing a skill takes extra work. Multipliers are `XP_RATE` and `SKILL_XP` in `src/skills.js`; each level's bonus is sized so level 30 is the old level 50.**
  - Attack gives more damage. You train it by dealing damage.
  - Defense gives more hearts and a chance to block. You train it by taking hits, and each of your shots that lands on an enemy gives 1.5 Defense XP too.
  - Agility gives speed and jump height. You train it by moving, jumping and climbing.
  - Engineering makes digging faster, breaks clay at level 10 and concrete at level 20. You train it by digging, opening chests, picking chest locks and unlocking doors and gates.
  - Stealth shortens how far guards can see you and adds sneak-attack damage. You train it with sneak attacks, and by staying off the ground: every 3 ticks (1.8 s) in a row on a wall, a ladder, a ledge or in mid-air gives 1 Stealth XP (`AIR_STEALTH_TIME`). A shot that misses and flies past a human gives you away: they turn toward where it came from and are on alert.
  - Arcana unlocks recipes, makes potions last longer and sometimes finds a second ingredient. You train it by gathering and brewing.

  Each animal starts between 4 and 8 in every skill, with 35 points in total (Arcana starts at 5 for everyone).
- **Real guns, no tiers.** Each gun is one model with its own magazine and its own ammo:

  | Class (how often it drops) | Guns (magazine) | Max ammo carried, per gun |
  | --- | --- | --- |
  | Pistols (common, about 72% of gun drops) | Revolver (6), 9mm (9), .45 (9) | 45 |
  | Shotguns (uncommon, about 8%) | Pump Shotgun (5), Double-Barrel (2, fires faster); 6-7 pellets a shot, short range | 60 |
  | SMGs (uncommon, about 5%) | Tommy Gun (30, full-auto), MPK (30, full-auto, a little better and rarer) | 300 |
  | Rifles (uncommon, about 13%) | Hunting Rifle (6), Assault Rifle semi/burst (15), Assault Rifle full-auto (20) | 250 |
  | Heavy (rare, about 2%) | Rocket Launcher (3, semi-auto), Machine Gun (100, full-auto) | 1000 |

  You start with a 9mm. Guns are hard to come by, and the full-auto ones (AR full-auto, Machine Gun) are the rarest in their class and hit softer per bullet. SMGs fire faster than the full-auto AR but their bullets are slower and weaker. Hidden caches and freed hostages give an SMG or better. Enemies, turrets and chests drop guns and ammo boxes; a second copy of a gun you own is stripped for its rounds. Hostages sell ammo and fit extended magazines for scrap. Rockets also blast dirt.
- **Four gun slots.** Sidearm (pistols and shotguns), SMG, Assault (rifles) and Heavy, on keys 5-8. The Sidearm slot is never empty. Every gun you pick up is kept: it goes straight into its class's slot if that slot is empty, otherwise it waits in your collection. Click a slot (the small number shows how many of that class you own) to choose which gun sits in it; the level pauses while you choose. The mouse wheel over the slots steps through the four slots.
- **Arcana.** A sixth skill. Wild ingredients (herbs, berries, mushrooms, flowers, roots, glow moss and the rare Moonpetal) grow on floors around every level, chests sometimes hold some, and digging dirt turns up roots now and then. Walk over them to gather; a small icon pops up with how many you got. Ingredients only count up (shown as little icons in the Pack tab) and don't take a slot. Press Z (or the Brew button, or the cauldron at camp in the sandbox) to brew potions and food; the level pauses while you choose. What you make goes in the four Arcana slots (keys 1-4, or click), up to 5 per slot. Nine recipes unlock with Arcana level: Berry Snack (1), Mushroom Stew (5), Keyseeker Draught (8: teleports you to the level's key), Healing Draught (10), Checkpoint Draught (12: teleports you to the level's checkpoint flag), Ironbark Brew (14), Fury Potion (18), Homeward Elixir (22: teleports you to the exit door) and Hearty Feast (28). Every teleport draught needs one Moonpetal: about 2% of wild ingredients, 5% of chests and 40% of hidden caches hold one. A teleport potion isn't used up when there's nothing to go to (key already found, no exit yet). Potions with a timer show on the HUD; Arcana makes them last longer and sometimes finds a second ingredient. Recipes and drop rates are in `src/arcana.js`. Every animal starts at Arcana 5.
- **Gunsmithing.** Part of Engineering, done only at the workbench by the camp in each sandbox. Build guns from blueprints (rare finds in chests, more often in hidden caches, and very rarely on fallen humans; each blueprint builds one gun, and needs Engineering 5 for pistols, 8 for shotguns, 10 for SMGs, 15 for rifles, 25 for heavy guns), turn scrap into a magazine of ammo or into grenades, and fit attachments to any gun you own: extended magazine, scope (+20% damage, Engineering 10) and grip (15% faster, steadier fire, Engineering 8). Guns and attachments are expensive; every price is under `GUNSMITH` in `src/prices.js`. Gunsmithing trains Engineering.
- **Dirt building.** Digging dirt puts it in a pouch that holds 10. Place it back to climb over obstacles or wall yourself in. Placed dirt has 10 health: bullets (yours and theirs) do 3, a blast within 2 tiles does 10, and one 2 to 3 tiles away does 8. Natural dirt still stops bullets without breaking.
- **FMJ rounds.** Sold by hostages and the shop or, very rarely, dropped by enemies. Load one with X and your next shot goes straight through dirt and clay.
- **Five phases, each with a sandbox.** Between levels you walk around the phase's sandbox, seen from above at an angle: WASD or the arrows to walk, Space to roll (trees, water and walls stop it), E (or Enter) at a door to go in, or next to someone to talk. The camp has a cauldron (brewing) and a workbench (gunsmithing). In phase 1 you start right next to Sergeant Sprinkles, a white bunny in rainbow fatigues with a rainbow ring at her feet, who calls out "COME TALK TO ME PRIVATE!" or "!!" every 6-9 ticks. Press E next to her and she briefs you on how to advance through the game, how the side-panel menus and the log work, and what Arcana and Engineering do (her lines are `SARGE` in `src/npcs.js`). Each phase has five stops spread over it: three dungeons, a puzzle room and Barty's shop, shuffled into different spots for every phase and every run (the puzzle room and the shop always on opposite sides), so no two phases look alike. The layout stays the same when you come back to a phase in the same run. Clearing the first dungeon opens the puzzle room and the second dungeon; clear both to open the shop and the Gate dungeon, which opens the next phase. Locked doors are boarded up (the Gate's portcullis stays down) and tell you what to clear first. Phases: the Meadow (farm, pond, hen pen, camp), the Market (stalls, fountain, crates), the Courtyard (hedged flower gardens, big fountain, statues, at dusk), the Castle (pillared hall, red carpet, braziers, the toppled statue of a king) and the Dungeon (dark, torchlit, with humans in the cells), where the Human King makes his last stand in the Deep Cell. Levels are sized for about 3-4 minutes each in phase 1 and roughly a minute more per phase (`ROOMS_AT_LEVEL_1` and `ROOMS_PER_LEVEL` in `src/levelgen.js`). Every sandbox is the same size, 58 x 36 tiles (`SANDBOX_COLS` / `SANDBOX_ROWS` in `src/sandbox.js`), and never bigger than the phase's first dungeon.
- **Life in the sandbox.** Every phase has 8 to 10 named characters with their own lines (a yellow ! shows who you haven't talked to yet), a crowd of townsfolk, humans doing the chores now that the animals rule, and critters: butterflies, birds that scatter when you get close, hens, ducks, frogs, pigeons, fireflies, rats and bats. People wander, work, patrol between stops, stop to chat with each other and call out now and then. All of them are in `src/npcs.js`, one entry per character, ready to edit.
- **Blank rooms, exit and checkpoint.** About a fifth of the rooms are left out of the maze and filled solid in the dark background colour, so mazes get a real shape (corridors, dead ends) instead of using every room. Blank rooms are always single rooms and never touch each other. The exit gatehouse is always the dead end farthest from the start, and the checkpoint flag sits on the way there, about halfway along (`BLANK_SHARE` in `src/levelgen.js`).
- **Secret rooms.** A blank room that touches two or more rooms may be a secret room instead: its doorway into one neighbour is sealed with two bricks that look slightly off (a bevelled edge and a hairline seam). Until one of its bricks is broken, a secret room looks exactly like a solid blank room. Shoot each brick four times to break through (a frag grenade or a rocket breaks every brick it touches in one go). With Engineering 10 or more you can also dig the bricks out like clay (12 Engineering XP each; `SECRET_DIG_ENG` in src/game.js); inside is a hidden-cache chest. A secret room between two side-by-side rooms is often a shortcut with a sealed doorway on both sides (fine, since the exit still needs its key). The map chest doesn't reveal them (`SECRET_CHANCE`, `SHORTCUT_CHANCE`, `SECRET_HITS`).
- **Big rooms.** Some rooms are 2x1 halls or 2x2 two-storey halls with a platform deck in the middle, built from rooms the maze already joins (so there is still one route).
- **Gun battles get harder.** The table at the bottom of `src/enemies.js` (`DIFFICULTY`) sets, per level, how often humans shoot, extra shots per burst, aim, sight range, and how likely they are to drop a dirt block and fight from behind it (duck, pop up, shoot, duck). Edit the numbers there to tune it.
- **Crawl gaps and windows.** Some doorways are only one tile high (crouch with S and crawl under, or roll through), and some are windows halfway up the wall that you jump through.
- **High doorways.** Some doorways between side-by-side rooms are high up the wall, too high to jump. The room you come from has a dirt pile: dig it, then stack three blocks against the wall (or hold right click aiming down and jump) and jump through. Cats (double jump) and raccoons (wall climb) can sometimes skip the building.
- **Puzzle rooms** (`src/rooms.js`) need dirt placing: build stairs, bridge a pit (Market and Castle: dig the key out of the pit dirt, and the gate is two tiles high up the wall, six blocks above the floor, so build up to it), or climb to a key (the Courtyard version has a lava floor before the gate: it burns for a heart and bounces you, so build stepping stones). They pay out a good chest and two FMJ rounds.
- **Shop.** Barty the Beaver sells guns, ammo, FMJ rounds, a full dirt pouch, extra lives and extended mags.
- **Armour.** The Gear tab is laid out like a body: head, body, legs and boots down the middle, the gun on the left and the Utility (grenade) slot on the right. Three sets: Heavy (each piece +0.5 armour; full set +2 armour), Standard Issue (each piece +0.25 armour and damage; full set +1 armour and +1 damage) and Tactical (each piece +0.5 damage; full set +2 damage). Each armour point takes 10% off hits (max 60%); each damage point adds 10%. Heavy enemies drop Heavy pieces, guards drop Standard Issue, fast enemies drop Tactical; chests and the shop give random pieces. Spares wait in the Gear tab (8 max).
- **Full-set extras.** On top of the stat bonus, a full set adds: Heavy, one more of each grenade kind (6 instead of 5); Standard Issue, magazines half again as big and 15% faster fire; Tactical, you stick to walls (jump into one and hold toward it). A raccoon climbing a wall can only fire its sidearm (whatever pistol or shotgun is in the Sidearm slot), unless it wears a full Tactical set; anyone else stuck to a wall with Tactical can fire any gun. Numbers in `SET_EXTRA` in `src/armor.js`.
- **Dungeon timer.** Every level has a timer under the score (top middle). It only runs while you play: pausing, menus, brewing and dialogs stop it. A Gate dungeon's boss fight counts toward its time. The clear screen and the log show your clear time (m:ss.t).
- **Wall slides.** Everyone without a full Tactical set (and who isn't the climbing raccoon) slides slowly down a wall while falling and holding toward it. While sliding you press flat to the wall in a slide pose with your gun put away (you can't shoot), but the slide refreshes your jumps: press W to kick off the wall (slide-jump), and the cat gets its double jump back too (`WALL_SLIDE`, `WALL_KICK` in `src/game.js`).
- **Shooting and blasting blocks.** Your bullets slowly wear down natural dirt (6-7 shots a tile, and you don't get the dirt). A frag grenade or one of your rockets blows away the dirt and clay it touches at once (no Engineering XP), and cracks concrete: 3 blasts break a concrete tile. Stone and brick never break (`DIRT_SHOTS`, `CONCRETE_BLASTS` in `src/game.js`).
- **Locked chests.** About a quarter of the plain chests have a padlock (bronze, silver or gold for tier 1, 2 or 3: normal chests, high-ledge chests and hidden caches). Stand on one and press E for the combination lock: 3, 4 or 5 numbers, each 1 to 5 (`LOCK_MAX` in `src/game.js`). Up/down (or the arrow buttons) changes a number, left/right picks one, Enter/Space or Solve checks it: right numbers turn green and stay put, wrong ones turn red. Five tries, then the lock scrambles to a new combination. Opening one gives 20 / 40 / 80 Engineering XP plus the chest's loot. Numbers are `LOCK_*` at the top of `src/game.js`.
- **Golden chests and Items.** Every dungeon level hides one golden chest. It holds a random animal-themed Item that lasts for the whole run and stacks with the others: Cheetah Paws (speed up), Tortoise Shell (+1 armour, slower), Hawk Eye (faster bullets), Bat Wing (an extra mid-air jump), Beaver Teeth (faster digging), Magpie's Hoard (fills every gun once) and 17 more. Some trade one stat for another and one is a dud. Each Item has its own pixel icon, drawn from its name (a paw print, a tortoise shell, a koi coin...), shown on the pickup and next to its name in the Pack tab (hover for what each does). All Items are in `src/items.js`; their icons are in `src/itemicons.js`.
- **Ledge grab.** Jump toward a ledge and keep holding that way: if its top edge is right at your head, you catch it and pull yourself up. While you're catching or reaching for a ledge, holding toward it never digs into it. Rolling into a ladder in the air catches it, ready to climb (the key you rolled with won't walk you off until you let go); rolling along the ground goes straight past ladders.
- **Hit zones.** Headshots do double damage, body shots normal damage, and leg shots 60%. Shots straight ahead from standing hit the body; aim with the mouse or shoot mid-jump to land headshots. Explosions ignore zones.
- **Score.** Every pickup and every kill is 1 point; a boss is 3. A kill with a shot fired while jumping or falling scores double.
- **Enemies in three tiers.** Fast ones chip away half a heart per hit; heavy ones are slow and hit hard.

  | Tier | Fast, chip damage | Slow, heavy damage | Shows up |
  | --- | --- | --- | --- |
  | Low | Guard (rifle) | Garbage Man (lobs garbage bags) | From level 1 |
  | Mid | Cop (pistol, 2-shot bursts) | Riot Cop (shotgun; shield soaks shots from the front) | From level 3 |
  | High | Agent (fast, hops, quick bursts) | General (lobs exploding shells) | From level 6 |

- **Your band.** Freed prisoners crawl up to a small icon in the top-left corner instead of following you around, and each one freed is worth 3 score. The band starts empty again at the start of each phase.
- **Hostages.** You can talk to them, trade scrap for a gun, ammo or an extended magazine, take a small job (take down a few troops), or skip the job and buy their freedom with scrap (30 + 10 per level), then recruit them.
- **Armour you can see.** Every piece shows on your animal. Tactical is dark kit with a small night-vision helmet; Standard Issue is an olive trooper helmet, field jacket and belt; Heavy is a juggernaut helmet and flak vest, a pixel bulkier than the others (looks only; your hitbox doesn't change). A full set adds a small touch: Tactical flips the goggles down and they glow green, Standard Issue adds a back radio with a blinking light, Heavy adds pauldrons and boots that thump up dust.
- **Map and compass slots.** The Gear tab shows the level map and compass as two small slots left of the boots: faded until you find them in the current level.
- **Utility grenades.** The Gear tab's right slot is Utility. Frag grenades, stun grenades and mustard gas are rare finds (2% of enemies, 8% of chests, 20% of hidden caches) and pricey to buy: Barty sells each kind (frag 35, stun 30, gas 45 scrap) and hostages trade a random one for 40. Carry up to 5 of each. E throws the selected one where you aim (when you are not next to a hostage, where E still talks; G also throws) (it bounces and goes off after a short fuse, or on touching a human); T or clicking the slot switches type. A tick is 0.6 seconds. Frag: a strong blast on its tile and the tiles next to it, and it cracks placed dirt. Stun: its tile plus 2 left, 2 right, 1 up and 1 down; stuns for 2 ticks and chips. Mustard gas: the same area, lingers 4 ticks and hurts badly every tick. Blasts spread only through open tiles, so they never go through a room wall, and you are not immune. Numbers live in `src/utility.js`.
- **Animal guide.** On the animal picker, the side panel explains the highlighted animal: its play style, what it is good and weak at, a tip and its starting skills (text in `guide` on each animal in `src/animals.js`).
- **Exit doors.** An exit starts small. Stand in it and it grows; after 0.8 seconds it's full size and you go through. Step out and it shrinks back. (DOOR_TIME and DOOR_START at the top of src/game.js.)
- **Intro.** The game opens with the Mac 'n Cheese Productions logo, then three short story scenes (the long years of serving humans, the destruction, and the fight back that ends with last night's breach). Space, Enter or a click finishes the line being typed, then moves on; A banner scrolls across the top: hold Space for a second (or press Esc) to skip straight to the title screen. The scenes and the script are in `src/intro.js`; the logo is stored there as pixel art.
- **Practice room.** On the animal picker, double-tap S to drop into a small 2x2 practice level with that animal: a chest with a random gun (and a note on what chests hold), ledges up to a key, dirt to dig through, one guard and a locked gate in front of the exit door. Walk out the door or press Esc to go back to the picker; nothing from practice carries over.
- **Boss rooms.** Each phase's last level (the Gate dungeon) ends in a boss fight: walk through its exit and you are in the boss room. Bosses: the Head Groundskeeper (Meadow), the Market Warden (Market), the Captain of the Guard (Courtyard), the Lord Marshal (Castle) and the Human King in the Deep Cell (Dungeon). Knocked down with lives left, you get back up in the boss room; out of lives in a boss fight, the phase starts over from its first stop (your run goes back to how it was when the phase began). Exiting the level during the fight means doing the Gate dungeon again. Boss numbers are in `fight` on each boss in `src/enemies.js`. The Market Warden fights in two phases in an open room with no platforms: first on his truck (the truck soaks about a third of every hit; he shoots, revs with a "VROOM!" warning, then rams across the room; a ram hits for 1.5 hearts and throws you), then at half health the truck is wrecked and he walks you down fast with a shotgun that hits hard up close (3 hearts) and weakly from afar, shoulder-charges now and then to close the gap, and calls in two helpers every so often. The Captain of the Guard is fast and agile: he sprints to shotgun range with his riot shield up (it halves shots from the front), hops or dashes away from shots coming at him, and leaps over you every few seconds to land behind you. His shield is down while he leaps or dashes, so that's the time to hit him. He calls one helper only every 18-24 seconds (at most 2). The Lord Marshal hits and runs: he hides above the ceiling, slides down a rope 5-6 tiles above you, sprays SMG or assault-rifle bursts or lobs a random grenade, and climbs back up (about 5.5 ticks). After each retreat there's a 1 in 3 chance he sneaks in at the left or right edge of the screen instead, aims with a red laser and fires one fast sniper round for 1.5 hearts (about 3 ticks); hits on him during a sneak count double. Numbers are in `TRUCK`, `WARDEN_FOOT`, `CAPTAIN` and `MARSHAL` in `src/game.js`.
- **Exit level.** Options > Exit level (or X while paused) asks "You will lose all your progress in this level. Are you sure?" Yes takes you back to the phase map with your run exactly as it was when you walked in.
- **Appearance.** Options > Display > Appearance switches the panels around the game between Dark gray (default) and Purple. The choice is saved in the browser.
- **Bright to dark.** Level 1 is sunlit sandstone. By level 6 it is a dim, burning keep.
- **Layout.** The screen is set out like an old-school online RPG: a game log and dialogue box under the screen, and a side panel with Pack, Gear, Skills and Options (each tab has a pixel icon, `src/tabicons.js`). The Pack tab has hotbars for guns (5-8) and brews (1-4), then one inventory grid with every supply, grenade (click one to get it ready), blueprint, spare armour piece (click to wear), ingredient and golden-chest item; hover over anything to see what it is in the box at the bottom. The Gear tab keeps the body-shaped layout and adds damage taken/dealt meters, a row per armour set with a pip per piece (filled = worn, striped = in your spares; when you hold all four pieces of a set, click its row to wear them all), what the next full set gives, and your spare armour. The Skills tab shows your animal and total level, a tile per skill (click one) and a card with its XP, what it does and how to train it (`train` in `src/skills.js`, icons in `src/skillicons.js`). The box in the bottom-right corner shows the gun in your hands (damage per hit with your Attack, gear, Items, potions and scope counted, fire rate, damage per second, magazine, ammo, reload time, range, spread and attachments) above a minimap of the rooms you have explored. Lives, hearts and scrap show on the game screen's top bar (in the sandbox too), the troop job shows there as JOB 1/3, and scrap also has a cell in the Pack grid; scroll over it to zoom in (up to x6) and move the mouse over it to scrub across the rooms; click it (or press Tab) to pause and scrub the big screen across the level. Rooms you haven't visited stay dark. In the paused map view the view follows how far you move the mouse (gently; `MAP_SCRUB` in `src/game.js`), and holding the pointer at an edge keeps it gliding. Once you have both the map and the compass, right click rooms you have already been in, in the map view, to draw a route through them; it disappears once you reach its last room (right click the last room to take it off, the first to clear it); the route shows as a faint see-through line in play and on the minimap.

## Dev menu

Press **D** on the title screen and type the password to open a dev menu. W/S picks a line, A/D changes it (phase, stop, animal, and Go to: Level or Sandbox; the last stop on the list is the phase's boss, which starts you right in the boss room) and Enter or Space starts there, with the earlier stops of that phase already cleared. With Go to: Sandbox you start in that phase's sandbox, standing outside the stop you picked. In a dev run, **K** jumps from a level straight back to the sandbox, and **J** (or Options > Dev: jump) opens a jump menu in a level or the sandbox: pick a phase, then any stop, its boss or its sandbox, and you go there keeping your kit, skills and lives. Dev runs start with 500 scrap, 6 of every ingredient and two blueprints, and skip the Engineering checks at the workbench. In a run started from the dev menu, **P** toggles free roam (fly through the walls inside the level with WASD, hold Space to go faster; the outer border still stops you) and **I** toggles invincibility. Esc still pauses. In dev runs every Gear slot is clickable: pick any armour for each slot, any gun (a gun picked this way has unlimited ammo), and whether you have the map and compass. The Skills tab card has Dev buttons to set the selected skill's level (1, -5, -1, +1, +5, 30), and the Pack tab has a Dev: give list for any gun, armour piece or full set, golden-chest Item, grenade, ingredient, brew, blueprint or supply (scrap, dirt, FMJ, lives, hearts). The password is stored only as a hash in `src/game.js`, but the code is public, so it only keeps casual players out.

## Code map

| File | What it does |
| --- | --- |
| `src/levelgen.js` | Free-roam maze generator, fixed rooms and the movement solver (no browser needed) |
| `src/intro.js` | Studio logo and story cutscenes before the title |
| `src/worldmap.js` | The stops of a phase and which you may enter |
| `src/sandbox.js` | The top-down phase sandbox: layout, props, people, critters, drawing |
| `src/npcs.js` | Everyone who lives in the sandboxes: named characters, crowds, what they say |
| `src/rooms.js` | Hand-made puzzle rooms and the boss room |
| `src/enemies.js` | Enemy types, tiers, which ones appear on each level, and the `DIFFICULTY` table (gun-battle settings per level) |
| `src/skills.js` | Skills, XP curve and what each level does |
| `src/game.js` | Game states, physics, enemies, loot, dialogue, drawing |
| `src/ui.js` | Log box, dialogue box, side panel tabs and status box |
| `src/art.js` | All sprites, tiles and backdrops, drawn in code |
| `src/theme.js` | Per-level palette from bright to dark |
| `src/animals.js` | Playable animals and hostages |
| `src/prices.js` | **Every scrap price** (shop, hostage trades, extended mags, ransom). Edit the numbers here. |
| `src/loot.js` | Gun roster, ammo limits, drop odds |
| `src/arcana.js` | Ingredients, where they grow, recipes and potion buffs |
| `src/items.js` | Golden-chest Items and what each one changes |
| `src/itemicons.js` | A pixel icon for each Item |
| `src/armor.js` | Armour sets, bonuses and full-set extras |
| `src/font.js` | 3x5 pixel font for the game screen |
| `src/sfx.js` | Synthesised sound effects |

## Tests

```sh
npm test
```

The tests check that levels can be solved and have exactly one route, that the exit door needs its key, that the hand-made rooms are present, that the exit's direction varies, that the XP curve matches OSRS, and that the gun roster, ammo limits and drop odds match the design.

## Releasing (cache-busting)

Run `npm run stamp` after changing any file in `src/`. It writes an import map into `index.html` that tags every module with a hash of its contents (`src/intro.js?v=1a2b3c4d`), so browsers fetch a module again as soon as it changes instead of playing an old cached copy.

## Changing prices

All scrap prices are in [`src/prices.js`](src/prices.js). To change one on GitHub:

1. Open `src/prices.js` in the repo and click the pencil icon (Edit this file).
2. Change the number after the colon, for example `gun: 12,` to `gun: 20,`. Keep the comma.
3. Click **Commit changes**.

The game shows the new prices everywhere (menu labels and "you need N scrap" messages). If the GitHub Pages site is on, it updates a minute or two later. `npm test` checks every price is a whole number above zero.

