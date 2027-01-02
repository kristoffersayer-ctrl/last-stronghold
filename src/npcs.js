// Who lives in each phase's sandbox (the walk-around map between levels).
// Edit freely: every named character is one entry in CAST. Kris plans to go
// through them one by one.
//
// CAST entry:
//   id       unique key (also used for the dialogue portrait)
//   name     shown in the dialogue box; kind is the species name
//   species  a key of SPECIES (an animal) or HUMANS (a human)
//   at       home spot as fractions of the sandbox [x, y] (0,0 top left)
//   do       'stand' stays put and turns to face you; 'wander' strolls near home;
//            'work' stays put and bobs as if busy; 'patrol' walks between the
//            stops in via (start, d1, pz, d2, sh, d3, plaza)
//   lines    what they say when you press E next to them (one per press)
//   barks    short lines they call out now and then (optional; the phase's
//            BARKS are used otherwise). The pixel font has no lowercase, and
//            keep barks under about 22 letters.
//   cell     true: stands inside a cell (dungeon prisoners)
import { ANIMALS, HOSTAGES, SHOPKEEPER } from './animals.js';

const look = (id) => [...ANIMALS, ...HOSTAGES, SHOPKEEPER].find((a) => a.id === id).look;

// Animal looks for drawCritter (see src/art.js for the options).
export const SPECIES = {
  squirrel: { kind: 'Squirrel', look: { fur: '#c0682c', dark: '#7a3a14', belly: '#f2d8b0', ear: 'pointy', snout: 'short', tail: 'bushy' } },
  mouse: { kind: 'Mouse', look: { fur: '#a8a0a8', dark: '#5a5460', belly: '#f0e0e8', ear: 'round', snout: 'short', tail: 'thin' } },
  hedgehog: { kind: 'Hedgehog', look: { fur: '#8a6a4a', dark: '#3e2c1c', belly: '#e8d0b0', ear: 'round', snout: 'long', tail: 'none', stripes: true } },
  goat: { kind: 'Goat', look: { fur: '#e8e2d4', dark: '#8a8070', belly: '#ffffff', ear: 'floppy', snout: 'long', tail: 'stub' } },
  sheep: { kind: 'Sheep', look: { fur: '#f4f0e6', dark: '#3a3238', belly: '#ffffff', ear: 'floppy', snout: 'short', tail: 'puff' } },
  pig: { kind: 'Pig', look: { fur: '#f2a8b0', dark: '#c06878', belly: '#ffd0d8', ear: 'pointy', snout: 'muzzle', tail: 'thin' } },
  deer: { kind: 'Deer', look: { fur: '#b87a48', dark: '#6a4024', belly: '#f2e0c8', ear: 'tall', snout: 'long', tail: 'stub' } },
  wolf: { kind: 'Wolf', look: { fur: '#7a7a88', dark: '#3a3a48', belly: '#d8d8e0', ear: 'pointy', snout: 'long', tail: 'bushy' } },
  otter: { kind: 'Otter', look: { fur: '#6a4a30', dark: '#3a2614', belly: '#c8a888', ear: 'round', snout: 'short', tail: 'thick' } },
  ferret: { kind: 'Ferret', look: { fur: '#e8d8b8', dark: '#5a4630', belly: '#fff4e0', ear: 'round', snout: 'long', tail: 'thin', mask: true } },
  lynx: { kind: 'Lynx', look: { fur: '#c8a070', dark: '#6a5030', belly: '#f2e4cc', ear: 'bigpointy', snout: 'short', tail: 'stub', stripes: true } },
  boar: { kind: 'Boar', look: { fur: '#5a4030', dark: '#2a1c12', belly: '#8a6a50', ear: 'pointy', snout: 'muzzle', tail: 'thin', big: true } },
  mole: { kind: 'Mole', look: { fur: '#3a3440', dark: '#1a161e', belly: '#f2a8b8', ear: 'round', snout: 'long', tail: 'stub', bigFeet: true } },
  rat: { kind: 'Rat', look: { fur: '#6a6070', dark: '#3a3440', belly: '#b8aab8', ear: 'round', snout: 'long', tail: 'thin' } },
  hare: { kind: 'Hare', look: { fur: '#b89870', dark: '#6a5440', belly: '#f2e8d8', ear: 'long', snout: 'short', tail: 'puff' } },
  moose: { kind: 'Moose', look: { fur: '#5a3a24', dark: '#2a1a10', belly: '#8a6a4a', ear: 'tall', snout: 'muzzle', tail: 'stub', big: true } },
  skunk: { kind: 'Skunk', look: { fur: '#2a2630', dark: '#141018', belly: '#f4f4f4', ear: 'round', snout: 'short', tail: 'bushy', stripe: true } },
  cat: { kind: 'Cat', look: look('cat') },
  dog: { kind: 'Dog', look: { fur: '#c98d55', dark: '#7a4b26', belly: '#f2dcc0', ear: 'floppy', snout: 'muzzle', tail: 'stub' } }, // townsfolk dogs keep the old look; the playable dog is Maz
  raccoon: { kind: 'Raccoon', look: look('raccoon') },
  kangaroo: { kind: 'Kangaroo', look: look('kangaroo') },
  fox: { kind: 'Fox', look: look('fox') },
  badger: { kind: 'Badger', look: look('badger') },
  rabbit: { kind: 'Rabbit', look: look('rabbit') },
  bear: { kind: 'Bear', look: look('bear') },
  beaver: { kind: 'Beaver', look: look('shopkeeper') },
  // the drill sergeant at the phase 1 camp: white bunny in rainbow fatigues (gear: KIT.rainbow in src/art.js)
  bunny: { kind: 'Rabbit', look: { fur: '#f6f4f8', dark: '#b8b0c0', belly: '#ffffff', ear: 'long', snout: 'short', tail: 'puff' }, gear: { head: 'rainbow', body: 'rainbow', legs: 'rainbow', feet: 'rainbow' } },
};

