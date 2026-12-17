import { InputError } from './notebook.mjs';
import { challenges, checkAnswer } from './practice.mjs';
import { derivePractice } from './practice-solver.mjs';
import { solveCoordinates } from './coordinates.mjs';
import { solveRearrange } from './rearrange.mjs';

// Only decode explicitly requested representations of printable practice text.
function decodeLayer(text, encoding) {
  let value;
  if (encoding === 'base64') {
    const bytes = Buffer.from(text, 'base64');
    if (bytes.toString('base64') === text) value = bytes.toString('latin1');
  } else if (encoding === 'hex' || encoding === 'binary') {
    const hex = encoding === 'hex';
    const width = hex ? 2 : 8;
    const digits = text.replaceAll(' ', '');
    if (digits.length % width === 0 && (hex ? /^[0-9a-f]+$/i : /^[01]+$/).test(digits)) {
      value = '';
      for (let i = 0; i < digits.length; i += width) {
        value += String.fromCharCode(parseInt(digits.slice(i, i + width), hex ? 16 : 2));
      }
    }
  } else if (encoding === 'decimal' && /^\d{1,3}( +\d{1,3})*$/.test(text)) {
    value = text.split(/ +/).map(n => String.fromCharCode(Number(n))).join('');
  }
  if (!value || /[^\x20-\x7e]/.test(value) || !value.trim()) {
    throw new InputError('Check the encoding order, complete bytes, Base64 padding and printable ASCII.');
  }
  return value;
}

function decode(data) {
  const { text, layers } = data;
  if (Object.keys(data).length !== 2 || typeof text !== 'string' || !text.trim() ||
      text.length > 8192 || !Array.isArray(layers) || !layers.length || layers.length > 4 ||
      !layers.every(name => ['hex', 'binary', 'decimal', 'base64'].includes(name))) {
    throw new InputError('Supply text up to 8192 characters and one to four layers of hex, binary, decimal or base64.');
  }
  let value = text;
  const steps = layers.map(layer => {
    value = decodeLayer(value, layer);
    return 'Decoded ' + layer + ' into ' + value.length + ' printable characters.';
  });
  // Never infer a prefix, capitalization or a missing wrapper from a bare word.
  const flag = /^[A-Za-z][A-Za-z0-9_]*\{[^{}]+\}$/.test(value) ? value : null;
  if (!flag) steps.push('No complete flag wrapper was present. Check the stated format.');
  return { status: 'candidate', flag, value, steps };
}

function solvePuzzle({ id, prompt }) {
  let derived;
  try {
    derived = derivePractice({ id, prompt });
  } catch {
    throw new InputError('Could not derive a unique result from the practice clues.');
  }
  const { flag, steps } = derived;
  if (!checkAnswer(id, flag).correct) {
    throw new InputError('The computed result failed the local grader. Check the puzzle and solver.');
  }
  return { id, status: 'verified', flag, steps };
}

const inputSolvers = { coordinates: solveCoordinates, decode, rearrange: solveRearrange };
export const usesPuzzleInput = id => Object.hasOwn(inputSolvers, id);

export function solve(id, input) {
  if (id === 'all') return challenges.map(solvePuzzle);
  const puzzle = challenges.find(item => item.id === id);
  if (puzzle) return solvePuzzle(puzzle);
  if (!usesPuzzleInput(id)) {
    throw new InputError('Choose a puzzle ID from challenges, all, coordinates, decode or rearrange.');
  }
  if (!input || Array.isArray(input) || typeof input !== 'object') {
    throw new InputError('Supply a JSON object with the puzzle data.');
  }
  return inputSolvers[id](input);
}
