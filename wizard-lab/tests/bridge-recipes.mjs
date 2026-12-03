import test from 'node:test';
import assert from 'node:assert/strict';
import { circuitLead, nextBridgeLead } from '../atelier/bridge-recipes.js';

test('a replay suggests the other order of a recipe cast in this run', () => {
  const lead = (spellChain, usedChains, practiceLead) =>
    nextBridgeLead({spellChain, progress: {usedChains}}, practiceLead);
  const ice = ['ice','lightning'], arc = ['lightning','ice'];
  assert.equal(lead(ice, [ice,arc]), 'lightning');
  assert.equal(lead(['wind'], [arc]), 'ice');
  assert.equal(lead(arc, [], 'lightning'), 'ice');
  assert.equal(lead(ice, []), null);
  assert.equal(circuitLead(['mirror','lightning','ice']), 'lightning');
  assert.equal(circuitLead(['ice','lightning','wind']), null);
  assert.equal(circuitLead(['ice','ice','lightning']), null);
});
