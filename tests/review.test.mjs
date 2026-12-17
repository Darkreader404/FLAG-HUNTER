import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons, reviewWriteup } from '../src/review.mjs';

test('each named lesson has a stable ID, a plain explanation and a prevention example', () => {
  assert.equal(new Set(lessons.map(lesson => lesson.id)).size, lessons.length);
  for (const lesson of lessons) {
    assert.deepEqual(Object.keys(lesson), ['id', 'title', 'explanation', 'prevention']);
    for (const value of Object.values(lesson)) assert.ok(value.trim().length);
    assert.deepEqual(reviewWriteup(lesson.title).lessons, [lesson]);
  }
});

test('reviews labeled sections in Markdown and plain text without echoing source details', () => {
  const review = reviewWriteup([
    '## Expected behaviour',
    'Show a single calendar entry.',
    '- **Actual result:** Two entries for Bluebell Training Day.',
    'Evidence: The example screenshot shows two rows.',
    '## Impact',
    'A reader may believe there are two meetings.',
    'Root cause: A time-zone mismatch.',
    '__Remediation:__ Record the intended time zone with each appointment.',
  ].join('\r\n'));
  assert.deepEqual(review.present, ['Expected behavior', 'Observed behavior', 'Evidence', 'Impact', 'Cause', 'Fix']);
  assert.deepEqual(review.missing, []);
  assert.deepEqual(review.questions, []);
  assert.deepEqual(review.lessons.map(lesson => lesson.id), ['time-zone']);
  assert.doesNotMatch(JSON.stringify(review), /Bluebell/);
});

test('prompts for missing and empty sections in order, including placeholders', () => {
  const review = reviewWriteup('Expected:\nObserved: Three entries.\n## Evidence\n## Impact\nTBD\nCause: TODO\nFix: Correct the count.');
  assert.deepEqual(review.present, ['Observed behavior', 'Fix']);
  assert.deepEqual(review.missing, ['Expected behavior', 'Evidence', 'Impact', 'Cause']);
  assert.equal(review.questions.length, review.missing.length);
  assert.match(review.questions[0], /should have/);
  assert.match(review.questions.at(-1), /cause/);
});

test('matches explicit terms once across spelling variants, without guessing from symptoms', () => {
  const text = 'Off‑by‑one errors and RACE CONDITIONS. Race-condition. Off by one.';
  assert.deepEqual(reviewWriteup(text).lessons.map(lesson => lesson.id), ['race-condition', 'off-by-one']);
  assert.deepEqual(reviewWriteup('The last item was missing and the old calendar persisted.').lessons, []);
  assert.deepEqual(reviewWriteup('A trace conditionally refreshed the cache.').lessons, []);
  assert.deepEqual(reviewWriteup('[Link](/race-condition) or https://example.invalid/stale-cache').lessons, []);
});

test('skips inline and fenced examples, then resumes reading prose', () => {
  const text = [
    'Example: `rounding error`',
    '````text', 'Cause: stale cache', '```', 'Impact: validation error', '````',
    '~~~', 'Evidence: off-by-one', '~~~',
    'Observed: The calendar team documented a race condition.',
  ].join('\n');
  const review = reviewWriteup(text);
  assert.deepEqual(review.present, ['Observed behavior']);
  assert.deepEqual(review.lessons.map(lesson => lesson.id), ['race-condition']);
});

test('blank input starts a fresh checklist and non-text input is rejected', () => {
  const review = reviewWriteup('  \n  ');
  assert.equal(review.missing.length, 6);
  assert.equal(review.questions.length, 6);
  assert.deepEqual(review.present, []);
  assert.deepEqual(review.lessons, []);
  assert.throws(() => reviewWriteup(null), TypeError);
});
