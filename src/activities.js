// Things to do in the phase sandboxes between stops: three activities per
// phase (played through src/minigames.js), a ball with a goal, three hidden
// keepsakes and a noticeboard at camp that points the way to all of it.
// Everything here is optional. The first win of each activity pays a little
// (ACTIVITY in src/prices.js); after that it's just for fun and a better score.
//
// What you've done is kept on the run (run.fun, per phase), so it follows the
// same save and restart rules as everything else.
import { drawText, drawCentered, textWidth } from './font.js';
import { ACTIVITY } from './prices.js';
import { input } from './input.js';
import { sfx } from './sfx.js';
import { GAMES } from './minigames.js';

const ST = 16;

// One entry per activity. host: who runs it (an id from CAST in src/npcs.js;
// they stand by it). at: roughly where, as fractions of the map. call: what
// the host shouts. skill: which skill gets a little XP for the first win.
export const ACTIVITIES = [
  [
    { id: 'fish', name: 'Pond fishing', host: 'finn', prop: 'funbarrel', at: [0.7, 0.6], skill: 'arcana', call: ['THEY ARE BITING!', 'FANCY A CAST?'],
      intro: 'Pull up some grass and take a rod. {talk} casts. When the float goes under, press {talk} quick. Then hold {talk} to lift the green bar and let go to drop it: keep it on the fish until the line is in. Land three before the bait runs out.' },
    { id: 'hens', name: 'Hen round-up', host: 'trotter', prop: 'coop', at: [0.45, 0.33], skill: 'agility', call: ['THE HENS ARE OUT!', 'HELP ME CATCH THEM!'],
      intro: 'Five hens over the fence and not one of them sorry! Run into a hen to catch it. They tire after a sprint, and a roll ({dodge}) closes the gap. Get all five before the time is up.' },
    { id: 'race', name: "Clover's race", host: 'clover', prop: 'flagpost', at: [0.32, 0.55], skill: 'agility', call: ['RACE ME!', 'BET YOU CANNOT WIN'],
      intro: 'Four flags and back here, and I am FAST. Follow the arrow to each flag in turn. You will not beat me walking, so roll ({dodge}) whenever you can. Ready to lose?' },
  ],
  [
    { id: 'cups', name: 'Find the acorn', host: 'slink', prop: 'cuptable', at: [0.62, 0.6], skill: 'stealth', call: ['FIND THE ACORN!', 'WATCH MY PAWS'],
      intro: 'Three cups, one acorn, honest paws. Watch it go under, follow the shuffle, then pick a cup with {left} and {right} and press {talk} (or click it). Right three times running and you win.' },
    { id: 'toss', name: 'Turnip toss', host: 'gus', prop: 'tossbooth', at: [0.66, 0.38], skill: 'attack', call: ['THROW A TURNIP!', 'HIT THE TIN MEN!'],
      intro: 'Turnips! For throwing! Aim with the mouse or {move}, throw with a click or {talk}. Tin guards are 1 point, the quick little crowns are 2, and hitting a hen costs you 2. Get 15 points in 30 seconds.' },
    { id: 'parcels', name: 'Parcel run', host: 'porter1', prop: 'parcels', at: [0.3, 0.5], skill: 'agility', call: ['PARCELS! SO MANY...', 'ANY SPARE PAWS?'],
      intro: 'Three parcels, sir, and the labels got wet. I only remember what each one is like, not the name. Find the right beast and press {talk} next to them. No rolling with a parcel, please: every tumble costs time.' },
  ],
  [
    { id: 'bells', name: 'Chapel bells', host: 'bramble', prop: 'bellframe', at: [0.68, 0.56], skill: 'arcana', call: ['COME, RING A BELL', 'LISTEN...'],
      intro: 'Four bells, friend: {up}, {left}, {down} and {right}. I play a tune, you ring it back. It grows by one each time. Get through four tunes. One wrong note I can forgive. Not two.' },
    { id: 'duel', name: "Hopsworth's duel", host: 'hopsworth', prop: 'swordrack', at: [0.4, 0.5], skill: 'defense', call: ['FACE ME!', 'WHO DARES DUEL?'],
      intro: 'En garde! Wooden swords, real honour. Watch my blade: {up} parries high, {right} parries middle, {down} parries low. Parry six of my strikes to win. Three hits and you yield. I do cheat a little: late in the bout I fake.' },
    { id: 'bulbs', name: "Moss's lost bulbs", host: 'moss', prop: 'barrow', at: [0.3, 0.38], skill: 'engineering', call: ['WHERE DID I BURY IT?', 'MY POOR BULBS'],
      intro: 'I buried three prize tulip bulbs close by and forgot where. Press {talk} to dig on soft ground (not on the paths). Your nose will tell you: freezing, cold, warm, hot. Find all three before dark.' },
  ],
  [
    { id: 'stew', name: "Porridge's stew", host: 'porridge', prop: 'stewpot', at: [0.7, 0.36], skill: 'arcana', call: ['HANDS IN THE KITCHEN!', 'CATCH THE TURNIPS!'],
      intro: 'The larder shelf is coming down! Slide the pot with {left} and {right} (or the mouse) and catch 22 vegetables. Boots and bombs do NOT go in the stew. Three of those and it is ruined.' },
    { id: 'drill', name: 'Parade drill', host: 'grey', prop: 'drum', at: [0.5, 0.4], skill: 'attack', call: ['DRILL SQUAD, FORM UP!', 'KEEP IN STEP!'],
      intro: 'Time to drill the troops. Orders come down the four lanes: {left}, {down}, {up}, {right}. Press each one as it crosses the line. Hit seven in ten and they march like soldiers. Mashing keys counts against you.' },
    { id: 'torch', name: 'Torch run', host: 'lancelop', prop: 'torchstand', at: [0.35, 0.62], skill: 'agility', call: ['LIGHT THE FIRES!', 'RUN WITH ME!'],
      intro: 'Five cold braziers in this hall, one torch. Run past a brazier to light it, which feeds your torch too. The torch burns down fast, and a roll snuffs it out. If it dies, run back to any fire that is lit.' },
  ],
  [
    { id: 'rats', name: 'Rat derby', host: 'whisper', prop: 'derby', at: [0.64, 0.62], skill: 'stealth', call: ['PSST... RAT DERBY', 'PICK A RAT'],
      intro: 'Psst. Four rats, one cheese. Pick yours with {up} and {down}, then {talk}. When they run, press {talk} while the marker is in the green to cheer it on. Cheer at a bad moment and it trips.' },
    { id: 'dig', name: "Grub's crystal dig", host: 'grub', prop: 'minecart', at: [0.34, 0.56], skill: 'engineering', call: ['CRYSTALS DOWN HERE', 'GOT A SHOVEL?'],
      intro: 'Three crystals in this wall, and five bad spots that fall on your head. Dig with {move} and {talk}, or click. A number tells you how many of the squares touching it are bad. {dig} or right click marks one. Your helmet takes one knock. Not two.' },
    { id: 'bread', name: 'Supper for the cells', host: 'moth', prop: 'breadbasket', at: [0.44, 0.66], skill: 'stealth', call: ['THEY MISSED SUPPER', 'NOBODY SHOULD STARVE'],
      intro: 'The humans at three floor cells got no supper. They are prisoners, but nobody should starve. The wardens do not agree. Take these four loaves to the cells, and stay out of the lantern light: each time you are seen, they take a loaf.' },
  ],
];

