import { DatabaseSync } from 'node:sqlite';
import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { challenges, checkAnswer } from './practice.mjs';

export class InputError extends Error {}

export function numberId(value) {
  if (!['string', 'number'].includes(typeof value) ||
      !/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
    throw new InputError('Enter a positive numeric ID.');
  }
  return Number(value);
}

// These fields also drive the terminal forms. Never take SQL identifiers from input.
export const fields = {
  program: {
    name: { label: 'Program name', required: true, max: 120 },
    rules: { label: 'Published rules', required: true },
    reward: { label: 'Reward terms' },
    deadline: { label: 'Deadline (YYYY-MM-DD)' },
    status: { label: 'Status', options: ['open', 'paused', 'closed'] },
  },
  finding: {
    programId: { label: 'Program ID', required: true },
    title: { label: 'Short title', required: true, max: 160 },
    observed: { label: 'Observed behavior', required: true },
    expected: { label: 'Expected behavior' },
    evidence: { label: 'Sanitized evidence' },
    impact: { label: 'Impact' },
    cause: { label: 'Possible cause' },
    fix: { label: 'Proposed fix' },
    unknowns: { label: 'Open questions' },
    status: { label: 'Status', options: ['draft', 'ready', 'submitted', 'resolved', 'closed'] },
  },
};

export function validateField(key, field, value) {
  if (key === 'programId') return numberId(value);
  if (typeof value !== 'string') throw new InputError(field.label + ' must be text.');
  const cleaned = value.replaceAll('\r\n', '\n').trim();
  if (!cleaned && field.required) throw new InputError(field.label + ' is required.');
  if (cleaned.length > (field.max || 8000)) throw new InputError(field.label + ' is too long.');
  if (!cleaned.isWellFormed() || /[\p{Cc}\p{Bidi_Control}]/u.test(cleaned.replaceAll('\n', '')) ||
      (field.max && cleaned.includes('\n'))) {
    throw new InputError('Use plain text for ' + field.label + '.');
  }
  if (field.options && !field.options.includes(cleaned)) {
    throw new InputError('Choose ' + field.options.join(', ') + '.');
  }
  if (key === 'deadline' && cleaned) {
    const date = new Date(cleaned);
    if (!/^\d{4}-\d\d-\d\d$/.test(cleaned) || !Number.isFinite(+date) ||
        date.toISOString().slice(0, 10) !== cleaned) {
      throw new InputError('Enter a valid date in YYYY-MM-DD format.');
    }
  }
  return cleaned;
}

const schema = `
  CREATE TABLE program(
    id INTEGER PRIMARY KEY, version INTEGER NOT NULL DEFAULT 1,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE, rules TEXT NOT NULL,
    reward TEXT NOT NULL, deadline TEXT NOT NULL, status TEXT NOT NULL
  ) STRICT;
  CREATE TABLE finding(
    id INTEGER PRIMARY KEY, version INTEGER NOT NULL DEFAULT 1,
    programId INTEGER NOT NULL REFERENCES program(id),
    title TEXT NOT NULL COLLATE NOCASE, observed TEXT NOT NULL, expected TEXT NOT NULL,
    evidence TEXT NOT NULL, impact TEXT NOT NULL, cause TEXT NOT NULL,
    fix TEXT NOT NULL, unknowns TEXT NOT NULL, status TEXT NOT NULL,
    UNIQUE(programId, title)
  ) STRICT;
  CREATE TABLE progress(
    id TEXT PRIMARY KEY, attempts INTEGER NOT NULL, solved INTEGER NOT NULL, hints INTEGER NOT NULL
  ) STRICT;
  PRAGMA user_version = 1;
`;

