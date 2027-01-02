import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_IDS, SCHEMES, LABELS, EXTRA, usable, valid, bind, setScheme, schemeId, keyOf, actionOf, keyText } from '../src/keys.js';

test('every control scheme gives each action its own usable key', () => {
  for (const [id, s] of Object.entries(SCHEMES)) {
    assert.ok(valid(s.keys), id);
    assert.deepEqual(Object.keys(s.keys).sort(), [...ACTION_IDS].sort(), id);
  }
  for (const a of Object.values(EXTRA)) assert.ok(LABELS[a]);
  for (const c of ['Enter', 'Escape', 'Tab', 'F5', 'ControlLeft', 'constructor']) assert.ok(!usable(c), c);
});

test('taking a used key trades places, and broken sets are refused', () => {
  setScheme('classic');
  assert.equal(bind('talk', 'KeyC'), 'dig');
  assert.equal(schemeId(), 'custom');
  assert.equal(keyOf('dig'), 'KeyE');
  assert.equal(actionOf('KeyC'), 'talk');
  assert.equal(bind('dig', 'KeyQ'), null); // was only a second key for digging
  assert.equal(actionOf('KeyE'), undefined);
  assert.equal(bind('talk', 'Enter'), null);
  assert.equal(keyText('{talk} {move} {brews} {nope}'), 'C WASD 1-4 {nope}');
  setScheme('arrows');
  assert.equal(keyText('{move} {aim}'), 'arrows WASD');
  setScheme('classic');
  assert.equal(SCHEMES.classic.keys.talk, 'KeyE');
  assert.ok(!valid({ ...SCHEMES.classic.keys, talk: 'KeyC' }) && !valid({}) && !valid(null));
});
