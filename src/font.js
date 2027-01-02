// A 3x5 pixel font. Each glyph is 5 rows; each row is a digit whose bits are
// the three columns (4 = left, 2 = middle, 1 = right).
import { keyText } from './keys.js';

const G = {
  A: '75755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755',
  I: '72227', J: '11157', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '75744',
  Q: '75571', R: '75655', S: '74717', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
  Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '71747', 3: '71317', 4: '55711', 5: '74717',
  6: '74757', 7: '71122', 8: '75757', 9: '75717', '.': '00002', ',': '00024', '!': '22202',
  '?': '71302', ':': '02020', '-': '00700', '+': '02720', '/': '11244', "'": '22000', '(': '12221',
  ')': '42224', '>': '42124', '<': '12421', '%': '51245', '*': '05250', '=': '07070', '|': '22222',
};

export const textWidth = (s, scale = 1) => keyText(s).length * 4 * scale - scale;

export function drawText(ctx, str, x, y, color = '#fff', scale = 1, shadow = '#140c1c') {
  const s = keyText(str).toUpperCase();
  if (shadow) drawRaw(ctx, s, x + scale, y + scale, shadow, scale);
  drawRaw(ctx, s, x, y, color, scale);
}

function drawRaw(ctx, s, x, y, color, scale) {
  ctx.fillStyle = color;
  x = Math.round(x);
  y = Math.round(y);
  for (let i = 0; i < s.length; i++) {
    const g = G[s[i]];
    if (!g) continue;
    for (let r = 0; r < 5; r++) {
      const bits = +g[r];
      if (bits & 4) ctx.fillRect(x + i * 4 * scale, y + r * scale, scale, scale);
      if (bits & 2) ctx.fillRect(x + (i * 4 + 1) * scale, y + r * scale, scale, scale);
      if (bits & 1) ctx.fillRect(x + (i * 4 + 2) * scale, y + r * scale, scale, scale);
    }
  }
}

export function drawCentered(ctx, str, cx, y, color, scale = 1, shadow) {
  drawText(ctx, str, cx - textWidth(String(str), scale) / 2, y, color, scale, shadow);
}

// Word-wraps text to a pixel width; returns lines.
export function wrap(str, width, scale = 1) {
  const max = Math.floor((width + scale) / (4 * scale));
  const out = [];
  let line = '';
  for (const w of keyText(str).split(' ')) {
    if ((line + ' ' + w).trim().length > max) {
      out.push(line);
      line = w;
    } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}
