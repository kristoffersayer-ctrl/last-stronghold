// Small icons for the six skills (Skills tab tiles), 12x12 each:
// crosshair, shield, boot, drill, eye, potion.
import { makeCanvas, painter } from './art.js';

const ICONS = {
  attack(R) {
    const c = '#ff6b5a', l = '#ffd0c8';
    R(3, 0, 4, 1, c); R(3, 9, 4, 1, c); R(0, 3, 1, 4, c); R(9, 3, 1, 4, c);
    R(1, 1, 2, 2, c); R(7, 1, 2, 2, c); R(1, 7, 2, 2, c); R(7, 7, 2, 2, c);
    R(4, 1, 2, 3, l); R(4, 6, 2, 3, l); R(1, 4, 3, 2, l); R(6, 4, 3, 2, l); R(4, 4, 2, 2, '#ffffff');
  },
  defense(R) {
    R(0, 0, 10, 6, '#2a58c0'); R(1, 6, 8, 2, '#2a58c0'); R(3, 8, 4, 1, '#2a58c0'); R(4, 9, 2, 1, '#2a58c0');
    R(4, 0, 2, 9, '#ffd23f'); R(0, 3, 10, 1, '#ffd23f'); R(1, 1, 2, 1, '#8fb4ff');
  },
  agility(R) {
    R(2, 0, 4, 6, '#4ab84a'); R(2, 6, 7, 3, '#4ab84a'); R(2, 9, 8, 1, '#2a6a2a'); R(3, 1, 2, 1, '#9cf0a0');
    R(0, 2, 1, 1, '#9cf0a0'); R(0, 4, 1, 1, '#9cf0a0'); R(7, 2, 3, 1, '#ffffff'); R(8, 4, 2, 1, '#ffffff');
  },
  engineering(R) {
    R(1, 0, 6, 3, '#ffb030'); R(1, 0, 6, 1, '#ffd070'); R(2, 3, 3, 4, '#c07a10');
    R(7, 1, 2, 1, '#6d7482'); R(9, 1, 1, 1, '#d8dce6'); R(1, 7, 5, 3, '#4a4f5a');
  },
  stealth(R) {
    R(0, 4, 10, 2, '#c46bff'); R(1, 3, 8, 1, '#c46bff'); R(1, 6, 8, 1, '#c46bff'); R(3, 2, 4, 1, '#8a4ac8'); R(3, 7, 4, 1, '#8a4ac8');
    R(3, 3, 4, 4, '#f4ecd8'); R(4, 4, 2, 2, '#1a1220'); R(4, 4, 1, 1, '#ffffff');
  },
  arcana(R) {
    R(4, 0, 2, 1, '#c98d4b'); R(4, 1, 2, 2, '#d8f4f0'); R(2, 3, 6, 1, '#5ad2c0'); R(1, 4, 8, 5, '#5ad2c0');
    R(2, 9, 6, 1, '#2a8a7a'); R(2, 5, 2, 2, '#c8fff4'); R(6, 7, 1, 1, '#c8fff4');
  },
};

// skill id -> 12x12 canvas
export function drawSkillIcons() {
  const out = {};
  for (const [id, fn] of Object.entries(ICONS)) {
    const [c, x] = makeCanvas(12, 12);
    x.translate(1, 1);
    fn(painter(x).R);
    out[id] = c;
  }
  return out;
}

// Pack-grid icons for supplies with no sprite of their own: scrap cog, dirt clod, FMJ round, blueprint, hookshot.
const SUPPLY = {
  scrap(R) {
    R(3, 1, 4, 8, '#c9ced8'); R(1, 3, 8, 4, '#c9ced8'); R(2, 2, 6, 6, '#c9ced8'); // cog body
    R(4, 0, 2, 1, '#c9ced8'); R(4, 9, 2, 1, '#c9ced8'); R(0, 4, 1, 2, '#c9ced8'); R(9, 4, 1, 2, '#c9ced8'); // teeth
    R(3, 3, 4, 4, '#8d96a8'); R(4, 4, 2, 2, '#2b2e36'); R(3, 2, 3, 1, '#f2f4f8');
  },
  dirt(R) {
    R(2, 2, 6, 1, '#b07a48'); R(1, 3, 8, 5, '#8a5a30'); R(2, 8, 6, 1, '#6a4020');
    R(2, 3, 2, 1, '#c8925a'); R(5, 5, 1, 1, '#5a3418'); R(3, 6, 1, 1, '#5a3418'); R(7, 4, 1, 1, '#6a4020');
  },
  fmj(R) {
    R(4, 0, 2, 1, '#d8dce6'); R(3, 1, 4, 2, '#d8dce6'); R(3, 1, 1, 2, '#ffffff'); // steel jacket tip
    R(3, 3, 4, 5, '#ffd23f'); R(3, 3, 1, 5, '#fff2a0'); R(3, 8, 4, 2, '#b08020');
  },
  hookshot(R) {
    R(5, 1, 3, 1, '#f2f4f8'); R(8, 2, 1, 3, '#f2f4f8'); R(5, 2, 1, 1, '#c9ced8'); R(7, 5, 1, 1, '#c9ced8'); // claw
    R(6, 3, 1, 1, '#c9ced8'); R(5, 4, 1, 1, '#8d96a8'); R(4, 5, 1, 1, '#c9ced8'); // chain
    R(1, 6, 4, 2, '#8a5a30'); R(1, 6, 4, 1, '#b07a48'); R(1, 8, 2, 2, '#6a4020'); // grip
  },
  blueprint(R) {
    R(0, 1, 9, 8, '#3a8ae0'); R(0, 1, 9, 1, '#7fc0ff'); R(9, 2, 1, 7, '#2a58c0');
    R(2, 3, 5, 1, '#d8ecff'); R(2, 5, 3, 1, '#d8ecff'); R(5, 5, 1, 2, '#d8ecff'); R(2, 7, 4, 1, '#d8ecff');
  },
};

export function drawSupplyIcons() {
  const out = {};
  for (const [id, fn] of Object.entries(SUPPLY)) {
    const [c, x] = makeCanvas(12, 12);
    x.translate(1, 1);
    fn(painter(x).R);
    out[id] = c;
  }
  return out;
}
