import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import {
  CanonicalDigestError,
  digestCanonicalValue,
  prefixedCanonicalId,
} from '../vendor/rea/canonicalDigest.mjs';

const sha256 = text => createHash('sha256').update(text, 'utf8').digest('hex');

test('report IDs survive reordered fields but change with ordered evidence', () => {
  const facts = { title: 'Clock', evidence: [{ zone: 'UTC', hour: 7 }, null] };
  const reordered = { evidence: [{ hour: 7, zone: 'UTC' }, null], title: 'Clock' };
  const digest = sha256('{"evidence":[{"hour":7,"zone":"UTC"},null],"title":"Clock"}');
  assert.equal(prefixedCanonicalId('fh', facts), 'fh_' + digest);
  assert.equal(digestCanonicalValue(reordered), digest);
  assert.notEqual(digestCanonicalValue({ ...facts, evidence: [null, facts.evidence[0]] }), digest);
});

test('Unicode keys use UTF-16 ordering and JSON escaping as in REA', () => {
  const input = { '\uE000': 'first?', '\u{10000}': '😀', '\r': '\n"\t', count: -0 };
  const expected = '{"\\r":"\\n\\"\\t","count":0,"\u{10000}":"😀","\uE000":"first?"}';
  assert.equal(digestCanonicalValue(input), sha256(expected));
  assert.equal(digestCanonicalValue('\ud800'), sha256('"\\ud800"'));
});

test('a large report hashes identically across buffer flushes and repeated references', () => {
  const entry = { note: 'Orbit 🌑', value: 5 };
  // Fields are already in canonical order for a one-shot reference encoding.
  const report = { events: Array(700).fill(entry), notes: 'x'.repeat(9000), tag: 'QA' };
  assert.equal(digestCanonicalValue(report), sha256(JSON.stringify(report)));
});

test('cycles, non-finite numbers and unsupported roots fail explicitly', () => {
  const loop = {};
  loop.next = loop;
  for (const [input, code] of [
    [loop, 'circular'],
    [NaN, 'nan'],
    [{ score: Infinity }, 'infinity'],
    [[-Infinity], 'infinity'],
  ]) {
    assert.throws(() => digestCanonicalValue(input),
      error => error instanceof CanonicalDigestError && error.code === code);
  }
  assert.throws(() => digestCanonicalValue(undefined), TypeError);
  assert.throws(() => digestCanonicalValue(2n), TypeError);
});