// Three per phase, hidden around the map. They only tell a bit of the story.
export const KEEPSAKES = [
  [
    { name: 'A child\'s drawing', text: 'A crayon farm. The cow is smiling and so is the farmer. On the back: "Me and Daisy. Best friends."' },
    { name: 'A rusted dog tag', text: 'REX. IF FOUND, KEEP HIM. HE IS A GOOD BOY. Somebody loved him.' },
    { name: 'A ration card', text: 'Forty winters old. "One carrot per burrow per week." Somebody has nibbled the corner.' },
  ],
  [
    { name: 'A price list', text: '"Geese, two coins. Goslings, free with geese." Somebody crossed it all out and wrote "NOT FOR SALE" in beak marks.' },
    { name: 'A shop key', text: 'The tag says "Dobbs & Daughter, Fine Goods". Perhaps Dobbs would like to know it is safe.' },
    { name: 'A bent weathervane', text: 'The iron rooster points at the Castle whichever way the wind blows.' },
  ],
  [
    { name: 'A pressed rose', text: 'Folded in a note: "For the gardener, from the kitchen cat. Thank you for the fish."' },
    { name: "The Captain's medal", text: 'For bravery against one (1) goose. The engraving says it was a very large goose.' },
    { name: 'A music box', text: 'It still plays. A few slow notes, the same tune Brother Bramble hums.' },
  ],
  [
    { name: 'A torn treaty', text: '"Let fur and hand share the river." Signed by a king and a badger. Dated one week before the war.' },
    { name: 'A tiny crown', text: 'It would fit a mouse. Inside the rim: "For the real ruler of this castle. Love, Cook."' },
    { name: 'A page of the ballad', text: 'Verse one of the Siege of the Last Stronghold. Fiddlewhisk has been singing it wrong for years.' },
  ],
  [
    { name: 'Tally marks', text: 'Scratched on a slate: 18,250 lines. Fifty years. The last line is a little paw print.' },
    { name: 'A wooden spoon', text: 'Worn down to a stub on one side. Just wide enough to dig a tunnel with.' },
    { name: "The King's letter", text: '"I built these cells because I was afraid. I am more afraid now." It was never sent.' },
  ],
];

// The ball in each phase, and what it's kicked into.
const BALLS = [['a leather ball', '#a8603a', '#e0a070'], ['a runaway cabbage', '#4a9a3a', '#a8e080'], ['a croquet ball', '#c83a4a', '#ff9aa4'], ['an old helmet', '#7a8496', '#c9ced8'], ['a skull', '#c8c0b0', '#f4f0e6']];