export function openBook(folder) {
  const file = join(folder, 'book.sqlite');
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (info && !info.isFile()) throw new InputError('Use a regular notebook file.');
  const db = new DatabaseSync(file, { timeout: 5000, enableForeignKeyConstraints: true });

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  try {
    transaction(() => {
      const { user_version } = db.prepare('PRAGMA user_version').get();
      if (user_version === 0) db.exec(schema);
      else if (user_version !== 1) throw new InputError('This notebook needs a newer version of FLAG-HUNTER.');
    });
  } catch (error) {
    db.close();
    throw error;
  }

  function get(kind, id) {
    if (!Object.hasOwn(fields, kind)) throw new InputError('Unknown record type.');
    const row = db.prepare(`SELECT * FROM ${kind} WHERE id = ?`).get(numberId(id));
    if (!row) throw new InputError('No ' + kind + ' with that ID.');
    return row;
  }

  function save(kind, data, id) {
    if (!Object.hasOwn(fields, kind) || !data || Array.isArray(data) || typeof data !== 'object') {
      throw new InputError('Supply one JSON object.');
    }
    const form = fields[kind];
    const keys = Object.keys(form);
    const edit = id !== undefined;
    if (Object.keys(data).some(k => !keys.includes(k) && !(edit && k === 'version'))) {
      throw new InputError('Unrecognized field. See the example in the README.');
    }
    return transaction(() => {
      const current = edit ? get(kind, id) : null;
      if (edit && current.version !== data.version) {
        throw new InputError('Check the latest version and include its version number in your edit.');
      }
      const record = {};
      for (const key of keys) {
        const field = form[key];
        const value = Object.hasOwn(data, key) ? data[key] : current?.[key] ?? field.options?.[0] ?? '';
        record[key] = validateField(key, field, value);
      }
      if (kind === 'finding') get('program', record.programId);
      const other = kind === 'program'
        ? db.prepare('SELECT * FROM program WHERE name = ?').get(record.name)
        : db.prepare('SELECT * FROM finding WHERE programId = ? AND title = ?').get(record.programId, record.title);
      if (other && (!edit || current.id === other.id) && keys.every(key => record[key] === other[key])) return other;
      if (other && other.id !== current?.id) {
        throw new InputError('That entry already exists. Edit #' + other.id + ' or choose a distinct name.');
      }
      if (edit) {
        db.prepare(`UPDATE ${kind} SET ${keys.map(key => key + ' = ?').join(', ')}, version = version + 1 WHERE id = ?`)
          .run(...Object.values(record), current.id);
        return get(kind, current.id);
      }
      const result = db.prepare(`INSERT INTO ${kind} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`)
        .run(...Object.values(record));
      return get(kind, result.lastInsertRowid);
    });
  }

  function programs() {
    return db.prepare(`SELECT id, version, name, status, deadline, reward FROM program
      ORDER BY deadline = '', deadline, id`).all();
  }

  function findings(programId) {
    const sql = 'SELECT id, version, programId, title, status FROM finding';
    if (programId === undefined) return db.prepare(sql + ' ORDER BY id').all();
    const program = get('program', programId);
    return db.prepare(sql + ' WHERE programId = ? ORDER BY id').all(program.id);
  }

  function snapshot(id) {
    return transaction(() => {
      const finding = get('finding', id);
      return { finding, program: get('program', finding.programId) };
    });
  }

  function practice() {
    const rows = new Map(db.prepare('SELECT * FROM progress').all().map(row => [row.id, row]));
    return challenges.map(({ id, topic, title, points }) => {
      const row = rows.get(id);
      return { id, topic, title, points, attempts: row?.attempts ?? 0, solved: !!row?.solved, hints: row?.hints ?? 0 };
    });
  }

  function puzzle(id) {
    const entry = challenges.find(item => item.id === id);
    if (!entry) throw new InputError('Choose an ID from challenges.');
    return entry;
  }

  function hint(id, level) {
    const entry = puzzle(id);
    return transaction(() => {
      const seen = db.prepare('SELECT hints FROM progress WHERE id = ?').get(id)?.hints ?? 0;
      const n = level === undefined ? Math.min(seen + 1, entry.hints.length) : numberId(level);
      if (n > entry.hints.length) throw new InputError('Choose hint 1 or 2.');
      db.prepare(`INSERT INTO progress VALUES (?, 0, 0, ?)
        ON CONFLICT(id) DO UPDATE SET hints = max(hints, excluded.hints)`).run(id, n);
      return { id, level: n, text: entry.hints[n - 1] };
    });
  }

  function answer(id, text) {
    const entry = puzzle(id);
    if (typeof text !== 'string' || !text.trim()) throw new InputError('Enter a practice answer.');
    const result = checkAnswer(id, text);
    return transaction(() => {
      const solved = db.prepare('SELECT solved FROM progress WHERE id = ?').get(id)?.solved;
      db.prepare(`INSERT INTO progress VALUES (?, 1, ?, 0)
        ON CONFLICT(id) DO UPDATE SET attempts = attempts + 1, solved = max(solved, excluded.solved)`)
        .run(id, Number(result.correct));
      return { id, ...result, awarded: !solved && result.correct ? entry.points : 0 };
    });
  }

  return { get, save, programs, findings, snapshot, practice, puzzle, hint, answer, close: () => db.close() };
}