// Humans who gave up. In the animals' world they do the chores now.
const skin = { skin: '#e0b088', skinDk: '#c99470' };
export const HUMANS = {
  farmhand: { kind: 'Farmhand', look: { ...skin, shirt: '#a8784a', shirtHi: '#c8986a', pants: '#4a5a7a', hat: 'beanie', hatColor: '#c8a050' } },
  porter: { kind: 'Porter', look: { ...skin, skin: '#c8906a', skinDk: '#a87450', shirt: '#7a7a6a', shirtHi: '#9a9a88', pants: '#4a4030', hat: 'cap', hatColor: '#5a4a3a', badge: '#5a4a3a', extra: 'bag' } },
  gardener: { kind: 'Gardener', look: { ...skin, shirt: '#4a7a4a', shirtHi: '#6a9a5a', pants: '#5a4a3a', hat: 'beanie', hatColor: '#3a5a2a' } },
  servant: { kind: 'Servant', look: { ...skin, skin: '#d8a078', skinDk: '#b88060', shirt: '#2a2a34', shirtHi: '#3e3e4a', pants: '#2a2a34', hat: 'hair', hatColor: '#5a3a20', extra: 'tie' } },
  prisoner: { kind: 'Prisoner', look: { ...skin, skin: '#d0a080', skinDk: '#b08060', shirt: '#8a8a90', shirtHi: '#a8a8b0', pants: '#6a6a70', stripe: '#2a2a30', hat: 'hair', hatColor: '#3a2a1a' } },
};

// Random townsfolk that fill each phase, plus what everyone calls out.
export const CROWD = [
  { count: 12, species: ['sheep', 'goat', 'pig', 'hare', 'squirrel', 'mouse', 'deer', 'dog', 'cat', 'rabbit', 'hedgehog'] },
  { count: 14, species: ['squirrel', 'raccoon', 'ferret', 'otter', 'pig', 'mouse', 'cat', 'dog', 'boar', 'hare', 'goat'] },
  { count: 11, species: ['fox', 'lynx', 'deer', 'hare', 'cat', 'badger', 'skunk', 'squirrel', 'rabbit'] },
  { count: 12, species: ['wolf', 'dog', 'bear', 'boar', 'kangaroo', 'badger', 'otter', 'moose', 'fox'] },
  { count: 9, species: ['rat', 'mole', 'badger', 'wolf', 'skunk', 'ferret', 'raccoon', 'bear'] },
];