// Props for the activities, drawn like the others in src/sandbox.js.
const wood = ['#8a5a30', '#a8784a', '#5a3a20'];
export const FUN_PROPS = {
  noticeboard: { w: 2, h: 1, cw: 32, ch: 34, ox: 0, oy: -18, art(R) {
    R(3, 4, 3, 30, wood[2]); R(26, 4, 3, 30, wood[2]); R(0, 2, 32, 20, wood[0]); R(2, 4, 28, 16, '#c8986a'); R(0, 0, 32, 3, '#b8483a');
    R(4, 6, 8, 6, '#f4f0e6'); R(5, 8, 5, 1, '#8a8090'); R(14, 5, 7, 8, '#ffe9a8'); R(15, 7, 5, 1, '#8a7040'); R(15, 9, 4, 1, '#8a7040'); R(23, 7, 6, 5, '#9cf0a0'); R(6, 14, 9, 4, '#8ad0ff'); R(19, 14, 8, 5, '#ffb8c8'); R(7, 6, 1, 1, '#d03a3a'); R(17, 5, 1, 1, '#d03a3a'); R(25, 7, 1, 1, '#d03a3a');
  } },
  goal: { w: 3, h: 1, cw: 48, ch: 24, ox: 0, oy: -8, solid: false, outline: false, art(R) {
    for (let i = 8; i < 42; i += 4) R(i, 3, 1, 16, 'rgba(240,240,240,0.45)'); for (let i = 6; i < 20; i += 4) R(8, i, 32, 1, 'rgba(240,240,240,0.45)');
    R(5, 0, 3, 23, '#1a1220'); R(40, 0, 3, 23, '#1a1220'); R(6, 0, 2, 22, '#f4f0e6'); R(40, 0, 2, 22, '#f4f0e6'); R(5, 0, 38, 3, '#1a1220'); R(6, 0, 36, 2, '#f4f0e6');
  } },
  funbarrel: { w: 2, h: 1, cw: 32, ch: 26, ox: 0, oy: -10, art(R, D) { R(4, 10, 15, 15, wood[0]); R(4, 10, 15, 3, '#4f9ee0'); R(4, 15, 15, 1, '#4a4a50'); R(4, 21, 15, 1, '#4a4a50'); R(24, 1, 1, 24, '#c8986a'); D(24, 22, 3, '#6a6a74'); } },
  coop: { w: 2, h: 1, cw: 34, ch: 32, ox: -1, oy: -16, art(R) {
    for (let i = 0; i < 12; i += 2) R(12 - i, i, 10 + i * 2, 2, i % 4 ? '#b8483a' : '#a03a30'); R(3, 12, 28, 16, '#d8b080'); for (let i = 16; i < 28; i += 4) R(3, i, 28, 1, '#a8784a'); R(12, 17, 10, 11, '#2a1a12'); R(4, 28, 3, 4, wood[2]); R(27, 28, 3, 4, wood[2]); R(14, 21, 5, 4, '#f4f0e6'); R(18, 19, 2, 3, '#f4f0e6'); R(18, 18, 1, 1, '#ff4040'); R(20, 20, 1, 1, '#ffb030');
  } },
  flagpost: { w: 2, h: 1, cw: 34, ch: 36, ox: -1, oy: -20, art(R) {
    R(2, 4, 3, 32, '#e8e0d0'); R(29, 4, 3, 32, '#e8e0d0'); R(2, 2, 30, 10, '#f4f0e6'); for (let y = 0; y < 2; y++) for (let i = 0; i < 6; i++) if ((i + y) % 2) R(2 + i * 5, 2 + y * 5, 5, 5, '#1a1220'); R(1, 34, 5, 2, '#8a8a90'); R(28, 34, 5, 2, '#8a8a90');
  } },
  cuptable: { w: 2, h: 1, cw: 32, ch: 22, ox: 0, oy: -6, art(R) { R(0, 7, 32, 7, '#6a2a4a'); R(0, 7, 32, 2, '#8a3a5a'); R(2, 14, 3, 8, wood[2]); R(27, 14, 3, 8, wood[2]); for (const x of [4, 13, 22]) { R(x, 2, 6, 7, '#d8a040'); R(x + 1, 0, 4, 2, '#f0c060'); R(x, 7, 6, 1, '#a87820'); } } },
  tossbooth: { w: 2, h: 1, cw: 36, ch: 40, ox: -2, oy: -24, art(R, D) {
    R(2, 8, 2, 32, wood[2]); R(32, 8, 2, 32, wood[2]); R(4, 12, 28, 18, '#2a4a6a'); for (let i = 0; i < 6; i++) R(i * 6, 0, 6, 10, i % 2 ? '#f2e2bc' : '#c8a020'); D(12, 20, 4, '#a8a8b0'); R(9, 15, 7, 2, '#6a6a74'); D(25, 20, 4, '#a8a8b0'); R(22, 15, 7, 2, '#6a6a74'); R(0, 28, 36, 12, wood[1]); R(0, 28, 36, 2, '#c8986a'); for (const x of [6, 12, 18]) { D(x, 27, 2, '#e8d8e8'); R(x, 23, 1, 2, '#4aa04a'); }
  } },
  parcels: { w: 2, h: 1, cw: 32, ch: 28, ox: 0, oy: -12, art(R) {
    for (const [x, y, w, h, c, s] of [[1, 14, 16, 13, '#c8986a', '#d03a3a'], [17, 16, 14, 11, '#b08050', '#3a7ad0'], [7, 2, 14, 12, '#d8b080', '#4aa04a']]) { R(x, y, w, h, c); R(x, y, w, 2, '#e8c898'); R(x + (w >> 1) - 1, y, 2, h, s); R(x, y + (h >> 1), w, 1, s); }
  } },
  bellframe: { w: 2, h: 1, cw: 36, ch: 36, ox: -2, oy: -20, art(R) { R(1, 2, 3, 34, wood[2]); R(32, 2, 3, 34, wood[2]); R(0, 2, 36, 4, wood[0]); [['#e8c040', 9], ['#d8a030', 8], ['#c88828', 7], ['#b87020', 6]].forEach(([c, h], i) => { const x = 5 + i * 7; R(x + 2, 6, 1, 3, '#8a8a90'); R(x + 1, 9, 4, 2, c); R(x, 11, 6, h, c); R(x - 0, 11 + h, 6, 1, '#7a5010'); R(x + 1, 11, 1, h - 1, '#fff0a8'); }); } },
  swordrack: { w: 2, h: 1, cw: 32, ch: 30, ox: 0, oy: -14, art(R) { R(1, 8, 2, 22, wood[2]); R(29, 8, 2, 22, wood[2]); R(1, 11, 30, 2, wood[0]); R(1, 23, 30, 2, wood[0]); for (let i = 0; i < 4; i++) { const x = 6 + i * 6; R(x, 2, 2, 20, '#d8b080'); R(x - 2, 19, 6, 2, '#8a1a2a'); R(x, 21, 2, 5, wood[2]); } } },
  barrow: { w: 2, h: 1, cw: 34, ch: 22, ox: -1, oy: -6, art(R, D) { R(4, 6, 22, 9, '#3a7a4a'); R(4, 6, 22, 2, '#5a9a5a'); R(7, 2, 16, 5, '#6a4a2a'); R(10, 0, 2, 4, '#4aa04a'); R(17, 0, 2, 4, '#4aa04a'); R(9, 0, 3, 2, '#ff7fa8'); R(17, 0, 3, 2, '#ffd23f'); R(25, 8, 8, 2, wood[2]); D(9, 17, 4, '#3a3a40'); D(9, 17, 1, '#8a8a90'); R(22, 15, 2, 7, wood[2]); } },
  stewpot: { w: 2, h: 1, cw: 32, ch: 28, ox: 0, oy: -12, art(R, D) { R(4, 24, 24, 4, '#5a3a20'); R(8, 22, 16, 3, '#ff6a1a'); R(11, 21, 9, 2, '#ffd23f'); D(16, 14, 9, '#3a3a44'); R(4, 6, 24, 4, '#5a5a64'); R(6, 6, 20, 2, '#d89a50'); R(10, 5, 3, 2, '#ff8a3a'); R(18, 6, 3, 1, '#f4f0e6'); R(24, 0, 2, 8, wood[1]); } },
  drum: { w: 2, h: 1, cw: 32, ch: 28, ox: 0, oy: -12, art(R) { R(5, 8, 22, 17, '#a01a2a'); R(5, 6, 22, 4, '#f2e2bc'); R(5, 10, 22, 1, '#ffd23f'); R(5, 24, 22, 2, '#ffd23f'); for (let i = 0; i < 5; i++) { R(6 + i * 4, 11, 1, 6, '#f2e2bc'); R(8 + i * 4, 17, 1, 7, '#f2e2bc'); } R(3, 1, 12, 2, wood[1]); R(17, 2, 12, 2, wood[1]); } },
  torchstand: { w: 2, h: 1, cw: 32, ch: 24, ox: 0, oy: -8, art(R) { R(8, 10, 16, 5, '#5a5a64'); R(8, 10, 16, 2, '#7a7a84'); R(10, 15, 2, 9, '#3a3a40'); R(20, 15, 2, 9, '#3a3a40'); R(2, 4, 2, 20, wood[0]); R(1, 2, 4, 4, '#3a2a20'); R(28, 4, 2, 20, wood[0]); R(27, 2, 4, 4, '#3a2a20'); } },
  coldbrazier: { w: 1, h: 1, cw: 16, ch: 20, ox: 0, oy: -4, art(R) { R(3, 10, 2, 10, '#3a3a40'); R(11, 10, 2, 10, '#3a3a40'); R(7, 10, 2, 10, '#2a2a30'); R(1, 5, 14, 6, '#4a4e60'); R(1, 5, 14, 2, '#8a90a8'); R(4, 3, 8, 2, '#2a2a30'); } },
  derby: { w: 2, h: 1, cw: 34, ch: 22, ox: -1, oy: -6, art(R) { R(0, 4, 34, 14, '#6a5238'); R(0, 4, 34, 2, '#8a6a48'); for (const y of [9, 13]) R(1, y, 32, 1, '#4a3826'); R(26, 5, 1, 13, '#f4f0e6'); R(5, 6, 5, 3, '#4a4250'); R(12, 10, 5, 3, '#8a7a80'); R(28, 9, 5, 4, '#ffd23f'); R(29, 10, 1, 1, '#c89a20'); R(2, 18, 3, 4, wood[2]); R(29, 18, 3, 4, wood[2]); } },
  minecart: { w: 2, h: 1, cw: 34, ch: 26, ox: -1, oy: -10, art(R, D) { R(3, 9, 28, 11, '#5a5a64'); R(1, 7, 32, 3, '#7a7a84'); R(8, 2, 5, 6, '#7fd8ff'); R(9, 0, 2, 3, '#c8f0ff'); R(15, 3, 6, 5, '#6a5a50'); R(22, 1, 4, 7, '#c8a0f0'); R(23, 0, 1, 3, '#f0e0ff'); D(9, 22, 3, '#2a2a30'); D(25, 22, 3, '#2a2a30'); } },
  breadbasket: { w: 2, h: 1, cw: 32, ch: 22, ox: 0, oy: -6, art(R, D) { R(3, 9, 26, 12, '#a8784a'); for (let i = 3; i < 29; i += 4) R(i, 9 + (i % 8 ? 0 : 3), 2, 9, '#8a5a30'); R(2, 8, 28, 2, '#c8986a'); for (const x of [8, 16, 24]) { D(x, 5, 4, '#d89a50'); R(x - 2, 3, 1, 3, '#f0c880'); R(x + 1, 3, 1, 3, '#f0c880'); } } },
  hatch: { w: 1, h: 1, cw: 18, ch: 16, ox: -1, oy: 0, art(R) { R(0, 0, 18, 15, '#6a6258'); R(2, 2, 14, 11, '#0e0a10'); for (let i = 4; i < 16; i += 4) R(i, 2, 1, 11, '#8a8a94'); R(4, 9, 3, 2, '#d0a080'); R(11, 8, 3, 2, '#d0a080'); } },
};

