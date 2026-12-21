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
  // Skills: a shield in four quarters, one per kind of skill: gun (Attack),
  // drill (Engineering), potion (Arcana) and sword (Defense)
  skills(R) {
    const rim = '#ffd23f', blue = '#2a58c0'; // a blue shield (Kris)
    // shield body: square top, tapering to a point
    const rows = [[0, 14], [0, 14], [0, 14], [0, 14], [0, 14], [0, 14], [0, 14], [0, 14], [0, 14], [1, 12], [2, 10], [3, 8], [5, 4], [6, 2]];
    rows.forEach(([x, w], y) => {
      R(x, y, w, 1, blue);
    });
    R(6, 0, 2, 14, rim); R(0, 6, 14, 1, rim); // the cross between the quarters
    // gun (top left): a pistol pointing right
    R(1, 1, 4, 1, '#d8dce6'); R(1, 2, 4, 1, '#8d96a8'); R(1, 3, 2, 2, '#4a4f5a'); R(3, 3, 1, 1, '#8d96a8');
    // drill (top right): orange body, steel chuck and a twisted bit pointing down
    R(9, 0, 4, 2, '#ffb030'); R(9, 0, 4, 1, '#ffd070'); R(10, 2, 2, 1, '#4a4f5a');
    R(10, 3, 2, 1, '#d8dce6'); R(10, 4, 2, 1, '#8d96a8'); R(10, 5, 1, 1, '#d8dce6');
    // potion (bottom left): green flask with a cork
    R(3, 7, 1, 1, '#c98d4b'); R(3, 8, 1, 1, '#f4ecd8'); R(2, 9, 3, 2, '#5fd36a'); R(2, 9, 1, 1, '#c8ffc8'); R(3, 11, 1, 1, '#3a9a46');
    // sword (bottom right): blade slanting up and right, guard, grip and pommel
    R(13, 7, 1, 1, '#ffffff'); R(12, 8, 1, 1, '#d8dce6'); R(11, 9, 1, 1, '#d8dce6');
    R(10, 9, 1, 1, '#6d7482'); R(11, 10, 1, 1, '#6d7482'); R(10, 10, 1, 1, '#7a4a20'); R(9, 11, 1, 1, '#c08018');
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