export const BARKS = [
  ['LOVELY DAY FOR A WAR', 'FRESH CLOVER!', 'FOR THE PACK!', 'MIND THE HENS!', 'WHO ATE THE FENCE?', 'CHARGE THE GATE!', 'SMELL THAT HAY', 'NO MORE CAGES!', 'BZZZ... A BEE', 'TO THE WALL!'],
  ['TURNIPS! FRESH TURNIPS!', 'TWO SCRAP A BASKET', 'HAGGLE? NEVER!', 'WATCH YOUR POCKETS', 'SMELLS LIKE PIE', 'SILK, CHEAP SILK!', 'ACORNS! ACORNS!', 'MAKE WAY!', 'BACK IN MY DAY...', 'BEST PRICE!'],
  ['WHAT A FOUNTAIN', 'MIND THE HEDGES', 'LOVELY ROSES', 'TEA AT FOUR', 'SHH, IT IS DUSK', 'THE CAPTAIN HIDES', 'NICE STATUE', 'WATCH THE BEDS!', 'FIREFLIES SOON', 'SO MANY STEPS'],
  ['HOLD THE LINE!', 'POLISH THAT ARMOUR', 'THE MARSHAL WAITS', 'STEW IS ON!', 'TORCHES LIT!', 'LONG LIVE THE PACK', 'EYES ON THE KEEP', 'MARCH! MARCH!', 'WHO LEFT THIS HELM?', 'ONE MORE PUSH'],
  ['DRIP... DRIP...', 'MIND THE RATS', 'KEEP IT DOWN', 'THE KING IS BELOW', 'COLD IN HERE', 'STAY CLOSE', 'WHO GOES THERE?', 'DIG, DIG, DIG', 'ALMOST OVER', 'LIGHT A TORCH'],
];

// The drill sergeant who greets you at the phase 1 camp and explains Arcana
// and Engineering. She stands right by where you start and calls out one of
// her barks every 6-9 ticks.
export const SARGE = {
  id: 'sarge', name: 'Sergeant Sprinkles', species: 'bunny', do: 'stand',
  barks: ['COME TALK TO ME PRIVATE!', '!!'],
  hello: 'Private! Over here! Welcome to the front. Nobody ever briefs the new recruits, so I do. Ask me how to push through this war, how to work your kit, or about the two skills that keep you alive. Well? Speak up!',
  pages: {
    advance: 'Here is the drill, private. Every phase has five stops around this camp: Dungeon 1, the puzzle room, Dungeon 2, Barty\'s shop and the Gate dungeon. Walk up to a door and press {talk}. Clear Dungeon 1 first, then BOTH the puzzle room and Dungeon 2, and the shop and the Gate open up. In a dungeon, find the key (the compass marks it), unlock the exit door and stand in it until it swings open. A boss waits past the Gate. Beat it and we march on to the next phase! Need a breather first? The noticeboard here at camp lists the games and odd jobs going on around the place.',
    menus: 'Your kit is on the right, private. PACK: your guns ({guns} or the mouse wheel), your brews ({brews}), ingredients and supplies. GEAR: armour, guns, grenades, map and compass. SKILLS: your six skills and their levels. OPTIONS: sound, display, exit level and every control, which you can change. The box under the screen is the log. When someone talks, your answers show up there: click one, or pick with the arrow keys and press Enter. {mapview} opens the map, {pause} or Esc pauses.',
    arcana: 'ARCANA is nature magic, private. In the levels, pick up herbs, berries, mushrooms, flowers, roots and glow moss (digging dirt sometimes turns up a root). Rare Moonpetals power every teleport draught, so keep any you find. Brew potions and cook food at a cauldron: this one here at camp, or the one by the exit of each Gate dungeon, before the boss. The workbench sits there too. What you make goes in your 4 Arcana slots: press {brews} to use it. Brewing and gathering raise Arcana, which unlocks new recipes and makes potions last longer.',
    engineering: 'ENGINEERING is for diggers and builders. Digging, opening chests, picking locks and unlocking exit doors raise it. It makes you dig faster, lets you break clay and secret-room bricks at level 10 and concrete at level 20 (concrete only shows up in the Castle and the Dungeon). At level 20 you can also walk up to a turret and press {talk} to hack it, and it will fight for us. At the workbench here at camp you can do gunsmithing: build guns from blueprints (sidearms 5, shotguns 8, SMGs 10, rifles 15, heavy 25) and a hookshot (15), press scrap into ammo and grenades, and fit scopes and grips.',
  },
};

