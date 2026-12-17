import assert from 'node:assert/strict';
import test from 'node:test';
import { InputError } from '../src/notebook.mjs';
import { solveRearrange } from '../src/rearrange.mjs';

const example = { pairs: [['MINT', 'IMTN']], query: 'BOOK' };

test('a new holdout can confirm a unique rule while a repeated pair only replays it', () => {
  const checked = solveRearrange({ ...example, holdout: ['ECHO', 'CEOH'] });
  assert.equal(checked.status, 'candidate');
  assert.equal(checked.ruleCount, 1);
  assert.equal(checked.value, 'OBKO');
  assert.equal(checked.flag, null);
  assert.match(checked.steps.join(' '), /independent/);
  assert.match(checked.steps.join(' '), /2, 1, 4, 3/);
  const repeated = solveRearrange({ ...example, holdout: example.pairs[0] });
  assert.match(repeated.steps.join(' '), /replay/);
  assert.doesNotMatch(repeated.steps.join(' '), /independent/);
});

test('repeated tiles can hide distinct orders with different predictions', () => {
  const puzzle = { pairs: [['AA0', '0AA']], query: ' aZ' };
  const result = solveRearrange(puzzle);
  assert.equal(result.status, 'uncertain');
  assert.equal(result.flag, null);
  assert.equal(result.value, null);
  assert.equal(result.ruleCount, 2);
  const text = result.steps.join(' ');
  assert.match(text, /"Z a"/);
  assert.match(text, /"Za "/);
  assert.match(text, /"ABC"/);
  const narrowed = solveRearrange({ ...puzzle, holdout: ['ABC', 'CBA'] });
  assert.equal(narrowed.value, 'Za ');
  assert.equal(narrowed.ruleCount, 1);
  assert.match(narrowed.steps.join(' '), /narrow/);
  assert.doesNotMatch(narrowed.steps.join(' '), /independent/);
});

test('several orders can predict the same exact string including zeroes, case and spaces', () => {
  const result = solveRearrange({ pairs: [['aaBCD', 'CaBDa']], query: '  a0Z' });
  assert.equal(result.status, 'candidate');
  assert.equal(result.value, '0 aZ ');
  assert.equal(result.ruleCount, 2);
  assert.match(result.steps.join(' '), /ambiguous/);
  const worst = solveRearrange({ pairs: [['AAAAAAAA', 'AAAAAAAA']], query: '00000000' });
  assert.equal(worst.ruleCount, 40320);
  assert.equal(worst.value, '00000000');
});

test('impossible symbol counts, incompatible orders and conflicting holdouts are contradictory', () => {
  for (const patch of [
    { pairs: [['MINT', 'IITT']] },
    { pairs: [...example.pairs, ['ECHO', 'ECHO']] },
    { holdout: ['MINT', 'MINT'] },
    { holdout: ['ECHO', 'ECHO'] },
  ]) {
    const result = solveRearrange({ ...example, ...patch });
    assert.equal(result.status, 'contradictory');
    assert.equal(result.ruleCount, 0);
    assert.equal(result.value, null);
    assert.equal(result.flag, null);
  }
});

test('malformed requests fail without echoing data and the bounds are inclusive', () => {
  assert.equal(solveRearrange({ pairs: Array(10).fill(['~', '~']), query: ' ' }).value, ' ');
  for (const invalid of [
    null, [], {}, { ...example, extra: 'value' }, { ...example, query: '' },
    { ...example, query: '123456789' }, { ...example, query: 1234 }, { ...example, query: 'ñABC' },
    { ...example, pairs: [] }, { ...example, pairs: Array(11).fill(example.pairs[0]) },
    { ...example, pairs: [null] }, { ...example, pairs: [['MINT', 'MI']] },
    { ...example, holdout: ['MINT', 'IMT\n'] }, { ...example, holdout: ['MINT', 'IMTN', 'bad'] },
    { ...example, holdout: null },
  ]) {
    assert.throws(() => solveRearrange(invalid), e => e instanceof InputError && !e.message.includes('MINT'));
  }
});
