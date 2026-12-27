import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  createInitialVillage,
  giveGiftAction,
  marryPairAction,
  divorcePairAction,
  triggerSpouseDeathAction,
  advanceDayAction,
  resolveDeterministicElection,
  runAutomatedSpecTests,
  executeCommand,
} from './relationshipEngine';

test('all 9 automated specification GameTests pass', () => {
  const results = runAutomatedSpecTests(DEFAULT_CONFIG);
  assert.equal(results.length, 9);
  for (const r of results) {
    assert.equal(r.passed, true, `Failed ${r.id}: ${r.name} (${r.detail})`);
  }
});

test('inbreeding check blocks gifting between relatives', () => {
  const state = createInitialVillage();
  const s = state;
  // Make Elena single to test relative check against Pip
  const modified = {
    ...s,
    villagers: s.villagers.map((v) =>
      v.uuid === 'v-01-elena' ? { ...v, state: 'SINGLE' as const, spouseUuid: null, relativeUuids: ['v-04-julian'] } :
      v.uuid === 'v-04-julian' ? { ...v, state: 'SINGLE' as const, courtingUuid: null, relativeUuids: ['v-01-elena'] } : v
    ),
  };
  const res = giveGiftAction(modified, 'v-01-elena', 'v-04-julian', 'minecraft:poppy', DEFAULT_CONFIG);
  assert.equal(res.ok, false);
  assert.match(res.message, /inbreeding/i);
});

test('divorce removes spousal edge while preserving child parent references', () => {
  const res = divorcePairAction(createInitialVillage(), 'v-01-elena', 'v-02-marcus', 'Compatibility', DEFAULT_CONFIG);
  assert.equal(res.ok, true);
  const elena = res.state.villagers.find((v) => v.uuid === 'v-01-elena')!;
  const marcus = res.state.villagers.find((v) => v.uuid === 'v-02-marcus')!;
  const pip = res.state.villagers.find((v) => v.uuid === 'v-09-pip')!;
  assert.equal(elena.spouseUuid, null);
  assert.equal(marcus.spouseUuid, null);
  assert.deepEqual(pip.relativeUuids.sort(), ['v-01-elena', 'v-02-marcus']);
});

test('command runner parses /vrelations commands', () => {
  const state = createInitialVillage();
  const info = executeCommand(state, '/vrelations info Elena', DEFAULT_CONFIG);
  assert.equal(info.ok, true);
  assert.match(info.output, /State=MARRIED/);

  const married = marryPairAction(state, 'v-03-clara', 'v-04-julian', 'diamond', DEFAULT_CONFIG).state;
  const check = executeCommand(married, '/vrelations info Clara', DEFAULT_CONFIG);
  assert.match(check.output, /State=MARRIED/);

  const widowed = triggerSpouseDeathAction(married, 'v-03-clara', DEFAULT_CONFIG).state;
  const recovered = advanceDayAction(widowed, DEFAULT_CONFIG);
  assert.equal(recovered.villagers.find((v) => v.uuid === 'v-03-clara')!.state, 'SINGLE');

  const election = resolveDeterministicElection(state, DEFAULT_CONFIG);
  assert.equal(election.winnerUuid, 'v-01-elena');
});
