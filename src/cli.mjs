import { createInterface } from 'node:readline';
import { fields, InputError, openBook, validateField } from './notebook.mjs';
import { format, run, validateCommand } from './coach.mjs';
import { usesPuzzleInput } from './solver.mjs';

const folder = '.flag-hunter';
const words = process.argv.slice(2);
const json = words[0] === '--json';
if (json) words.shift();
if (!words.length && json) words.push('status');
if (['--help', '-h'].includes(words[0])) words[0] = 'help';
function readsInput([cmd, id]) {
  return /^(answer|review|(?:add|edit)-(?:program|finding))$/.test(cmd) ||
    (cmd === 'solve' && usesPuzzleInput(id));
}
const maxInput = 256 * 1024;
const cancelled = Symbol('cancelled');

function diagnostic(error) {
  if (error instanceof InputError) return error.message;
  if (error.code === 'ERR_ACCESS_DENIED') return 'Check the project directory and launch with ./flag-hunter.';
  if (error.errcode === 5) return 'Notebook busy. Wait a moment and retry.';
  return 'Could not complete the request. Check the local data directory and Node version.';
}

async function stdinText() {
  let text = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    text += chunk;
    if (text.length > maxInput) throw new InputError('Use at most 256 Ki characters of text.');
  }
  return text;
}

async function session(book, once) {
  const terminal = Boolean(process.stdin.isTTY && process.stdout.isTTY && process.env.TERM !== 'dumb');
  const rl = createInterface({ input: process.stdin, output: process.stdout, historySize: 0, terminal });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async prompt => {
    rl.setPrompt(prompt.replace(/^\n/, ''));
    process.stdout.write(prompt);
    const { value, done } = await lines.next();
    if (done || value.trim() === '/cancel') throw cancelled;
    return value;
  };

  async function form(cmd, id) {
    const kind = cmd.split('-')[1];
    const previous = id ? book.get(kind, id) : null;
    const data = previous ? { version: previous.version } : {};
    if (kind === 'finding') {
      const programs = book.programs();
      if (!programs.length) throw new InputError('Use add-program before adding findings.');
      console.log(format('programs', programs));
    }
    console.log('Use sanitized notes only. Enter /cancel to discard this form.');
    if (previous) console.log('Press Return to keep a value. Enter /clear to empty an optional field.');
    for (const [key, field] of Object.entries(fields[kind])) {
      const fallback = previous?.[key] ?? field.options?.[0] ?? '';
      const options = field.options ? ' (' + field.options.join('/') + ')' : '';
      const mark = field.required ? ' *' : '';
      const prompt = field.label + mark + options + (fallback ? ' [' + fallback + ']' : '') + ' > ';
      while (true) {
        const value = (await ask(prompt)).trim();
        try {
          data[key] = validateField(key, field, value === '/clear' ? '' : value || fallback);
          if (key === 'programId') book.get('program', data[key]);
          break;
        } catch (error) {
          if (!(error instanceof InputError)) throw error;
          console.log(error.message);
        }
      }
    }
    return JSON.stringify(data);
  }

  async function readBlock(description) {
    console.log('Paste ' + description + '. Finish with a single dot on its own line. Use /cancel to discard.');
    let text = '';
    while (true) {
      const line = await ask('');
      if (line.trim() === '.') return text;
      text += line + '\n';
      if (text.length > maxInput) throw new InputError('Use at most 256 Ki characters of text.');
    }
  }

  async function dispatch(args) {
    validateCommand(args);
    const [cmd, id] = args;
    let input = '';
    if (cmd === 'answer') input = await ask('Practice flag > ');
    else if (cmd === 'review') input = await readBlock('sanitized prose');
    else if (cmd === 'solve' && readsInput(args)) input = await readBlock('one synthetic puzzle as JSON');
    else if (readsInput(args)) input = await form(cmd, id);
    const result = run(book, folder, args, input);
    console.log(format(cmd, result));
    if (cmd !== 'practice' || result.complete) return;
    while (true) {
      const value = (await ask('FLAG{…}, hint or back > ')).trim();
      if (value === 'back' || !value) return;
      if (value === 'hint') console.log(format('hint', book.hint(result.id)));
      else {
        const grade = book.answer(result.id, value);
        console.log(format('answer', grade));
        if (grade.correct) {
          console.log(format('status', run(book, folder, ['status'])));
          return;
        }
      }
    }
  }

  try {
    if (once) return await dispatch(words);
    console.log('\nFLAG-HUNTER  /  Offline coach\n');
    console.log(format('status', run(book, folder, ['status'])));
    const shortcuts = [
      ['practice', 'Practice'], ['challenges', 'Challenges'], ['review', 'Review write-up'],
      ['lessons', 'Lessons'], ['programs', 'Programs'], ['add-program', 'Add program'],
      ['findings', 'Findings'], ['add-finding', 'Add finding'],
      ['train', 'Test solver'],
    ];
    const width = process.stdout.columns || 80;
    const columns = width >= 80 ? 4 : width >= 40 ? 2 : 1;
    console.log();
    for (let i = 0; i < shortcuts.length; i += columns) {
      console.log(shortcuts.slice(i, i + columns)
        .map(([, label], offset) => ('  ' + (i + offset + 1) + '  ' + label).padEnd(20)).join('').trimEnd());
    }
    console.log('\nUse a number or command. Enter help for all commands, quit to leave.');
    while (true) {
      const line = (await ask('\ncoach > ')).trim();
      if (['quit', 'exit'].includes(line)) return;
      if (!line) continue;
      const command = /^[1-9]$/.test(line) ? shortcuts[Number(line) - 1][0] : line;
      try {
        await dispatch(command.split(/\s+/));
      } catch (error) {
        if (error === cancelled) console.log('Cancelled.');
        else if (error instanceof InputError) console.log(error.message);
        else throw error;
      }
    }
  } catch (error) {
    if (error !== cancelled) throw error;
  } finally {
    rl.close();
  }
}

async function main() {
  if (words.length) validateCommand(words);
  const book = ['help', 'train', 'solve', 'study'].includes(words[0]) ? null : openBook(folder);
  try {
    const needInput = readsInput(words);
    if (!words.length || (!json && process.stdin.isTTY && needInput)) {
      await session(book, Boolean(words.length));
    } else {
      if (needInput && process.stdin.isTTY) throw new InputError('Pipe input to this command.');
      const result = run(book, folder, words, needInput ? await stdinText() : '');
      const output = json ? JSON.stringify(result) : format(words[0], result);
      if (words[0] === 'train' && result.passed !== result.total) {
        console.error(output);
        process.exitCode = 1;
      } else console.log(output);
    }
  } finally {
    book?.close();
  }
}

try {
  await main();
} catch (error) {
  const message = diagnostic(error);
  console.error(json ? JSON.stringify({ error: message }) : message);
  process.exitCode = 1;
}
