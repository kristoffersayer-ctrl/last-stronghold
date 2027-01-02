import { test } from 'node:test';
import assert from 'node:assert/strict';


const src = await import('../src/locks.js');

test('lock marks: green, yellow, red like Wordle', { skip: !src }, () => {
  const { markGuess } = src;
  assert.deepEqual(markGuess([1, 2, 3], [1, 2, 3]), [true, true, true]);
  assert.deepEqual(markGuess([3, 1, 2], [1, 2, 3]), ['near', 'near', 'near']);
  assert.deepEqual(markGuess([1, 1, 4], [1, 2, 3]), [true, false, false]); // the second 1 is used up
  assert.deepEqual(markGuess([2, 2, 5], [5, 2, 1]), [false, true, 'near']);
});

test('higher Engineering shortens the bigger locks, never under 3', { skip: !src }, () => {
  const { lockDigits } = src;
  assert.deepEqual([1, 2, 3].map((t) => lockDigits(t, 1)), [3, 4, 5]);
  assert.deepEqual([1, 2, 3].map((t) => lockDigits(t, 15)), [3, 3, 4]);
  assert.deepEqual([1, 2, 3].map((t) => lockDigits(t, 25)), [3, 3, 3]);
});
