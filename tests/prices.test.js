import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOP, HOSTAGE_TRADE, EXTENDED_MAG, RANSOM, ACTIVITY } from '../src/prices.js';

test('every price is a whole number above zero', () => {
  for (const [group, table] of Object.entries({ SHOP, HOSTAGE_TRADE, EXTENDED_MAG, RANSOM, ACTIVITY }))
    for (const [k, v] of Object.entries(table)) assert.ok(Number.isInteger(v) && v >= 0 && (k === 'perLevel' || v > 0), `${group}.${k} = ${v}`);
});
