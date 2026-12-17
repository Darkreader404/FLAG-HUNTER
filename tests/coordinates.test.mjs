import assert from 'node:assert/strict';
import test from 'node:test';
import { solveCoordinates } from '../src/coordinates.mjs';
import { InputError } from '../src/notebook.mjs';

const puzzle = { latitude: '+47.3532', longitude: '-8.8974', streets: ['Grótmørk 7'] };

test('a coordinate candidate follows the example and states what remains unverified', () => {
  const result = solveCoordinates({ ...puzzle, prefix: 'orbit' });
  assert.equal(result.status, 'candidate');
  assert.equal(result.flag, 'ORBIT{GRTMRK7_38}');
  assert.match(result.steps.join(' '), /38\.4558/);
  assert.match(result.steps.join(' '), /unverified/);
});

test('signed decimal addition is exact before truncation, including near a boundary', () => {
  for (const [latitude, longitude, number] of [
    ['2.999999999999999999', '-1', 1], ['-1.25', '-0.74', -1],
    ['-0.1', '+0.09', 0], ['+90', '180', 270], ['-90', '-180', -270],
  ]) {
    const result = solveCoordinates({ latitude, longitude, streets: ['Pine'] });
    assert.equal(result.flag, `FLAG{PINE_${number}}`);
  }
});

test('equivalent labels agree but conflicting or previously rejected flags are withheld', () => {
  const streets = ['Gro\u0301tmørk 7', 'GRT-MRK 7'];
  const flag = 'FLAG{GRTMRK7_38}';
  assert.equal(solveCoordinates({ ...puzzle, streets }).flag, flag);
  for (const patch of [
    { rejected: [flag.toLowerCase()] },
    { streets: [...streets, 'Dock'] },
    { streets: [...streets, 'Dock'], rejected: [flag] },
  ]) {
    const result = solveCoordinates({ ...puzzle, ...patch });
    assert.equal(result.status, 'uncertain');
    assert.equal(result.flag, null);
    assert.doesNotMatch(result.steps.join(' '), /FLAG\{/);
  }
});

test('invalid coordinate requests are rejected without disclosing the input', () => {
  for (const patch of [
    { latitude: 0 }, { latitude: '90.000000000000000001' }, { longitude: '-181' },
    { latitude: '1e1' }, { longitude: '1.' }, { latitude: '-0.1234567890123456789' },
    { streets: [] }, { streets: 'Oak' }, { streets: ['Cedar', 'Cedar'] }, { streets: [null] },
    { streets: ['ø'] }, { streets: ['Cedar\nLane'] }, { streets: ['Cedar\u202e'] },
    { rejected: 'FLAG{CEDAR_38}' }, { rejected: [23] }, { rejected: ['Cedar'] },
    { prefix: 'Cedar{' }, { prefix: ['Cedar'] }, { extra: 'Cedar' },
  ]) {
    assert.throws(() => solveCoordinates({ ...puzzle, ...patch }),
      error => error instanceof InputError && !error.message.includes('Cedar'));
  }
});
