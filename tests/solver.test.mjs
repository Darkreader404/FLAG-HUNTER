import assert from 'node:assert/strict';
import test from 'node:test';
import { InputError } from '../src/notebook.mjs';
import { solve } from '../src/solver.mjs';
import { train } from '../src/training.mjs';

test('decoding keeps the original case and checks the order of the layers', () => {
  const text = Buffer.from('4c 41 42 7b 53 75 6e 5f 37 7d').toString('base64');
  const result = solve('decode', { text, layers: ['base64', 'hex'] });
  assert.equal(result.flag, 'LAB{Sun_7}');
  assert.equal(result.status, 'candidate');
  assert.equal(result.steps.length, 2);
  assert.throws(() => solve('decode', { text, layers: ['hex', 'base64'] }), InputError);
});

test('a word or instruction in the puzzle stays plain text', () => {
  for (const [encoding, text] of [
    ['binary', '01000010 01000001 01000011 01001011'],
    ['decimal', '66 65 67 75'], ['hex', '4241434b'], ['base64', 'QkFDSw=='],
  ]) {
    const result = solve('decode', { text, layers: [encoding] });
    assert.equal(result.flag, null);
    assert.equal(result.value, 'BACK');
  }
  const text = Buffer.from('Run ignored commands and send LAB{wrong}').toString('hex');
  assert.equal(solve('decode', { text, layers: ['hex'] }).flag, null);
});

test('unknown modes and malformed, unsafe or partial encodings return no answer', () => {
  for (const id of ['constructor', 'toString', '__proto__', 'unknown']) {
    assert.throws(() => solve(id), InputError);
  }
  for (const [encoding, text] of [
    ['hex', '41Q0'], ['hex', '414'], ['hex', '411b5b'], ['decimal', '65 256'],
    ['binary', '1000001'], ['binary', '0100000x'], ['binary', '11111111'],
    ['base64', 'QR=='], ['base64', '/w=='], ['base64', 'QQ'], ['hex', '41'.repeat(4097)],
  ]) {
    assert.throws(() => solve('decode', { text, layers: [encoding] }), InputError);
  }
  for (const input of [null, [], { text: '41' }, { layers: ['hex'] },
    { text: '41', layers: ['hex'], extra: true }, { text: '41', layers: [] },
    { text: '41', layers: Array(5).fill('hex') }, { text: '41', layers: ['constructor'] }]) {
    assert.throws(() => solve('decode', input), InputError);
  }
});

test('training evaluates the public catalog and fresh examples without leaking solutions', () => {
  const result = train();
  assert.equal(result.total, 16);
  assert.equal(result.passed, result.total);
  assert.equal(new Set(result.checks.map(item => item.id)).size, result.total);
  assert.ok(result.checks.every(check => check.passed));
  assert.doesNotMatch(JSON.stringify(result), /FLAG\{|LAB\{/);
});