export const CAST = [
  // ---------------------------------------------------------------- 1 The Meadow
  [
    { id: 'bristle', name: 'Sergeant Bristle', species: 'hedgehog', at: [0.17, 0.72], do: 'stand', barks: ['FALL IN!', 'CHIN UP, RECRUIT', 'LEFT, RIGHT, LEFT!'],
      lines: ['Fall in, recruit! The Meadow gate will not open itself.', 'First dungeon, then the puzzle hut AND the second dungeon. Barty opens his shop only for soldiers who have earned it.', 'Keep your head down in there. The humans shoot first and ask never.'] },
    { id: 'woolsey', name: 'Nan Woolsey', species: 'sheep', at: [0.4, 0.3], do: 'work', barks: ['KNIT ONE, PURL TWO', 'SOCKS FOR ALL!'],
      lines: ['I am knitting socks for the whole pack. Four pairs for the kangaroos. They wear them out hopping.', 'My grandmother told stories of the humans shearing us. Now look who keeps the shears.'] },
    { id: 'hob', name: 'Hob', species: 'goat', at: [0.64, 0.5], do: 'wander', barks: ['MMMM, FENCE', 'BAAAH!'],
      lines: ['I ate the fence. Do not tell anyone.', 'Have you tried the grass by the Gate? Tastes like victory. Bit of gunpowder.'] },
    { id: 'trotter', name: 'Farmer Trotter', species: 'pig', at: [0.53, 0.3], do: 'wander', barks: ['HENS! BEHAVE!', 'GOOD SOIL THIS'],
      lines: ['The humans used to call this their farm. The hens disagreed.', 'Mind the hens. They have been free a week and they already run the place.'] },
    { id: 'antler', name: 'Old Antler', species: 'deer', at: [0.47, 0.55], do: 'stand', barks: ['FIFTY WINTERS...'],
      lines: ['I remember the first breach. Fifty winters of war, and here we stand at their last wall.', 'Every dungeon has one true path. The humans built them so. Find it, and the rest is noise.', 'Golden chests hide in every dungeon. What is inside stays with you for the whole war.'] },
    { id: 'nibbles', name: 'Nibbles', species: 'mouse', at: [0.2, 0.75], do: 'patrol', via: ['start', 'd1', 'plaza', 'pz', 'plaza', 'sh', 'd2'], speed: 1.6, barks: ['MESSAGE! COMING THROUGH!', 'SORRY! CANNOT STOP!'],
      lines: ['Message for the front! Sorry, cannot stop!', 'Barty says scrap only. No acorns. I asked.'] },
    { id: 'fennick', name: 'Fennick', species: 'fox', at: [0.3, 0.55], do: 'wander', barks: ['I SAW GUARDS', 'QUIET...'],
      lines: ['I scouted the first dungeon. Guards on every ledge. Bring a gun you trust.', 'I saw a golden chest deep inside. Whatever is in it smelled lucky.'] },
    { id: 'clover', name: 'Clover', species: 'hare', at: [0.6, 0.72], do: 'wander', speed: 1.8, barks: ['RACE YOU!', 'TOO SLOW!'],
      lines: ['Race you to the pond! ...You were not racing? I still win.'] },
    { id: 'finn', name: 'Old Finn', species: 'otter', at: [0.7, 0.62], do: 'stand', barks: ['SHH, THE FISH', 'GOOD WATER TODAY'],
      lines: ['The humans drained this pond for a golf course once. Took us ten years to fill it back in. With buckets.', 'The fish are neutral in the war. I respect that. I still tickle them.'] },
    { id: 'farmhand1', name: 'Ned', species: 'farmhand', at: [0.36, 0.22], do: 'work', barks: ['YES, SIR', 'HAY IS NEARLY IN'],
      lines: ['Y-yes, the hay is nearly in. Please do not tell the goat.', 'We grow the food now. For you. It is... fine. It is fine.'] },
    { id: 'farmhand2', name: 'Martha', species: 'farmhand', at: [0.46, 0.18], do: 'wander', barks: ['RIGHT AWAY', 'SORRY!'],
      lines: ['The hens peck me if I am late with the grain. I am never late now.'] },
  ],
  // ---------------------------------------------------------------- 2 The Market
  [
    { id: 'hollis', name: 'Hollis the Crier', species: 'otter', at: [0.5, 0.42], do: 'stand', barks: ['HEAR YE! HEAR YE!', 'NEWS FROM THE FRONT!'],
      lines: ['Hear ye! The Market Warden still holds the Gate! Brave beasts wanted for the cellars!', 'Hear ye! Barty the Beaver opens his shop to heroes only! Clear the puzzle and the second cellar!'] },
    { id: 'velvet', name: 'Madame Velvet', species: 'ferret', at: [0.32, 0.3], do: 'work', barks: ['SILK! CHEAP SILK!', 'FEEL THAT WEAVE'],
      lines: ['Silk from the human tailors. They insist on working for free now. So polite.', 'A scarf for a soldier? No? Your loss, darling.'] },
    { id: 'gus', name: 'Gus', species: 'boar', at: [0.66, 0.3], do: 'work', barks: ['TURNIPS!', 'BIG TURNIPS!'],
      lines: ['Turnips. The finest turnips. That is all I sell. That is all I need.', 'A human tried to buy one with paper money. Paper! I ate it.'] },
    { id: 'slink', name: 'Slink', species: 'raccoon', at: [0.58, 0.62], do: 'wander', speed: 1.3, barks: ['NOTHING TO SEE', 'NOT MINE, PROMISE'],
      lines: ['I did not take your scrap. I am just holding it. ...Kidding! Mostly.', 'Hidden caches in the dungeons hold the good stuff. Dig where the clay is.'] },
    { id: 'annie', name: 'Acorn Annie', species: 'squirrel', at: [0.4, 0.66], do: 'work', barks: ['ACORNS! ACORNS!', 'TWO FOR ONE!'],
      lines: ['Acorns! Roasted, salted, or just thrown at humans. All the same price.'] },
    { id: 'rook', name: 'Captain Rook', species: 'wolf', at: [0.7, 0.55], do: 'patrol', via: ['plaza', 'd1', 'plaza', 'd2', 'plaza', 'sh'], barks: ['STAY SHARP', 'MOVE ALONG'],
      lines: ['The Warden\'s men pulled back into the old cellars. That is your dungeon.', 'Riot cops carry shields. Get above them or behind them.'] },
    { id: 'tumble', name: 'Tumble', species: 'cat', at: [0.47, 0.55], do: 'work', barks: ['TA-DAA!', 'WATCH THIS!'],
      lines: ['Seven balls! Watch! ...Six. Five. I meant to do that.'] },
    { id: 'porter1', name: 'Dobbs', species: 'porter', at: [0.25, 0.5], do: 'wander', barks: ['CRATE COMING', 'MIND YOUR BACK'],
      lines: ['Crate for the squirrel stall, sir. Ma\'am. Er. Sir.', 'I used to own this shop. Now I carry its boxes. The pay is... acorns.'] },
    { id: 'porter2', name: 'Agnes', species: 'porter', at: [0.75, 0.75], do: 'wander', barks: ['YES, MADAME'],
      lines: ['Madame Velvet says I fold silk better than anyone. I fold it very carefully.'] },
  ],
  // ---------------------------------------------------------------- 3 The Courtyard
  [
    { id: 'fennel', name: 'Lady Fennel', species: 'fox', at: [0.45, 0.6], do: 'stand', barks: ['HOW QUAINT', 'TEA, ANYONE?'],
      lines: ['Such a lovely courtyard. The humans had taste, I will give them that. Only that.', 'The Captain of the Guard hides behind the Gate. Do give him my regards. With a rocket.'] },
    { id: 'moss', name: 'Groundskeeper Moss', species: 'mole', at: [0.3, 0.3], do: 'work', barks: ['MIND THE BEDS!', 'DIG, DIG'],
      lines: ['Do not trample the roses. I dug every one of those beds myself. With my face.', 'The old groundskeeper was a human. He works for me now. He is quite good at weeding.'] },
    { id: 'hopsworth', name: 'Sir Hopsworth', species: 'hare', at: [0.6, 0.35], do: 'patrol', via: ['plaza', 'pz', 'plaza', 'd3', 'plaza', 'sh'], speed: 1.4, barks: ['EN GARDE!', 'FOR HONOUR!'],
      lines: ['I am training to be a knight! I have the ears for it, they say.', 'Duck low under the crawl gaps. Roll through gunfire. Knightly advice.'] },
    { id: 'bramble', name: 'Brother Bramble', species: 'badger', at: [0.7, 0.62], do: 'stand', barks: ['PEACE, FRIEND'],
      lines: ['Peace be with you. And also a good gun, because it is still a war.', 'The darker the stronghold gets, the closer we are to the end. Take heart.'] },
    { id: 'twitch', name: 'Twitch', species: 'squirrel', at: [0.2, 0.6], do: 'wander', speed: 1.7, barks: ['WAS THAT A GUARD?', 'EEK!'],
      lines: ['Is it safe? Is it over? It is not over. Oh no.'] },
    { id: 'tamsin', name: 'Duchess Tamsin', species: 'lynx', at: [0.55, 0.75], do: 'wander', barks: ['MOVE, PEASANT', 'HMPH'],
      lines: ['I claimed the east wing. The humans left the beds warm. Disgusting.'] },
    { id: 'gardener1', name: 'Percival', species: 'gardener', at: [0.33, 0.26], do: 'work', barks: ['YES, MASTER MOLE'],
      lines: ['Master Moss is very strict about the roses. Very strict.', 'I trimmed these hedges for the king for twenty years. They look better now, if I am honest.'] },
    { id: 'gardener2', name: 'Elsie', species: 'gardener', at: [0.78, 0.3], do: 'work', barks: ['SWEEP, SWEEP'],
      lines: ['The fountain was the king\'s pride. Now the ducks bathe in it.'] },
  ],
  // ---------------------------------------------------------------- 4 The Castle
  [
    { id: 'grey', name: 'Marshal Grey', species: 'wolf', at: [0.5, 0.45], do: 'stand', barks: ['HOLD THE LINE!', 'STEADY!'],
      lines: ['The Lord Marshal of the humans holds the inner keep. You will bring him down.', 'Generals lob shells. Agents hop and fire in bursts. Know your enemy.'] },
    { id: 'bilge', name: 'Quartermaster Bilge', species: 'otter', at: [0.28, 0.35], do: 'work', barks: ['SIGN HERE', 'ONE PER SOLDIER'],
      lines: ['Armour? Ammo? Barty has it. I just count it. Endlessly.', 'Wear a full set of one kind. The bonus is worth more than the pieces.'] },
    { id: 'fiddle', name: 'Fiddlewhisk', species: 'mouse', at: [0.62, 0.66], do: 'work', barks: ['LA LA LAAA', 'A SONG OF PAWS'],
      lines: ['A ballad! The Siege of the Last Stronghold, verse forty. You are in it. Do not die, it ruins the rhyme.'] },
    { id: 'lancelop', name: 'Sir Lancelop', species: 'kangaroo', at: [0.4, 0.7], do: 'patrol', via: ['plaza', 'd1', 'plaza', 'd2', 'plaza', 'd3'], barks: ['HUP! HUP!', 'ON GUARD'],
      lines: ['I kick doors. That is my whole plan. It works every time.'] },
    { id: 'porridge', name: 'Cook Porridge', species: 'pig', at: [0.72, 0.3], do: 'work', barks: ['STEW IS ON!', 'WHO WANTS SECONDS?'],
      lines: ['Stew for the troops! Turnip stew. Gus sends the turnips. Always turnips.'] },
    { id: 'bramwell', name: 'Archivist Bramwell', species: 'badger', at: [0.2, 0.62], do: 'stand', barks: ['HMM, INTERESTING'],
      lines: ['The human archives say the king built the Deep Cell for us. Now he hides in it.', 'Puzzle rooms here have guards too. Build fast.'] },
    { id: 'servant1', name: 'Jeeves', species: 'servant', at: [0.35, 0.5], do: 'work', barks: ['RIGHT AWAY', 'MORE POLISH?'],
      lines: ['I polished the king\'s armour for thirty years. Now I polish the bear\'s. He tips better.'] },
    { id: 'servant2', name: 'Mabel', species: 'servant', at: [0.66, 0.4], do: 'wander', barks: ['DUSTING...'],
      lines: ['So many paw prints. I mop and I mop. It is honest work, at least.'] },
  ],
  // ---------------------------------------------------------------- 5 The Dungeon
  [
    { id: 'ash', name: 'Warden Ash', species: 'moose', at: [0.5, 0.5], do: 'stand', barks: ['ORDER!', 'BACK IN LINE'],
      lines: ['I keep the cells now. The humans who chained us sleep behind these bars.', 'The Human King is below, in the Deep Cell he built for us. End it.'] },
    { id: 'grub', name: 'Grub', species: 'mole', at: [0.3, 0.6], do: 'work', barks: ['DIG, DIG, DIG', 'NEARLY THROUGH'],
      lines: ['I dug the tunnel that got the pack in here. Took me nine years. Worth it.', 'Clay is hard down here. Train Engineering or bring a dog.'] },
    { id: 'whisper', name: 'Whisper', species: 'rat', at: [0.68, 0.7], do: 'wander', speed: 1.5, barks: ['PSST...', 'I HEARD THINGS'],
      lines: ['Psst. The king keeps guards close. Hurt him badly and he calls them in.', 'I know a rat who knows a rat who saw the Deep Cell. Big room. Very angry man.'] },
    { id: 'moth', name: 'Sister Moth', species: 'skunk', at: [0.42, 0.75], do: 'stand', barks: ['REST A MOMENT', 'BE WELL'],
      lines: ['Hearts mend. Lives do not. Go carefully.', 'If you are out of lives in the king\'s room, the whole phase starts over. Ask me how I know.'] },
    { id: 'chain', name: 'Old Chain', species: 'bear', at: [0.62, 0.4], do: 'stand', barks: ['FIFTY YEARS...'],
      lines: ['Fifty years in a cell above us. Now I guard the stairs down. Funny, the world.'] },
    { id: 'prisoner1', name: 'Sir Reginald', species: 'prisoner', cell: true, at: [0.22, 0.14], do: 'stand', barks: ['LET ME OUT!', 'I WAS ONLY A KNIGHT'],
      lines: ['Let me out! I only fed the king\'s hounds! ...And trained them. And set them on badgers.', 'The king? He went down the stairs with the last of his guards. He never came back up.'] },
    { id: 'prisoner2', name: 'Bettina', species: 'prisoner', cell: true, at: [0.42, 0.14], do: 'stand', barks: ['IS IT DINNER?'],
      lines: ['Is it dinner? It is never dinner. The rat brings crumbs.'] },
    { id: 'prisoner3', name: 'Lord Fitch', species: 'prisoner', cell: true, at: [0.62, 0.14], do: 'stand', barks: ['I AM A LORD!', 'UNHAND... OH'],
      lines: ['Do you know who I am? I owned forty farms! ...The hens took them back.'] },
  ],
];

