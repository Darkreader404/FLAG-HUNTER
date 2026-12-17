import assert from 'node:assert/strict';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { InputError, numberId, openBook } from '../src/notebook.mjs';

const temporary = () => mkdtempDisposableSync(join(tmpdir(), 'flag-hunter-test-'));
function notebook(dir) {
  const book = openBook(dir.path);
  return { ...book, [Symbol.dispose]: book.close };
}

const program = { name: 'Museum', rules: 'Fictional examples only.' };
const note = { title: 'Calendar', observed: 'Two appointments appeared.' };

test('IDs must be positive safe integers in numeric or plain decimal form', () => {
  assert.equal(numberId('12'), 12);
  assert.equal(numberId(1), 1);
  for (const invalid of [0, -1, '03', '2.0', '1e1', Number.MAX_SAFE_INTEGER + 1, null, [1]]) {
    assert.throws(() => numberId(invalid), InputError);
  }
});

test('invalid fields roll back and a real leap day saves successfully', () => {
  using dir = temporary();
  using book = notebook(dir);
  for (const patch of [
    { name: ' ' }, { rules: '' }, { name: 'Two\nlines' }, { status: 'ready' }, { extra: true },
    { deadline: '2025-02-29' }, { deadline: '2028-2-1' }, { deadline: '2028-13-01' },
  ]) assert.throws(() => book.save('program', { ...program, ...patch }), InputError);
  assert.deepEqual(book.programs(), []);
  const { id } = book.save('program', { ...program, deadline: '2028-02-29' });
  for (const patch of [{ title: '' }, { observed: ' ' }, { status: 'open' }, { programId: id + 1 }]) {
    assert.throws(() => book.save('finding', { ...note, programId: id, ...patch }), InputError);
  }
  assert.deepEqual(book.findings(), []);
});

test('retries are idempotent and stale edits cannot overwrite another connection', () => {
  using dir = temporary();
  using first = notebook(dir);
  using second = notebook(dir);
  const original = first.save('program', program);
  assert.deepEqual(second.save('program', program), original);
  assert.throws(() => second.save('program', { ...program, name: 'MUSEUM' }), InputError);
  const { id, version } = second.get('program', original.id);
  assert.deepEqual(first.save('program', { version, name: program.name }, id), original);
  const updated = first.save('program', { version, status: 'paused' }, id);
  assert.equal(updated.version, version + 1);
  assert.equal(updated.rules, program.rules);
  assert.throws(() => second.save('program', { version, status: 'closed' }, id), /version/);
  assert.deepEqual(second.get('program', id), updated);
});

test('findings stay linked and unique within each program across a cold reopen', () => {
  using dir = temporary();
  let parent, finding;
  {
    using book = notebook(dir);
    parent = book.save('program', program);
    const other = book.save('program', { ...program, name: 'Library', deadline: '2030-08-12' });
    const record = { ...note, programId: parent.id };
    finding = book.save('finding', record);
    assert.equal(finding.status, 'draft');
    assert.deepEqual(book.save('finding', record), finding);
    assert.throws(() => book.save('finding', { ...record, observed: 'Another note' }), InputError);
    book.save('finding', { ...note, programId: other.id });
  }
  using reopened = notebook(dir);
  assert.deepEqual(reopened.programs().map(row => row.name), ['Library', 'Museum']);
  assert.equal(reopened.findings().length, 2);
  assert.deepEqual(reopened.findings(parent.id).map(row => row.id), [finding.id]);
  assert.deepEqual(reopened.snapshot(finding.id), { program: parent, finding });
});

test('hints advance to the limit and repeated answers award points once', () => {
  using dir = temporary();
  const id = 'postcards';
  {
    using book = notebook(dir);
    assert.throws(() => book.hint(id, 3), InputError);
    assert.throws(() => book.answer(id, ' '), InputError);
    assert.throws(() => book.answer(id, null), InputError);
    assert.throws(() => book.answer('unknown', 'FLAG{STAR}'), InputError);
    assert.equal(book.hint(id).level, 1);
    assert.equal(book.hint(id).level, 2);
    assert.equal(book.hint(id).level, 2);
    book.hint(id, 1);
    assert.equal(book.answer(id, 'FLAG{STAR}').awarded, 0);
    assert.equal(book.answer(id, 'FLAG{MOON}').awarded, book.puzzle(id).points);
  }
  using reopened = notebook(dir);
  assert.equal(reopened.answer(id, 'FLAG{MOON}').awarded, 0);
  assert.equal(reopened.answer(id, 'FLAG{STAR}').awarded, 0);
  const row = reopened.practice().find(entry => entry.id === id);
  assert.equal(row.hints, 2);
  assert.equal(row.attempts, 4);
  assert.equal(row.solved, true);
});

test('a later schema is refused without changing its version or data', () => {
  using dir = temporary();
  const path = join(dir.path, 'book.sqlite');
  {
    using db = new DatabaseSync(path);
    db.exec('CREATE TABLE future AS SELECT 42 AS value; PRAGMA user_version = 99');
  }
  assert.throws(() => openBook(dir.path), /newer version/);
  using db = new DatabaseSync(path, { readOnly: true });
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 99);
  assert.equal(db.prepare('SELECT value FROM future').get().value, 42);
});
