import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempDisposableSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

function copyProject(folder) {
  for (const file of ['flag-hunter', 'src', 'vendor', 'package.json']) {
    cpSync(new URL('../' + file, import.meta.url), join(folder, file), { recursive: true });
  }
}

function fixture() {
  const dir = mkdtempDisposableSync(join(tmpdir(), 'flag hunter '));
  copyProject(dir.path);
  const invoke = (args, input = '', status = 0) => {
    const run = spawnSync(join(dir.path, 'flag-hunter'), args, {
      encoding: 'utf8', timeout: 6000, input, cwd: tmpdir(), env: { PATH: process.env.PATH },
    });
    assert.equal(run.status, status, run.stderr || run.error?.message);
    assert.equal(status ? run.stdout : run.stderr, '');
    return status ? run.stderr : run.stdout;
  };
  const json = (cmd, input, status) => JSON.parse(invoke(['--json', ...cmd.split(' ')], input, status));
  return { dir: dir.path, invoke, json, [Symbol.dispose]: () => dir.remove() };
}

const program = JSON.stringify({ name: 'Practice Club', rules: 'Fiction only', reward: 'A ribbon', deadline: '2030-04-09' });
const note = JSON.stringify({
  programId: 1, title: 'A repeat entry', observed: 'The entry appeared twice.\n## More\n![shape](image)',
  expected: 'One entry.', cause: 'Stale cache', fix: 'Refresh saved views.',
});

test('CLI trains, resumes across restarts and never stores attempts as text', () => {
  using app = fixture();
  assert.equal(app.json('status').score, 0);
  assert.equal(app.json('challenges').length, 10);
  assert.equal(app.json('practice').id, 'postcards');
  assert.equal(app.json('hint beacon').level, 1);
  assert.equal(app.json('practice').id, 'beacon');
  assert.equal(app.json('answer beacon', 'FLAG{SAND}').correct, false);
  assert.equal(app.json('answer beacon', 'FLAG{TIDE}').awarded, 75);
  assert.equal(app.json('answer beacon', 'FLAG{TIDE}').awarded, 0);
  assert.equal(app.json('status').score, 75);
  const dbFile = join(app.dir, '.flag-hunter/book.sqlite');
  assert.equal(statSync(dbFile).mode & 0o777, 0o600);
  assert.ok(!readFileSync(dbFile).includes('FLAG{'));
  assert.match(app.json('practice missing', '', 1).error, /ID/);
  assert.match(app.json('invalid', '', 1).error, /help/);
});

test('standalone solving and training neither create a database nor change existing progress', () => {
  using app = fixture();
  const path = join(app.dir, '.flag-hunter/book.sqlite');
  assert.equal(app.json('train').passed, 16);
  const all = app.json('solve all');
  assert.equal(all.length, 10);
  assert.ok(all.every(row => row.status === 'verified' && row.steps.length > 0));
  assert.match(app.invoke(['solve', 'all']), /FLAG\{MOON\}/);
  assert.equal(existsSync(path), false);
  app.json('hint beacon');
  app.json('answer beacon', 'FLAG{SAND}');
  const before = readFileSync(path);
  assert.equal(app.json('solve beacon').flag, 'FLAG{TIDE}');
  assert.match(app.invoke(['train']), /16\/16 offline checks/);
  assert.equal(app.json('solve decode', '{"layers":["hex"],"text":"4c41427b427d"}').flag, 'LAB{B}');
  const coords = { latitude: '45.1', longitude: '-2.4', streets: ['Elm', 'Ash'] };
  assert.equal(app.json('solve coordinates', JSON.stringify(coords)).status, 'uncertain');
  assert.match(app.json('solve', '', 1).error, /help/);
  assert.match(app.json('solve missing', '', 1).error, /ID/);
  assert.doesNotMatch(app.json('solve decode', 'SampleCedar', 1).error, /SampleCedar/);
  assert.match(app.json('solve decode', 'x'.repeat(262145), 1).error, /256/);
  assert.deepEqual(readFileSync(path), before);
  assert.equal(app.json('status').next, 'beacon');
  assert.equal(app.json('status').score, 0);
});

test('interactive solver supports cancellation and keeps practice separate', () => {
  using app = fixture();
  const text = app.invoke([], [
    '9', 'solve beacon', 'solve decode', '/cancel', 'solve decode',
    '{"layers":["hex"],"text":"4c41427b427d"}', '.', 'solve coordinates',
    '{"latitude":"1","longitude":"2","streets":["Oak","Elm"]}', '.', 'quit', '',
  ].join('\n'));
  for (const expected of ['16/16 offline checks', 'FLAG{TIDE}', 'Cancelled.', 'LAB{B}', 'flag withheld']) {
    assert.ok(text.includes(expected), expected);
  }
  assert.ok(app.json('challenges').every(item => item.hints === 0 && item.attempts === 0));
});

