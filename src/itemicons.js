// Icons for the golden-chest Items (src/items.js), one per Item, drawn from
// its name. Each is 14x14 with a dark outline (the art sits in 1..12).
import { makeCanvas, painter, outline } from './art.js';

const ICONS = {
  // Cheetah Paws: a golden paw print with cheetah spots
  cheetah(R, D) {
    D(6, 8, 3, '#ffd23f'); R(4, 11, 5, 1, '#ffd23f');
    D(1, 4, 1, '#ffd23f'); D(4, 1, 1, '#ffd23f'); D(8, 1, 1, '#ffd23f'); D(11, 4, 1, '#ffd23f');
    R(5, 7, 1, 1, '#5a3a14'); R(7, 9, 1, 1, '#5a3a14'); R(4, 1, 1, 1, '#5a3a14'); R(11, 4, 1, 1, '#5a3a14');
  },
  // Tortoise Shell: a domed green shell with plates
  tortoise(R) {
    R(4, 3, 5, 1, '#8fa05a'); R(2, 4, 9, 2, '#8fa05a'); R(1, 6, 11, 3, '#8fa05a'); R(1, 9, 11, 1, '#5a6a32');
    R(5, 4, 3, 3, '#b8c878'); R(2, 7, 2, 1, '#b8c878'); R(9, 7, 2, 1, '#b8c878');
    R(4, 7, 1, 2, '#46542a'); R(8, 7, 1, 2, '#46542a'); R(5, 7, 3, 1, '#46542a');
    R(0, 7, 1, 2, '#c8b870'); R(12, 6, 1, 2, '#c8b870'); R(3, 10, 2, 1, '#c8b870'); R(8, 10, 2, 1, '#c8b870');
  },
  // Hawk Eye: a fierce golden eye under a feathered brow
  hawk(R) {
    R(1, 3, 11, 2, '#7a5430'); R(0, 2, 4, 1, '#7a5430'); R(9, 2, 3, 1, '#c9a060');
    R(2, 5, 9, 4, '#f4ecd8'); R(1, 6, 1, 2, '#f4ecd8'); R(11, 6, 1, 2, '#f4ecd8');
    R(4, 5, 5, 4, '#ffb030'); R(5, 6, 3, 2, '#1a1220'); R(5, 6, 1, 1, '#ffffff');
    R(2, 9, 9, 1, '#c9a060');
  },
  // Snail Slime: a spiral shell trailing slime
  snail(R, D) {
    D(7, 5, 4, '#c98d4b'); D(7, 5, 2, '#e8b070'); R(7, 5, 1, 1, '#7a4a20'); R(6, 4, 2, 1, '#7a4a20'); R(8, 5, 1, 2, '#7a4a20');
    R(1, 9, 11, 2, '#b8d870'); R(1, 7, 2, 2, '#b8d870'); R(1, 5, 1, 2, '#b8d870'); R(3, 5, 1, 2, '#b8d870');
    R(4, 11, 1, 2, '#d8f0a0'); R(9, 11, 1, 1, '#d8f0a0');
  },
  // Hummingbird Heart: a red heart with little green wings
  hummingbird(R) {
    R(0, 3, 3, 4, '#5fd3a0'); R(10, 3, 3, 4, '#5fd3a0'); R(1, 2, 1, 1, '#5fd3a0'); R(11, 2, 1, 1, '#5fd3a0');
    R(3, 3, 3, 2, '#ff4057'); R(7, 3, 3, 2, '#ff4057'); R(3, 5, 7, 2, '#ff4057'); R(4, 7, 5, 1, '#ff4057'); R(5, 8, 3, 1, '#ff4057'); R(6, 9, 1, 1, '#ff4057');
    R(4, 4, 1, 1, '#ffb0c0');
  },
  // Sloth Claw: three long hooked claws
  sloth(R) {
    R(0, 0, 4, 3, '#a08060'); R(0, 3, 3, 2, '#a08060');
    for (const [x, y] of [[3, 1], [2, 4], [1, 7]]) { R(x, y, 6, 2, '#e8dcc0'); R(x + 6, y + 1, 2, 2, '#e8dcc0'); R(x + 8, y + 2, 2, 2, '#b8a888'); R(x + 9, y + 4, 1, 1, '#b8a888'); R(x, y + 1, 6, 1, '#c8b898'); }
  },
  // Bull Horn: a big curved horn
  bull(R) {
    R(1, 10, 3, 2, '#7a5a3a'); R(2, 8, 3, 2, '#e0d0b0'); R(3, 6, 3, 2, '#e0d0b0'); R(5, 4, 3, 2, '#e0d0b0'); R(7, 3, 3, 2, '#f4ecd8');
    R(10, 2, 2, 1, '#f4ecd8'); R(11, 1, 1, 1, '#ffffff'); R(3, 9, 1, 1, '#b8a888'); R(5, 7, 1, 1, '#b8a888'); R(7, 5, 1, 1, '#b8a888');
  },
  // Mouse Whisker: a pink nose with long whiskers
  mouse(R) {
    R(4, 4, 5, 5, '#c9ced8'); R(5, 3, 3, 1, '#c9ced8'); R(5, 9, 3, 1, '#c9ced8'); R(6, 5, 2, 2, '#ff9ab0');
    R(0, 4, 4, 1, '#f4f4f8'); R(0, 7, 4, 1, '#f4f4f8'); R(9, 4, 4, 1, '#f4f4f8'); R(9, 7, 4, 1, '#f4f4f8'); R(1, 2, 3, 1, '#f4f4f8'); R(9, 10, 3, 1, '#f4f4f8');
  },
  // Frog Legs: a bent green leg with a webbed foot
  frog(R) {
    R(2, 1, 4, 3, '#6fc05a'); R(5, 3, 3, 3, '#6fc05a'); R(3, 6, 4, 3, '#6fc05a'); R(6, 8, 3, 2, '#4a9a3a');
    R(7, 10, 5, 2, '#4a9a3a'); R(8, 9, 1, 1, '#4a9a3a'); R(11, 9, 1, 1, '#4a9a3a'); R(3, 2, 2, 1, '#a8e890');
  },
  // Bat Wing: a scalloped purple wing
  bat(R) {
    R(1, 2, 11, 2, '#6a5a7a'); R(2, 4, 10, 2, '#6a5a7a'); R(3, 6, 2, 2, '#6a5a7a'); R(6, 6, 2, 3, '#6a5a7a'); R(9, 6, 3, 4, '#6a5a7a');
    R(1, 2, 11, 1, '#8a7a9a'); R(4, 3, 1, 3, '#4a3e58'); R(7, 3, 1, 4, '#4a3e58'); R(10, 3, 1, 5, '#4a3e58'); R(0, 1, 2, 1, '#4a3e58');
  },
  // Bear Hide: a brown pelt rug, four paws out
  bear(R, D) {
    R(3, 3, 7, 7, '#8a5a3a'); R(1, 2, 3, 2, '#8a5a3a'); R(9, 2, 3, 2, '#8a5a3a'); R(1, 9, 3, 2, '#8a5a3a'); R(9, 9, 3, 2, '#8a5a3a');
    D(6, 2, 2, '#8a5a3a'); R(5, 1, 1, 1, '#1a1220'); R(7, 1, 1, 1, '#1a1220'); R(5, 5, 3, 3, '#a87050'); R(6, 10, 1, 2, '#6a4024');
  },
  // Porcupine Quills: a bundle of quills with dark tips
  porcupine(R) {
    for (let i = 0; i < 5; i++) { const x = 2 + i * 2; R(x, 2 + (i % 2), 1, 9, '#e8dcc0'); R(x, 1 + (i % 2), 1, 2, '#3e2c1c'); }
    R(1, 8, 10, 2, '#8a6a4a');
  },
  // Owl Feather: a barred tan feather
  owl(R) {
    // a feather leaning to the right: quill from bottom left to top right
    for (let i = 0; i < 11; i++) R(1 + i, 11 - i, 1, 1, '#5a4028');
    for (let i = 2; i < 10; i++) { const w = i < 8 ? 2 : 1; R(1 + i - w, 11 - i - w, w, w + 1, '#c8a878'); R(2 + i, 11 - i, w, w + 1, '#c8a878'); }
    for (const i of [3, 5, 7]) { R(i - 1, 11 - i - 2, 1, 2, '#8a6a40'); R(i + 2, 11 - i, 1, 2, '#8a6a40'); }
    R(0, 11, 2, 1, '#e8d8b8');
  },
  // Beaver Teeth: two big orange front teeth
  beaver(R, D) {
    D(6, 4, 4, '#8a5a3a'); R(2, 4, 9, 3, '#8a5a3a'); R(5, 1, 3, 2, '#3a2418'); R(6, 1, 1, 1, '#6a4a3a');
    R(2, 7, 9, 1, '#4a2a14');
    R(3, 7, 3, 5, '#ff9a3e'); R(7, 7, 3, 5, '#ff9a3e'); R(3, 7, 1, 4, '#ffc070'); R(7, 7, 1, 4, '#ffc070'); R(6, 7, 1, 5, '#4a2a14');
  },
  // Chameleon Skin: a green curled tail spiral
  chameleon(R) {
    R(2, 2, 8, 2, '#5fd38a'); R(9, 3, 2, 6, '#5fd38a'); R(4, 8, 6, 2, '#5fd38a'); R(3, 5, 2, 4, '#5fd38a'); R(5, 5, 3, 1, '#5fd38a'); R(7, 6, 1, 1, '#5fd38a');
    R(0, 1, 3, 1, '#3aa86a'); R(4, 2, 1, 1, '#c8f060'); R(9, 5, 1, 1, '#ffd23f'); R(6, 9, 1, 1, '#7fd8ff');
  },
  // Ant Strength: a red ant lifting a dirt block over its head
  ant(R, D) {
    R(3, 0, 7, 4, '#8a5a30'); R(3, 0, 7, 1, '#a87040'); R(5, 4, 1, 2, '#3a1a10'); R(8, 4, 1, 2, '#3a1a10');
    D(4, 8, 1, '#b5523b'); D(7, 8, 2, '#b5523b'); D(10, 8, 1, '#b5523b');
    R(3, 10, 1, 2, '#3a1a10'); R(6, 10, 1, 2, '#3a1a10'); R(9, 10, 1, 2, '#3a1a10'); R(11, 6, 1, 1, '#1a1220');
  },
  // Rabbit's Foot: a white foot on a gold chain
  rabbit(R) {
    R(5, 0, 2, 1, '#ffd23f'); R(4, 1, 1, 2, '#ffd23f'); R(7, 1, 1, 2, '#ffd23f'); R(5, 3, 2, 1, '#c89020');
    R(4, 4, 4, 6, '#f2f4f8'); R(3, 9, 6, 2, '#f2f4f8'); R(3, 11, 2, 1, '#d8d4e0'); R(7, 11, 2, 1, '#d8d4e0'); R(5, 5, 1, 4, '#ffffff');
  },
  // Squirrel Stash: a little pile of acorns
  squirrel(R) {
    const acorn = (x, y) => { R(x, y + 2, 4, 3, '#c98d4b'); R(x + 1, y + 5, 2, 1, '#c98d4b'); R(x, y, 4, 2, '#7a4a20'); R(x + 1, y - 1, 1, 1, '#5a3010'); R(x + 1, y + 2, 1, 2, '#e8b070'); };
    acorn(1, 6); acorn(7, 6); acorn(4, 1);
  },
  // Magpie's Hoard: a nest full of shiny things
  magpie(R) {
    R(1, 8, 11, 3, '#8a6a40'); R(2, 11, 9, 1, '#6a4a2a'); R(1, 8, 11, 1, '#a88858');
    R(2, 5, 3, 3, '#ffd23f'); R(3, 6, 1, 1, '#c89020'); R(6, 3, 2, 5, '#c9ced8'); R(6, 3, 2, 1, '#e8a040'); R(9, 5, 2, 3, '#7fd8ff'); R(10, 4, 1, 1, '#ffffff');
  },
  // Lucky Koi Coin: a gold coin with an orange koi
  koi(R, D) {
    D(6, 6, 5, '#c89020'); D(6, 6, 4, '#ffd23f');
    R(4, 5, 4, 2, '#ff6a1a'); R(8, 4, 1, 1, '#ff6a1a'); R(8, 7, 1, 1, '#ff6a1a'); R(5, 5, 1, 1, '#1a1220'); R(4, 6, 1, 1, '#ffffff');
  },
  // Ninth Life: a heart with cat ears and a little 9
  cat(R) {
    R(2, 1, 2, 2, '#ff6b81'); R(9, 1, 2, 2, '#ff6b81');
    R(1, 3, 5, 2, '#ff6b81'); R(7, 3, 5, 2, '#ff6b81'); R(1, 5, 11, 2, '#ff6b81'); R(2, 7, 9, 1, '#ff6b81'); R(3, 8, 7, 1, '#ff6b81'); R(4, 9, 5, 1, '#ff6b81'); R(5, 10, 3, 1, '#ff6b81'); R(6, 11, 1, 1, '#ff6b81');
    R(5, 3, 3, 1, '#ffffff'); R(5, 4, 1, 1, '#ffffff'); R(7, 4, 1, 3, '#ffffff'); R(5, 5, 3, 1, '#ffffff'); R(5, 7, 3, 1, '#ffffff');
  },
  // Sleepy Possum: a curled-up grey possum, snoozing
  possum(R, D) {
    D(5, 8, 4, '#9a93a8'); D(5, 8, 2, '#c8c0d0'); R(8, 8, 3, 3, '#f2e8f0'); R(10, 9, 1, 1, '#ff9ab0'); R(8, 8, 2, 1, '#1a1220');
    R(1, 11, 8, 1, '#e8b0c0');
    R(9, 0, 3, 1, '#7fd8ff'); R(10, 1, 1, 1, '#7fd8ff'); R(9, 2, 3, 1, '#7fd8ff');
    R(5, 2, 2, 1, '#7fd8ff'); R(5, 3, 1, 1, '#7fd8ff'); R(5, 4, 2, 1, '#7fd8ff');
  },
  // Skunk Musk: a black and white tail behind a green stink cloud
  skunk(R, D) {
    R(1, 4, 3, 8, '#2b2e36'); R(2, 1, 3, 4, '#2b2e36'); R(2, 4, 1, 7, '#f2f2f2'); R(3, 1, 1, 3, '#f2f2f2');
    D(8, 6, 2, '#7ac850'); D(10, 9, 2, '#9ae060'); D(7, 10, 1, '#7ac850'); R(11, 3, 1, 1, '#9ae060'); R(9, 2, 1, 1, '#7ac850');
  },
};

// id -> 14x14 canvas
export function drawItemIcons() {
  const out = {};
  for (const [id, fn] of Object.entries(ICONS)) {
    const [c, x] = makeCanvas(14, 14);
    const { R, D } = painter(x);
    x.save();
    x.translate(1, 1);
    fn(R, D);
    x.restore();
    outline(c, x);
    out[id] = c;
  }
  return out;
}
