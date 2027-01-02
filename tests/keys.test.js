import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_IDS, SCHEMES, LABELS, EXTRA, usable, valid, bind, setScheme, schemeId, keyOf, actionOf, keyText, split, labels } from '../src/keys.js';

test('every control scheme gives each action its own usable key', () => {
  for (const [id, s] of Object.entries(SCHEMES)) {
    assert.ok(valid(s.keys), id);
    assert.deepEqual(Object.keys(s.keys).filter((a) => a !== 'leap').sort(), [...ACTION_IDS].sort(), id);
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

test('Space can jump and climb while W only climbs', () => {
  setScheme('classic');
  assert.ok(!split());
  assert.equal(keyText('{jump}, {climb}'), 'W, W');
  assert.equal(bind('up', 'Space'), 'dodge');
  assert.ok(split());
  assert.deepEqual([keyOf('leap'), keyOf('up'), keyOf('dodge'), actionOf('Space'), actionOf('KeyW')], ['Space', 'KeyW', 'KeyQ', 'leap', 'up']);
  assert.equal(keyText('{jump}, {climb}, {move}'), 'Space, Space or W, WASD');
  assert.equal(labels().leap, 'Jump, climb up');
  assert.equal(bind('talk', 'Space'), 'leap'); // trading works for the jump key too
  assert.equal(keyOf('leap'), 'KeyE');
  bind('leap', 'Space');
  assert.equal(bind('leap', 'KeyW'), 'dodge'); // back together
  assert.ok(!split());
  assert.deepEqual([keyOf('up'), keyOf('dodge'), actionOf('Space')], ['KeyW', 'Space', 'dodge']);
  for (const id of ['arrows', 'left']) {
    setScheme(id);
    bind('up', 'Space');
    assert.equal(keyOf('up'), SCHEMES[id].keys.up);
    assert.ok(usable(keyOf('dodge')) && actionOf(keyOf('dodge')) === 'dodge');
  }
  setScheme('space');
  assert.ok(split());
  setScheme('classic');
});
