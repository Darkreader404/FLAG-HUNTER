import assert from 'node:assert/strict';
import test from 'node:test';
import { challenges, checkAnswer } from '../src/practice.mjs';

const answers = {
  postcards: 'MOON',
  turnstile: '8',
  beacon: 'TIDE',
  lamps: 'C4',
  dispatch: 'HERO',
  echoes: '28',
  lockers: 'C',
  loom: '10110',
  ferry: 'LANTERN',
  mosaic: 'D3_01010',
};

test('each puzzle has a unique ID and two hints, with no answer key in the catalog', () => {
  assert.deepEqual(challenges.map(item => item.id).sort(), Object.keys(answers).sort());
  assert.equal(challenges.reduce((total, item) => total + item.points, 0), 1000);
  for (const item of challenges) {
    assert.ok(item.title && item.topic && item.points > 0 && item.prompt.includes('FLAG{'));
    assert.equal(item.hints.length, 2);
    assert.equal(new Set(item.hints).size, 2);
    assert.ok(item.hints.every(hint => hint.length > 0));
    assert.ok(!('answer' in item || 'explanation' in item));
    assert.ok(!JSON.stringify(item).includes(`FLAG{${answers[item.id]}}`));
  }
});

for (const [id, answer] of Object.entries(answers)) {
  test(`${id} checks the full flag and explains a correct solution`, () => {
    const flag = `FLAG{${answer}}`;
    const result = checkAnswer(id, flag);
    assert.equal(result.correct, true);
    assert.ok(result.feedback.length > 30);
    assert.deepEqual(checkAnswer(id, ` \n${flag.toLowerCase()} \t`), result);
    const retry = checkAnswer(id, 'FLAG{INCORRECT}');
    assert.equal(retry.correct, false);
    assert.notEqual(retry.feedback, result.feedback);
    assert.ok(!retry.feedback.includes(flag));
    assert.equal(checkAnswer(id, answer).correct, false);
  });
}

test('unknown puzzles and malformed flags never pass', () => {
  for (const id of [undefined, 'constructor', '__proto__', 'missing']) {
    assert.equal(checkAnswer(id, 'FLAG{MOON}').correct, false);
  }
  for (const invalid of [undefined, 8, null, [], {}, '', 'FLAG{}', 'FLAG{ MOON }', 'FLAG{MOON}!', 'FLAG{8}']) {
    assert.equal(checkAnswer('postcards', invalid).correct, false);
  }
});

test('exactly one placement satisfies the locker clues', () => {
  const placements = ['A', 'B', 'C', 'D'].filter(locker => {
    const labels = [locker === 'B', locker !== 'C', locker === 'A' || locker === 'D', locker === 'C'];
    return labels.filter(Boolean).length === 1;
  });
  assert.deepEqual(placements, [answers.lockers]);
});

test('the ferry has just one complete route', () => {
  const crossings = ['BER', 'CBE', 'DCT', 'ABL', 'EFN', 'CDN', 'BCA'];
  function routes(pier, remaining) {
    if (!remaining.length) return [''];
    return remaining.filter(edge => edge[0] === pier).flatMap(edge =>
      routes(edge[1], remaining.filter(other => other !== edge)).map(word => edge[2] + word));
  }
  assert.deepEqual(routes('A', crossings), [answers.ferry]);
});

test('exactly one single tile repair restores even parity', () => {
  const rows = ['10100', '01111', '11000', '01110', '01001'];
  const repairs = [];
  const even = row => [...row].filter(bit => bit === '1').length % 2 === 0;
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      const grid = rows.slice();
      const row = [...grid[i]];
      row[j] = row[j] === '1' ? '0' : '1';
      grid[i] = row.join('');
      const columns = row.map((_, index) => grid.map(line => line[index]).join(''));
      if (grid.every(even) && columns.every(even)) repairs.push(`${'ABCDE'[i]}${j + 1}_${grid[i]}`);
    }
  }
  assert.deepEqual(repairs, [answers.mosaic]);
});