const DIRS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];

// ------------------------------------------------------------------ the hub

export class Fun {
  constructor(sb) {
    this.sb = sb;
    this.phase = sb.phase;
    this.defs = ACTIVITIES[sb.phase - 1];
    this.spots = [];
    this.active = null; // the minigame being played
    this.guide = null; // where the noticeboard's arrow points
  }

  // This phase's progress on the run: { done, best, finds, goals }
  get log() {
    const run = this.sb.g.run, all = (run.fun ??= {});
    return (all[this.phase] ??= { done: [], best: {}, finds: [], goals: 0 });
  }

  get busy() { return !!this.active; }
  get frozen() { return !!this.active && (this.active.panel || this.active.hold || this.active.lead > 0); } // the player stands still

  // ------------------------------------------------------------- placing

  // The free w x h area closest to a spot on the map (away from others).
  area(w, h, at, gap = 9) {
    const sb = this.sb, ax = at[0] * sb.cols, ay = at[1] * sb.rows;
    let best = null, bd = Infinity;
    for (let y = 4; y < sb.rows - 2 - h; y++)
      for (let x = 3; x < sb.cols - 2 - w; x++) {
        const cx = x + w / 2, cy = y + h / 2, d = Math.hypot(cx - ax, (cy - ay) * 1.3);
        if (d >= bd || !sb.free(x, y, w, h)) continue;
        if (this.spots.some((s) => Math.hypot(s.x / ST - cx, s.y / ST - cy) < gap)) continue;
        bd = d; best = [x, y];
      }
    return best || (gap > 2 ? this.area(w, h, at, gap - 2) : null);
  }

  // Before the scattered props go down: the spots, the noticeboard, the goal.
  place() {
    const sb = this.sb, start = sb.stops.start.door;
    const put = (type, at, gap) => {
      const a = this.area(4, 3, at, gap);
      if (!a) return null;
      const [tx, ty] = a;
      const s = { x: (tx + 2) * ST, y: (ty + 2.6) * ST, top: (ty + 1) * ST + FUN_PROPS[type].oy, host: [(tx + 0.5) * ST, (ty + 1.9) * ST] };
      sb.reserve(tx, ty, 4, 3);
      sb.place(type, tx + 1, ty + 1);
      this.spots.push(s);
      sb.light((tx + 2) * ST, (ty + 1) * ST, 44, 0.03);
      return s;
    };
    for (const def of this.defs) {
      const s = (def.id === 'fish' && this.shore()) || put(def.prop, def.at);
      if (s) Object.assign(s, { def });
    }
    const b = put('noticeboard', [start.x / ST / sb.cols, (start.y / ST + 3) / sb.rows], 3);
    if (b) b.board = true;
    // the goal: posts left and right, room for the ball in between
    const g = this.area(5, 5, [0.5, 0.66], 5);
    if (g) {
      const [tx, ty] = [g[0] + 1, g[1] + 1];
      sb.reserve(g[0], g[1], 5, 5);
      sb.place('goal', tx, ty);
      sb.solid[sb.idx(tx, ty)] = sb.solid[sb.idx(tx + 2, ty)] = 1;
      this.goal = { tx: tx + 1, ty };
      this.ball = { x0: (tx + 1.5) * ST, y0: (ty + 3) * ST + 4, vx: 0, vy: 0, a: 0 };
      this.resetBall();
    }
    const extras = (type, n, out) => {
      for (const at of [[0.2, 0.5], [0.8, 0.52], [0.5, 0.3], [0.36, 0.78], [0.66, 0.78]].slice(0, n)) {
        const a = this.area(3, 3, at, 8);
        if (!a) continue;
        sb.reserve(a[0], a[1], 3, 3);
        sb.place(type, a[0] + 1, a[1] + 1);
        out.push({ x: (a[0] + 1.5) * ST, y: (a[1] + 2) * ST });
      }
    };
    this.braziers = [];
    this.hatches = [];
    if (this.phase === 4) extras('coldbrazier', 5, this.braziers);
    if (this.phase === 5) extras('hatch', 3, this.hatches);
  }

