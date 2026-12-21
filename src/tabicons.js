// Icons for the side-panel tabs (Pack, Gear, Skills, Options). Each is 16x16
// with a dark outline (the art sits in 1..14; the 12px ones are centred), shown at 2x above the tab name.
import { makeCanvas, painter, outline } from './art.js';

const ICONS = {
  // Pack: a brown backpack with a flap, buckle and side pocket
  inventory(R) {
    R(4, 0, 4, 1, '#7a4a20'); R(3, 1, 1, 2, '#7a4a20'); R(8, 1, 1, 2, '#7a4a20'); // carry loop
    R(1, 3, 10, 9, '#a8682c'); R(2, 12, 8, 1, '#7a4a20'); // body
    R(1, 3, 10, 4, '#c98d4b'); R(1, 7, 10, 1, '#7a4a20'); // flap
    R(5, 6, 2, 3, '#ffd23f'); R(5, 7, 2, 1, '#8a6a10'); // buckle
    R(3, 9, 6, 2, '#8a5424'); R(3, 9, 6, 1, '#b87a3c'); // front pocket
    R(2, 4, 1, 1, '#e8b070');
  },
  // Gear: an olive trooper helmet with a strap
  equipment(R) {
    R(4, 1, 4, 1, '#8fa05a'); R(2, 2, 8, 1, '#8fa05a'); R(1, 3, 10, 4, '#6f7e44');
    R(3, 2, 3, 2, '#b8c878'); R(2, 4, 1, 2, '#a4b46a'); // shine
    R(0, 7, 12, 2, '#46542a'); R(0, 7, 12, 1, '#5f6e3a'); // brim
    R(2, 9, 1, 2, '#3a3424'); R(9, 9, 1, 2, '#3a3424'); R(3, 11, 6, 1, '#3a3424'); // chin strap
    R(5, 4, 2, 2, '#c8b98a'); // badge
  },
  // Skills: a calculator in rainbow bands, to match Sergeant Sprinkles's fatigues (Kris)
  skills(R) {
    const RB = ['#e8403a', '#f08a2a', '#f2d23a', '#4ab84a', '#3a8ae0', '#8a4ac8'];
    for (let y = 0; y < 14; y++) R(1, y, 12, 1, RB[Math.min(5, Math.floor((y * 6) / 14))]); // case
    R(2, 1, 10, 3, '#1f3a2a'); R(5, 2, 6, 1, '#7dff9a'); // screen
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) R(2 + k * 3, 5 + r * 3, 2, 2, '#ffffff'); // keys
    R(11, 5, 1, 5, '#ffffff'); R(11, 11, 1, 2, '#ffffff'); // + and = keys
  },
  // Options: a steel cog
  settings(R, D) {
    const s = '#a4acbd', d = '#6d7482';
    R(5, 0, 2, 2, s); R(5, 10, 2, 2, s); R(0, 5, 2, 2, s); R(10, 5, 2, 2, s); // straight teeth
    R(1, 1, 2, 2, s); R(9, 1, 2, 2, s); R(1, 9, 2, 2, s); R(9, 9, 2, 2, s); // diagonal teeth
    D(6, 6, 4, s); R(3, 3, 2, 1, '#d8dce6'); R(3, 4, 1, 1, '#d8dce6');
    D(6, 6, 1, d); R(5, 5, 2, 2, '#1a1220'); // hub
    R(7, 9, 2, 1, d); R(9, 7, 1, 2, d);
  },
};

// tab id -> 16x16 canvas
export function drawTabIcons() {
  const out = {};
  for (const [id, fn] of Object.entries(ICONS)) {
    const [c, x] = makeCanvas(16, 16);
    const { R, D } = painter(x);
    x.save();
    x.translate(id === 'skills' ? 1 : 2, id === 'skills' ? 1 : 2);
    fn(R, D);
    x.restore();
    outline(c, x);
    out[id] = c;
  }
  return out;
}
