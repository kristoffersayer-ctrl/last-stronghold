// Chest combination locks: how long each tier's code is, and how a guess is marked.
export const LOCK_DIGITS = [0, 3, 4, 5]; // numbers in a tier 1 / 2 / 3 lock
// Higher Engineering makes the bigger locks shorter (Kris): one number fewer from
// Engineering 15, two from 25, never fewer than 3.
export const LOCK_SHORTER = [[25, 2], [15, 1]];
export const lockDigits = (tier, eng) => Math.max(3, LOCK_DIGITS[tier] - (LOCK_SHORTER.find(([lv]) => eng >= lv)?.[1] || 0));
// Wordle-style marks (Kris): true = right number, right place; 'near' = the number is
// in the combination but somewhere else; false = not in it, or already used up.
export function markGuess(guess, code) {
  const mark = guess.map((g, i) => g === code[i]), left = {};
  code.forEach((c, i) => { if (!mark[i]) left[c] = (left[c] || 0) + 1; });
  return guess.map((g, i) => (mark[i] ? true : left[g] > 0 ? (left[g]--, 'near') : false));
}