  // Fishing happens on the south shore of the pond, if there's room.
  shore() {
    const sb = this.sb, pond = sb.pond;
    if (!pond) return null;
    const wet = (a, b) => sb.ground[sb.idx(a, b)] === 2, ok = (a, b) => !sb.solid[sb.idx(a, b)];
    let best = null, bd = 99;
    for (let y = pond.cy; y <= pond.cy + 4; y++)
      for (let x = pond.cx - 5; x <= pond.cx + 5; x++) {
        if (!sb.inside(x + 1, y + 1) || !sb.inside(x - 1, y)) continue;
        if (!wet(x, y - 1) || !wet(x, y - 2) || !ok(x, y) || !ok(x, y + 1) || !ok(x - 1, y + 1)) continue;
        const d = Math.abs(x - pond.cx) + Math.abs(y - pond.cy - 4);
        if (d < bd) { bd = d; best = [x, y]; }
      }
    if (!best) return null;
    const [x, y] = best;
    const s = { x: (x + 0.5) * ST, y: (y + 0.5) * ST, top: y * ST - 18, host: [(x - 0.7) * ST, (y + 1.3) * ST], water: [(x + (wet(x + 1, y - 2) ? 1.6 : 0.5)) * ST, (y - 2) * ST + 6] };
    this.spots.push(s);
    return s;
  }