// Names for the crowd, and what any of them says when you talk to them.
export const CROWD_NAMES = ['Hazel', 'Juniper', 'Rowan', 'Burdock', 'Thistle', 'Sorrel', 'Basil', 'Nettle', 'Clove', 'Pepper', 'Sage', 'Willow', 'Alder', 'Birch', 'Bracken', 'Ivy', 'Poppy', 'Barley', 'Oats', 'Tansy', 'Fern', 'Yarrow', 'Bramble', 'Pip', 'Dandy', 'Moss', 'Teasel', 'Wren', 'Briar', 'Cobnut'];
export const CROWD_LINES = [
  ['Lovely day out here. You would never know there is a war on.', 'My kits want to join up. I told them to finish their burrow first.', 'The humans grew all this grass and never once ate it. Strange folk.'],
  ['Mind your scrap in the crowd. Slink is about.', 'Prices went up since the Warden shut himself in at the Gate. Everything costs two acorns more.', 'I sold my cart to a squirrel. Now I just walk and shout about turnips.'],
  ['They say the Captain of the Guard has never lost a duel. Has he met a kangaroo?', 'The roses here are lovely. Do not tell Moss I sniffed one.', 'Sunset in the courtyard. Even in a war, it is something.'],
  ['The keep is close now. You can smell the humans being nervous.', 'I polished my helmet three times. The Marshal said it was fine. Fine!', 'Stew again. It is always stew.'],
  ['Keep your voice down. Things live in these tunnels.', 'The King built these cells for us. Now look.', 'One more push and the war is over. Then I am sleeping for a year.'],
];
