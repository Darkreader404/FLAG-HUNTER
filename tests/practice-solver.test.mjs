import assert from 'node:assert/strict';
import test from 'node:test';
import { challenges, checkAnswer } from '../src/practice.mjs';
import { derivePractice } from '../src/practice-solver.mjs';

function variant(id, from, to) {
  const { prompt } = challenges.find(item => item.id === id);
  assert.ok(prompt.includes(from));
  return { id, prompt: prompt.replaceAll(from, to) };
}

test('all catalog puzzles can be solved and explained using the prompt alone', () => {
  for (const { id, prompt } of challenges) {
    const { flag, steps } = derivePractice({ id, prompt });
    assert.equal(checkAnswer(id, flag).correct, true, id);
    assert.ok(steps.length >= 2 && steps.every(step => typeof step === 'string' && step.trim()), id);
  }
});

test('changing the clues changes each derived flag', () => {
  const variants = [
    ['postcards', '1 Marina', '1 Nova', 'NOON'],
    ['turnstile', '5 and 9', '5 and 8', '9'],
    ['beacon', '54 49 44 45', '57 41 56 45', 'WAVE'],
    ['lamps', '813029', '813129', 'C5'],
    ['dispatch', 'UTC+05:30', 'UTC+05:00', 'EROH'],
    ['echoes', 'a +14', 'a +10', '24'],
    ['lockers', 'in B.', 'in C.', 'B'],
    ['loom', 'starting with 1', 'starting with 0', '01001'],
    ['ferry', 'E→F (N), C→D (N), B→C (A)', 'E→F (S), C→D (T), B→C (E)', 'LETTERS'],
    ['mosaic', 'D 01110, E 01001', 'D 01010, E 01011', 'E4_01001'],
  ];
  for (const [id, from, to, expected] of variants) {
    assert.equal(derivePractice(variant(id, from, to)).flag, `FLAG{${expected}}`, id);
  }
});

test('missing, contradictory or ambiguous clues never produce a guess', () => {
  const invalid = [
    ['postcards', '4 North', '3 North'],
    ['turnstile', '5 and 9', '5 and 6'],
    ['beacon', '54 49', '54 4'],
    ['lamps', '813029', '813024'],
    ['dispatch', '04:18', '04:12'],
    ['echoes', 'b +8.', 'b +3.'],
    ['lockers', 'in A or D.', 'in A or B.'],
    ['loom', 'and 14', 'and 16'],
    ['ferry', 'D→C (T)', 'D→B (T)'],
    ['mosaic', 'D 01110', 'D 01010'],
  ];
  for (const [id, from, to] of invalid) {
    const puzzle = variant(id, from, to);
    assert.throws(() => derivePractice(puzzle), /template|unique/, id);
  }
  for (const id of ['missing', 'constructor', '__proto__', 'beacon']) {
    assert.throws(() => derivePractice({ id, prompt: '' }), /template/);
  }
});