test('the independent grader blocks a mismatched solve and fails training visibly', () => {
  using app = fixture();
  const path = join(app.dir, 'src/practice.mjs');
  writeFileSync(path, readFileSync(path, 'utf8').replace('54 49 44 45', '57 41 56 45'));
  const failure = app.json('solve beacon', '', 1);
  assert.match(failure.error, /local grader/);
  assert.doesNotMatch(failure.error, /FLAG\{/);
  const result = app.json('train', '', 1);
  assert.deepEqual(result.checks.filter(check => !check.passed), [{ id: 'beacon', passed: false }]);
});

test('lesson lookup and write-up coaching leave supplied text out of results and storage', () => {
  using app = fixture();
  const output = app.json('review', 'Observed: ExampleCedar appeared twice.\nCause: A race condition.');
  assert.deepEqual(output.present, ['Observed behavior', 'Cause']);
  assert.equal(output.lessons[0].id, 'race-condition');
  assert.equal(app.json('lessons race-condition').title, 'Race condition');
  assert.equal(app.json('lessons').length, 7);
  assert.doesNotMatch(JSON.stringify(output), /ExampleCedar/);
  assert.ok(!readFileSync(join(app.dir, '.flag-hunter/book.sqlite')).includes('ExampleCedar'));
  assert.match(app.json('review', '', 1).error, /sanitized/);
});

test('program and finding lifecycle, Markdown export, verification, no clobber and restored copy', () => {
  using app = fixture();
  const { json, dir } = app;
  assert.equal(json('add-program', program).id, 1);
  assert.equal(json('add-program', program).id, 1);
  assert.equal(json('programs').length, 1);
  assert.equal(json('program 1').reward, 'A ribbon');
  assert.equal(json('edit-program 1', '{"version":1,"status":"paused"}').version, 2);
  assert.match(json('edit-program 1', '{"version":1,"status":"open"}', 1).error, /version/);
  assert.equal(json('add-finding', note).id, 1);
  assert.equal(json('findings 1')[0].status, 'draft');
  assert.equal(json('finding 1').expected, 'One entry.');
  assert.match(json('verify 1', '', 1).error, /Export/);
  const saved = json('report 1');
  assert.deepEqual(saved.missing, ['Evidence', 'Impact', 'Open questions']);
  assert.ok(saved.created && saved.verified);
  assert.equal(json('report 1').created, false);
  assert.equal(json('verify 1').fingerprint, saved.fingerprint);
  const original = join(dir, saved.file);
  const content = readFileSync(original, 'utf8');
  assert.ok(content.includes(saved.fingerprint) && content.includes('One entry.'));
  assert.doesNotMatch(content, /Fiction only|A ribbon|^## More|!\[shape\]/m);
  assert.deepEqual(json('review', content).missing, ['Evidence', 'Impact']);
  assert.equal(statSync(original).mode & 0o777, 0o600);
  assert.equal(json('edit-finding 1', '{"version":1,"impact":"Extra row."}').version, 2);
  assert.match(json('verify 1', '', 1).error, /current facts/);
  const revised = json('report 1');
  assert.notEqual(saved.fingerprint, revised.fingerprint);
  assert.equal(readFileSync(original, 'utf8'), content);

  // Both writers have exited. Copy this closed, synthetic notebook to a clean installation.
  using restored = fixture();
  cpSync(join(dir, '.flag-hunter'), join(restored.dir, '.flag-hunter'), { recursive: true });
  assert.equal(restored.json('verify 1').fingerprint, revised.fingerprint);
  assert.equal(restored.json('finding 1').impact, 'Extra row.');
  using db = new DatabaseSync(join(restored.dir, '.flag-hunter/book.sqlite'), { readOnly: true });
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  const currentFile = join(dir, revised.file);
  writeFileSync(currentFile, 'Manually edited');
  for (const cmd of ['verify 1', 'report 1']) assert.match(json(cmd, '', 1).error, /differs/);
  assert.equal(readFileSync(currentFile, 'utf8'), 'Manually edited');
});

test('interactive shortcuts, cancellation, validation, multi-line review and editing', () => {
  using app = fixture();
  const out = app.invoke([], [
    '1', 'hint', 'FLAG{MOON}', '3', 'Observed: Duplicate', 'Cause: Rounding error', '.',
    '6', 'Abort', '/cancel', '6', 'Book club', 'Fiction only', 'Prize', 'bad-date', '', '',
    '8', '1', 'Book count', 'Three copies.', 'One copy.', '', '', '', '', '', '',
    'edit-program 1', '', '', '/clear', '', 'closed', 'program 1', 'report 1', 'verify 1', 'quit', '',
  ].join('\n'));
  for (const text of ['Hint 1', 'Correct!', 'Rounding error', 'Cancelled.', 'valid date', 'Saved finding #1',
    'Saved program #1  ·  version 2', 'Saved and verified', 'Nothing was submitted']) {
    assert.ok(out.includes(text), 'Missing ' + text);
  }
  assert.equal(app.json('programs').length, 1);
  assert.equal(app.json('program 1').reward, '');
  assert.equal(app.json('program 1').status, 'closed');
  assert.equal(app.json('finding 1').observed, 'Three copies.');
});

test('invalid input is refused without echo or partial saves', () => {
  using app = fixture();
  for (const invalid of ['ExampleCedar', '{"name":"ExampleCedar"}', '["ExampleCedar"]']) {
    assert.doesNotMatch(app.json('add-program', invalid, 1).error, /ExampleCedar/);
  }
  assert.deepEqual(app.json('programs'), []);
  assert.match(app.json('review', 'a'.repeat(262145), 1).error, /256/);
  assert.match(app.json('add-finding', note, 1).error, /No program/);
  assert.deepEqual(app.json('findings'), []);
});

test('launcher denies network and child processes and limits writes to its own notebook', () => {
  using app = fixture();
  const probe = `
    import { createConnection } from 'node:net';
    const access = process.permission;
    const result = [access.has('net'), access.has('child'), access.has('fs.write', process.cwd() + '/src/cli.mjs'),
      access.has('fs.write', process.cwd() + '/.flag-hunter/book.sqlite')];
    const finish = e => console.log(JSON.stringify([...result, e.code]));
    try {
      createConnection({host:'127.0.0.1', port:1}).on('error', finish);
    } catch (error) { finish(error); }
  `;
  writeFileSync(join(app.dir, 'src/cli.mjs'), probe);
  assert.deepEqual(JSON.parse(app.invoke([])), [false, false, false, true, 'ERR_ACCESS_DENIED']);
});