  // Steps from a tile to every tile you can walk to (-1: can't).
  flow(tx, ty) {
    const sb = this.sb, out = new Int16Array(sb.cols * sb.rows).fill(-1), q = [sb.idx(tx, ty)];
    if (sb.solid[q[0]]) return out;
    out[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % sb.cols, y = (i - x) / sb.cols;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + dx, b = y + dy;
        if (!sb.inside(a, b)) continue;
        const j = sb.idx(a, b);
        if (out[j] < 0 && !sb.solid[j]) { out[j] = out[i] + 1; q.push(j); }
      }
    }
    return out;
  }

  tileOf(o) { return [Math.floor(o.x / ST), Math.floor(o.y / ST)]; }

  // Waypoints from a to b in pixels, diagonals allowed where they don't clip a corner.
  route(a, b) {
    const sb = this.sb, f = this.flow(...this.tileOf(b)), pts = [];
    let [x, y] = this.tileOf(a);
    if (f[sb.idx(x, y)] < 0) return [];
    while (f[sb.idx(x, y)] > 0 && pts.length < 400) {
      let best = null, bv = f[sb.idx(x, y)];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const u = x + dx, v = y + dy;
        if (!sb.inside(u, v)) continue;
        const d = f[sb.idx(u, v)];
        if (d < 0 || d >= bv) continue;
        if (dx && dy && (sb.solid[sb.idx(u, y)] || sb.solid[sb.idx(x, v)])) continue;
        bv = d; best = [u, v];
      }
      [x, y] = best;
      pts.push({ x: (x + 0.5) * ST, y: (y + 0.5) * ST + 2 });
    }
    return pts;
  }

  steps(a, b) { return this.flow(...this.tileOf(b))[this.sb.idx(...this.tileOf(a))]; }

  // Tiles you can reach, as [x, y] pairs that pass a test.
  reachable(test) {
    const sb = this.sb, out = [];
    for (let y = 3; y < sb.rows - 2; y++) for (let x = 2; x < sb.cols - 2; x++) if (this.reach[sb.idx(x, y)] >= 0 && test(x, y)) out.push([x, y]);
    return out;
  }

  // Once everything solid is down: tuck the keepsakes away.
  hide() {
    const sb = this.sb, rng = sb.rng;
    this.reach = this.flow(...this.tileOf(sb.stops.start.spawn));
    const nearSolid = (x, y) => [[1, 0], [-1, 0], [0, -1]].filter(([a, b]) => sb.solid[sb.idx(x + a, y + b)]).length;
    const far = (x, y, list, d) => list.every((k) => Math.hypot(k.x / ST - x, k.y / ST - y) > d);
    this.keeps = [];
    for (let i = 0; i < 3; i++) {
      let pool = [];
      for (const d of [14, 9, 4, 0]) {
        pool = this.reachable((x, y) => sb.ground[sb.idx(x, y)] === 0 && !sb.reserved[sb.idx(x, y)] && nearSolid(x, y) >= (d > 4 ? 1 : 0)
          && Math.hypot(x - sb.plaza.tx, y - sb.plaza.ty) > d && far(x, y, this.keeps, d) && far(x, y, this.spots, 4));
        if (pool.length) break;
      }
      if (!pool.length) continue;
      const [x, y] = rng.pick(pool);
      this.keeps.push({ i, x: (x + 0.5) * ST, y: (y + 0.6) * ST, ph: rng.next() * 6 });
      sb.decor[sb.idx(x, y)] = 0;
    }
  }

  spotOf(id) { return this.spots.find((s) => s.def?.id === id); }
  hostSpot(npcId) { return this.spots.find((s) => s.def?.host === npcId); }
  hostOf(def) { return this.sb.npcs.find((n) => n.id === def.host); }

  // -------------------------------------------------------------- playing

  // Coming back to the map: nothing is in progress any more.
  reset() {
    this.stop();
    this.guide = null;
    this.resetBall();
  }

  stop() {
    this.active?.close?.();
    this.active = null;
  }

  near() {
    const p = this.sb.player;
    return this.spots.find((s) => Math.abs(p.x - s.x) < 20 && Math.abs(p.y - s.y) < 15) || null;
  }

  // E next to an activity's spot (or its host).
  interact() {
    const s = this.near();
    if (!s) return false;
    if (s.board) this.boardMenu();
    else this.offer(s.def);
    return true;
  }

  who(def) {
    const n = this.hostOf(def), g = this.sb.g;
    if (!n) return { id: g.animal.id, name: g.animal.name, kind: '' };
    const key = n.portrait || `npc-${n.species}`;
    if (g.ui && !g.ui.portraits[key]) g.ui.portraits[key] = n.frames.idle.toDataURL();
    n.talking = true;
    n.flip = this.sb.player.x < n.x;
    return { id: key, name: n.name, kind: n.kind };
  }

  scoreText(def) {
    const b = this.log.best[def.id];
    return b === undefined ? '' : GAMES[def.id].best(b);
  }

  offer(def) {
    const g = this.sb.g, done = this.log.done.includes(def.id), best = this.scoreText(def), host = this.hostOf(def);
    const opts = [{ label: done ? 'Play again' : 'Play', fn: () => { g.setDialog(null); this.start(def); } }];
    if (host) opts.push({ label: 'Just talk', fn: () => this.sb.talk(host) });
    opts.push({ label: 'Not now', fn: () => g.setDialog(null) });
    sfx('select');
    g.setDialog({ who: this.who(def), title: `${def.name}${best ? ` (best: ${best})` : ''}`, text: def.intro, options: opts, sel: 0 });
  }

  start(def) {
    this.guide = null;
    const spot = this.spotOf(def.id);
    if (GAMES[def.id].fromStart) this.toStart(spot);
    this.active = new GAMES[def.id](this, def, spot);
    sfx('open');
  }

  // Races begin at the start line, also when you try again (Kris).
  toStart(spot) {
    const sb = this.sb, free = (x, y) => !sb.solid[sb.idx(x, y)];
    const open = this.reachable((x, y) => free(x - 1, y) && free(x + 1, y) && free(x, y + 1)).map(([x, y]) => ({ x: (x + 0.5) * ST, y: (y + 0.5) * ST + 2 }));
    const d = (q) => Math.hypot(q.x - spot.x, q.y - spot.y), q = open.reduce((m, k) => (d(k) < d(m) ? k : m));
    Object.assign(sb.player, q, { roll: null, moving: false });
  }

  // A minigame is over. score: what its best() compares; low: lower is better.
  finish(win, text, score, low = false) {
    const g = this.sb.g, def = this.active.def, L = this.log;
    this.stop();
    let note = '';
    if (win) {
      const old = L.best[def.id];
      if (score !== undefined && (old === undefined || (low ? score < old : score > old))) { L.best[def.id] = score; if (old !== undefined) note = ' A new best!'; }
      if (!L.done.includes(def.id)) note += this.pay(def);
      this.tell('won', { id: def.id, s: score });
    }
    sfx(win ? 'rare' : 'hurt');
    g.changed();
    g.setDialog({
      who: this.who(def), title: win ? `${def.name}: you win!` : `${def.name}: not this time`, text: text + note, speak: true, sel: win ? 1 : 0,
      options: [{ label: win ? 'Play again' : 'Try again', fn: () => { g.setDialog(null); this.start(def); } }, { label: 'Done', fn: () => g.setDialog(null) }],
    });
  }

  // First win of an activity: a little scrap and XP. All three in a phase: a Moonpetal.
  pay(def) {
    const g = this.sb.g, run = g.run, L = this.log;
    L.done.push(def.id);
    run.scrap += ACTIVITY.win;
    g.addXp(def.skill, 10);
    let s = ` You get ${ACTIVITY.win} scrap.`;
    if (this.defs.every((d) => L.done.includes(d.id))) {
      run.scrap += ACTIVITY.all;
      run.ingr.moonpetal = (run.ingr.moonpetal || 0) + 1;
      s += ` That was the last activity here, so you also get ${ACTIVITY.all} scrap and a Moonpetal.`;
    }
    return s;
  }

  // The noticeboard at camp: what there is to do, and an arrow to it.
  boardMenu() {
    const g = this.sb.g, L = this.log, a = g.animal, p = this.sb.player;
    const where = (s) => DIRS[((Math.round(Math.atan2(s.y - p.y, s.x - p.x) / (Math.PI / 4)) % 8) + 8) % 8];
    const opts = this.spots.filter((s) => s.def).map((s) => {
      const best = this.scoreText(s.def);
      return { label: `${L.done.includes(s.def.id) ? '✓ ' : ''}${s.def.name}: ${where(s)}${best ? `, best ${best}` : ''}`, fn: () => { this.guide = { x: s.x, y: s.y }; g.setDialog(null); g.log(`${s.def.name} is to the ${where(s)}. Follow the arrow.`, '#8ad0ff'); } };
    });
    if (this.ball) opts.push({ label: `Kick ${BALLS[this.phase - 1][0]} about: ${where(this.ball)}${L.goals ? `, ${L.goals} goal${L.goals === 1 ? '' : 's'}` : ''}`, fn: () => { this.guide = this.ball; g.setDialog(null); } });
    opts.push({ label: 'Close', fn: () => g.setDialog(null) });
    sfx('select');
    g.setDialog({ who: { id: a.id, name: a.name }, title: `Noticeboard (${L.done.length} of ${this.defs.length} done)`, text: `Things to do around here. Pick one and an arrow shows the way. Keepsakes found: ${L.finds.length} of ${this.keeps.length}. They glint now and then, in quiet corners.`, options: opts, sel: 0, compact: true });
  }

  // --------------------------------------------------------------- update

  update(dt) {
    const sb = this.sb, g = sb.g, p = sb.player;
    if (this.active && !g.dialog) {
      const a = this.active;
      a.t += dt;
      if (input.hit('back')) { this.stop(); g.log(`You leave ${a.def.name}.`, '#9a93a8'); sfx('select'); }
      else if (a.lead > 0) { const n = Math.ceil(a.lead / 0.5); a.lead -= dt; if (Math.ceil(a.lead / 0.5) !== n) sfx('select'); }
      else a.update(dt);
    }
    for (const s of this.spots) if (s.def && s.board !== true) { const n = this.hostOf(s.def); if (n && !n.calls) { n.calls = true; n.barks = [...s.def.call, ...(n.barks || [])]; } }
    if (this.guide && Math.hypot(this.guide.x - p.x, this.guide.y - p.y) < 30) this.guide = null;
    if (!this.active) for (const k of this.keeps) {
      if (Math.abs(k.x - p.x) > 9 || Math.abs(k.y - p.y) > 9 || this.log.finds.includes(k.i)) continue;
      this.found(k);
      this.tell('keep', { i: k.i });
    }
    if (this.ball && (!g.dialog || sb.hub)) this.updateBall(dt); // in co-op it rolls on while you talk
  }

  // A keepsake turns up (q: the teammate who found it, or you).
  found(k, q) {
    const sb = this.sb, g = sb.g, it = KEEPSAKES[this.phase - 1][k.i];
    this.log.finds.push(k.i);
    g.run.scrap += ACTIVITY.keepsake;
    g.log(`${q ? `${sb.hub.c.nameOf(q)} found keepsake` : 'Keepsake'} ${this.log.finds.length} of ${this.keeps.length}: ${it.name}. ${it.text}`, '#ffe9a8');
    sb.notes.push({ x: k.x, y: k.y - 34, text: 'KEEPSAKE FOUND', color: '#9cf0a0', t: 2.4 });
    sfx('rare');
    g.changed();
  }

  // --------------------------------------------------------------- co-op

  tell(type, data, fast) { this.sb.hub?.c.emit(type, data, fast); }

  // Everyone rolls the ball along; whoever kicked it last says where it really is.
  tellBall(fast) {
    const b = this.ball, r = (v) => Math.round(v * 10) / 10;
    b.sent = 0.1;
    if (!fast && b.live) b.k = (b.k || 0) + 1; // a new kick
    this.tell('ball', { b: [r(b.x), r(b.y), r(b.vx), r(b.vy), b.k || 0] }, fast);
  }

  // News from teammate q.
  hear(m, q) {
    const sb = this.sb, b = this.ball, c = sb.hub?.c;
    if (!c) return;
    if (m.t === 'ball') {
      if (!b || b.wait > 0.3 || !Array.isArray(m.b) || m.b.length < 4 || !m.b.slice(0, 4).every(Number.isFinite)) return;
      const k = Number.isInteger(m.b[4]) ? m.b[4] : 0, had = b.k || 0;
      if (k < had || (k === had && q.i > b.owner)) return; // older than the last kick, or both kicked at once: the lower number has it
      b.k = k;
      const v = (n) => Math.max(-400, Math.min(400, n));
      Object.assign(b, this.onMap(m.b), { vx: v(m.b[2]), vy: v(m.b[3]), wait: 0, owner: q.i, live: false });
    } else if (m.t === 'goal') {
      if (b && this.goal && !(b.wait > 0)) this.score(q);
    } else if (m.t === 'keep') {
      const k = Number.isInteger(m.i) && this.keeps?.find((o) => o.i === m.i);
      if (k && !this.log.finds.includes(k.i)) this.found(k, q);
    } else if (m.t === 'won') {
      const def = this.defs.find((d) => d.id === m.id);
      if (def) sb.g.log(`${c.nameOf(q)} won ${def.name}${Number.isFinite(m.s) && Math.abs(m.s) < 1e5 ? ` (${GAMES[def.id].best(m.s)})` : ''}.`, q.color);
    }
  }

  onMap([x, y]) { return { x: Math.max(0, Math.min(this.sb.cols * ST, x)), y: Math.max(0, Math.min(this.sb.rows * ST, y)) }; }

  // What a late joiner needs, and taking it in (no scrap for old finds).
  state() { return { finds: [...this.log.finds], goals: this.log.goals, ball: this.ball ? [this.ball.x, this.ball.y, this.ball.k || 0] : null }; }

  join(s) {
    if (!s || typeof s !== 'object') return;
    const L = this.log;
    if (Array.isArray(s.finds)) for (const k of this.keeps || []) if (s.finds.includes(k.i) && !L.finds.includes(k.i)) L.finds.push(k.i);
    if (Number.isInteger(s.goals) && s.goals > L.goals && s.goals < 1e5) L.goals = s.goals;
    if (this.ball && Array.isArray(s.ball) && s.ball.length > 1 && s.ball.slice(0, 2).every(Number.isFinite)) Object.assign(this.ball, this.onMap(s.ball), { vx: 0, vy: 0, wait: 0, k: Number.isInteger(s.ball[2]) ? s.ball[2] : 0 });
  }

  resetBall() {
    const b = this.ball;
    if (b) Object.assign(b, { x: b.x0, y: b.y0, vx: 0, vy: 0, z: 0, wait: 0, owner: undefined, live: false });
  }

  updateBall(dt) {
    const b = this.ball, sb = this.sb, p = sb.player, me = sb.hub?.c.me;
    if (b.wait > 0) { if ((b.wait -= dt) <= 0) this.resetBall(); return; }
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy * 1.2);
    b.sent = (b.sent || 0) - dt; b.fresh = (b.fresh || 0) - dt;
    if (d < 10 && (p.moving || p.roll) && !(this.active?.panel) && !sb.g.dialog) {
      const k = p.roll ? 300 : 150, n = Math.hypot(dx, dy) || 1;
      b.vx = (dx / n) * k; b.vy = (dy / n) * k;
      if (!(b.quiet > 0)) { sfx('hit'); b.quiet = 0.25; }
      if (sb.hub) {
        const mine = b.owner === me && b.live;
        b.owner = me; b.live = true; b.fresh = 0.2;
        if (!mine) this.tellBall(); // a new kick always gets through
      }
    }
    b.quiet = (b.quiet || 0) - dt;
    const v = Math.hypot(b.vx, b.vy);
    if (v < 4) {
      b.vx = b.vy = 0;
      if (sb.hub && b.live && b.owner === me) { b.live = false; this.tellBall(); } // where it came to rest
      return;
    }
    b.a += v * dt * 0.12;
    b.z = Math.abs(Math.sin(b.a)) * Math.min(5, v / 50);
    const stuckX = sb.blocked(b.x + b.vx * dt, b.y, 3, 3), stuckY = sb.blocked(b.x, b.y + b.vy * dt, 3, 3);
    if (stuckX) b.vx *= -0.7; else b.x += b.vx * dt;
    if (stuckY) b.vy *= -0.7; else if (!sb.blocked(b.x, b.y + b.vy * dt, 3, 3)) b.y += b.vy * dt;
    // squeezed into a corner by your paws: it hops back over you
    if (d < 9 && (stuckX || stuckY) && (b.pinch = (b.pinch || 0) + dt) > 0.25) { b.pinch = 0; if (!sb.blocked(p.x, p.y + 2, 3, 3)) { b.x = p.x - dx * 1.2; b.y = p.y - dy * 1.2; if (sb.blocked(b.x, b.y, 3, 3)) { b.x = p.x; b.y = p.y; } b.vx = -dx * 12; b.vy = -dy * 12; } }
    const f = Math.pow(0.25, dt);
    b.vx *= f; b.vy *= f;
    if (sb.hub && b.owner !== me) return; // their ball, their goal
    if (Math.floor(b.x / ST) === this.goal.tx && Math.floor(b.y / ST) === this.goal.ty) {
      this.score();
      this.tell('goal', {});
    } else if (sb.hub && b.sent <= 0) this.tellBall(true);
  }

  // It's in (q: the teammate who kicked it, or you).
  score(q) {
    const b = this.ball, sb = this.sb;
    if (q) { b.x = (this.goal.tx + 0.5) * ST; b.y = (this.goal.ty + 0.5) * ST; }
    this.log.goals++;
    b.wait = 1.2; b.vx = b.vy = 0;
    sb.notes.push({ x: b.x, y: b.y - 34, text: 'GOAL!', color: '#9cf0a0', t: 1.8 });
    if (this.log.goals === 1) sb.g.log(`GOAL! ${q ? sb.hub.c.nameOf(q) : 'You'} put ${BALLS[this.phase - 1][0]} in the net.`, '#9cf0a0');
    sfx('rare');
  }

  // ----------------------------------------------------------------- draw

  // Things that stand among the props and people (sorted by y with them).
  drawList(ctx, R, ox, oy) {
    const out = [], t = this.sb.t, lit = this.log.done.includes('torch');
    const b = this.ball;
    if (b) out.push({ y: b.y, f: () => {
      const [, c, hi] = BALLS[this.phase - 1], x = b.x, y = b.y - Math.round(b.z || 0), k = Math.floor(b.a * 2) % 4;
      R(b.x - 4, b.y - 1, 8, 2, 'rgba(0,0,0,0.25)');
      R(x - 3, y - 8, 6, 8, '#1a1220'); R(x - 4, y - 7, 8, 6, '#1a1220'); R(x - 2, y - 7, 4, 6, c); R(x - 3, y - 6, 6, 4, c);
      R(x - 2 + (k % 2) * 2, y - 6 + (k >> 1) * 2, 2, 2, hi);
      if (this.phase === 5) { R(x - 2, y - 5, 1, 2, '#1a1220'); R(x + 1, y - 5, 1, 2, '#1a1220'); }
    } });
    for (const q of this.braziers) if (lit && !(this.active?.def.id === 'torch')) out.push({ y: q.y + 1, f: () => flame(R, q.x, q.y - 14, t) });
    for (const k of this.keeps) if (!this.log.finds.includes(k.i)) out.push({ y: k.y, f: () => {
      // a small thing on the ground, with a slow glint
      R(k.x - 2, k.y - 2, 5, 3, '#1a1220'); R(k.x - 1, k.y - 2, 3, 2, '#d8c080');
      const s = Math.sin(t * 1.1 + k.ph);
      if (s > 0.6) { const c = `rgba(255,244,190,${((s - 0.6) * 2).toFixed(2)})`; R(k.x, k.y - 9, 1, 7, c); R(k.x - 3, k.y - 6, 7, 1, c); }
    } });
    const ts = this.spotOf('torch');
    if (ts) out.push({ y: ts.y - 8, f: () => flame(R, ts.x, ts.top + 18, t) });
    for (const e of this.active?.drawList?.(ctx, R, ox, oy) || []) out.push(e);
    return out;
  }

  // Extra pools of light for the dark phases.
  lights() {
    const out = this.active?.lights?.() || [];
    if (this.log.done.includes('torch')) for (const b of this.braziers) out.push({ x: b.x, y: b.y - 14, r: 56 });
    return out;
  }

  // Signs over the spots, the guide arrow, and the minigame on top.
  drawOver(ctx, W, H, ox, oy) {
    const sb = this.sb, g = sb.g, t = sb.t, a = this.active, p = sb.player;
    if (!a) {
      for (const s of this.spots) {
        const label = s.board ? 'NOTICEBOARD' : s.def.name.toUpperCase(), x = Math.round(s.x + ox), y = Math.round(s.top + oy - 16);
        if (x < -60 || x > W + 60 || y < 24 || y > H - 34) continue;
        drawText(ctx, label, x - textWidth(label) / 2, y, '#8ad0ff');
        if (s.def && this.log.done.includes(s.def.id)) drawText(ctx, 'WON', x - 6, y + 7, '#9cf0a0');
      }
      if (this.guide) this.arrow(ctx, p.x + ox, p.y - 10 + oy, Math.atan2(this.guide.y - p.y, this.guide.x - p.x), '#8ad0ff');
      const s = g.dialog ? null : this.near();
      if (s && !sb.nearDoor() && !sb.nearStation()) sb.bubble(ctx, s.board ? '{talk}: READ' : '{talk}: PLAY', p.x + ox, p.y + oy - 36 + Math.round(Math.sin(t * 5)), '#1a1220', '#8ad0ff');
      return;
    }
    a.draw(ctx, W, H, ox, oy);
    if (a.lead > 0) drawCentered(ctx, a.lead > 0.5 ? 'READY...' : 'GO!', W / 2, a.panel ? 96 : 70, '#ffd23f', 3);
  }

  // A small arrow circling the player, pointing at something far off.
  arrow(ctx, x, y, a, col) {
    const r = 24 + Math.round(Math.sin(this.sb.t * 4)) , c = Math.cos(a), s = Math.sin(a);
    const dot = (d, w, k) => { ctx.fillStyle = k; for (let i = -w; i <= w; i++) ctx.fillRect(Math.round(x + c * d - s * i), Math.round(y + s * d + c * i), 2, 2); };
    for (let i = 0; i < 6; i++) dot(r - 1 + i, 6 - i, '#1a1220');
    for (let i = 0; i < 5; i++) dot(r + i, 4 - i, col);
  }

  // The keys for whatever is being played (shown in the footer).
  get hint() { return this.active ? `${this.active.keys}. ESC TO STOP` : null; }
  get tally() { return `ACTIVITIES ${this.log.done.length}/${this.defs.length}  KEEPSAKES ${this.log.finds.length}/${this.keeps.length}`; }
}

export function flame(R, x, y, t) {
  const f = (n) => Math.floor(t * n + x) % 2;
  R(x - 4, y - 2 - f(5), 8, 6, '#ff6a1a'); R(x - 3, y - 5 - f(6), 6, 5, '#ffd23f'); R(x - 1, y - 6 - f(4), 2, 3, '#fff2a8');
}
