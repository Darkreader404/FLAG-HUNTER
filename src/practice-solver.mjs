// These parsers are for the ten fixed practice templates. Derive only from public clues.
function requireClue(ok) {
  if (!ok) throw new Error('The clues do not match the practice template.');
}

function read(text, pattern) {
  const match = pattern.exec(text);
  requireClue(match);
  return match.slice(1);
}

function entries(text, count, pattern) {
  const items = text.split(/, | and /);
  requireClue(items.length === count);
  return items.map(item => read(item, pattern));
}

function only(items) {
  if (items.length !== 1) throw new Error('The clues do not give a unique solution.');
  return items[0];
}

function result(value, ...steps) {
  requireClue(/^[A-Z0-9_]+$/.test(value));
  return { flag: `FLAG{${value}}`, steps };
}

function postcards(prompt) {
  const [list] = read(prompt, /The stamps read ([^.]+)\./);
  const cards = entries(list, 4, /^([1-4]) ([A-Z][a-z]+)$/).sort(([a], [b]) => a - b);
  requireClue(cards.every(([stamp], i) => Number(stamp) === i + 1));
  const names = cards.map(([, place]) => place);
  return result(names.map(place => place[0]).join(''),
    `Sort by stamp number to get ${names.join(', ')}.`, 'Read the first letter of each place.');
}

function turnstile(prompt) {
  const [min, max] = read(prompt, /groups of (\d+) to (\d+) riders, inclusive/).map(Number);
  const [list] = read(prompt, /The team tried ([^.]+)\./);
  const tried = entries(list, 4, /^(\d+)$/).map(([value]) => Number(value));
  requireClue(min > 0 && max > min && Number.isSafeInteger(max + 1));
  const cases = [min - 1, min, max, max + 1];
  const missing = only(cases.filter(value => !tried.includes(value)));
  return result(missing, `The endpoints and their outside neighbors are ${cases.join(', ')}.`,
    `Only ${missing} is absent from the test list.`);
}

function beacon(prompt) {
  const [list] = read(prompt, /hexadecimal ASCII bytes ([^.]+)\./);
  const bytes = list.split(' ').map(byte => Number.parseInt(read(byte, /^([\da-f]{2})$/i)[0], 16));
  const word = String.fromCharCode(...bytes);
  requireClue(/^[A-Z]+$/.test(word));
  return result(word, `Convert each hex pair to decimal to get ${bytes.join(', ')}.`,
    `Read those ASCII codes as ${word}.`);
}

function lamps(prompt) {
  const [list] = read(prompt, /The logs are ([^.]+)\./);
  const logs = entries(list, 3, /^([A-Z]) (\d{5})(\d)$/);
  requireClue(new Set(logs.map(([lamp]) => lamp)).size === logs.length);
  const checks = logs.map(([lamp, digits, check]) => ({
    lamp, sum: [...digits].reduce((total, digit) => total + Number(digit), 0), check: Number(check),
  }));
  const { lamp, sum, check } = only(checks.filter(item => item.sum % 10 !== item.check));
  return result(`${lamp}${sum % 10}`,
    `Sum the five readings for each lamp to get ${checks.map(item => item.lamp + ' ' + item.sum).join(', ')}.`,
    `The ones digit for ${lamp} is ${sum % 10}. Replace its recorded ${check}.`);
}

function dispatch(prompt) {
  const [list] = read(prompt, /time zone\. ([^.]+)\./);
  const times = entries(list, 4, /^([A-Z]) at ([01]\d|2[0-3]):([0-5]\d) UTC(?:([-+])(\d\d):([0-5]\d))?$/);
  const sorted = times.map(([letter, h, m, sign, oh = 0, om = 0]) => {
    const offset = (oh * 60 + Number(om)) * (sign === '-' ? -1 : 1);
    return { letter, minutes: h * 60 + Number(m) - offset };
  }).sort((a, b) => a.minutes - b.minutes);
  requireClue(new Set(sorted.map(item => item.minutes)).size === sorted.length);
  return result(sorted.map(item => item.letter).join(''),
    'Subtract each signed UTC offset from its local time.',
    `In minutes from UTC midnight the order is ${sorted.map(item => item.letter + ' ' + item.minutes).join(', ')}.`);
}

function echoes(prompt) {
  const [initial] = read(prompt, /starts with (\d+) liters/);
  const [list] = read(prompt, /The changes in liters are ([^.]+)\./);
  const changes = new Map();
  for (const item of list.split(', ')) {
    const [id, delta] = read(item, /^([a-z]) ([-+]\d+)$/);
    requireClue(!changes.has(id) || changes.get(id) === delta);
    changes.set(id, delta);
  }
  const total = [...changes.values()].reduce((sum, delta) => sum + Number(delta), Number(initial));
  requireClue(Number.isSafeInteger(total));
  return result(total, `Keep only the first change for each ID (${[...changes.keys()].join(', ')}).`,
    `${initial} ${[...changes.values()].join(' ')} = ${total} liters.`);
}

function lockers(prompt) {
  const [text] = read(prompt, /Exactly one label is true\. (.+) Submit/);
  const labels = text.split(/ (?=[A-Z] says)/).map(line =>
    read(line, /^([A-Z]) says “It is (in|outside) ([A-Z](?: or [A-Z])?)\.”$/));
  const choices = labels.map(([locker]) => locker);
  requireClue(labels.length === 4 && new Set(choices).size === 4);
  requireClue(labels.every(([, , places]) => places.split(' or ').every(place => choices.includes(place))));
  const counts = choices.map(place => labels.filter(([, relation, targets]) =>
    targets.includes(place) === (relation === 'in')).length);
  return result(only(choices.filter((_, i) => counts[i] === 1)),
    `Test each locker in order (${choices.join(', ')}). The counts of true labels are ${counts.join(', ')}.`,
    'Keep the only placement with one true label.');
}

function loom(prompt) {
  const [start, lengths, positions] = read(prompt,
    /starting with ([01])\. The run lengths are ([^.]+)\. Read positions (.+) from the left, counting from 1/);
  const runs = lengths.split(', ').map((length, i) => {
    requireClue(/^[1-9]\d{0,2}$/.test(length));
    return String((Number(start) + i) % 2).repeat(Number(length));
  });
  const bits = runs.join('');
  const indexes = entries(positions, 5, /^(\d+)$/).map(([n]) => Number(n) - 1);
  requireClue(indexes.every(i => i >= 0 && i < bits.length));
  return result(indexes.map(i => bits[i]).join(''),
    `Expand the alternating runs to ${runs.join(' ')}.`, `Read positions ${positions} counting from one.`);
}

function ferry(prompt) {
  const [start] = read(prompt, /Start at pier ([A-Z]) /);
  const [list] = read(prompt, /Routes are ([^.]+)\./);
  const routes = entries(list, 7, /^([A-Z])→([A-Z]) \(([A-Z])\)$/);
  const solutions = [];
  function visit(path, word, remaining) {
    if (!remaining.length) solutions.push({ path, word });
    for (const route of remaining) {
      const [from, to, letter] = route;
      if (from === path.at(-1)) visit(path + to, word + letter, remaining.filter(edge => edge !== route));
    }
  }
  visit(start, '', routes);
  const { path, word } = only(solutions);
  return result(word, `Following each crossing once gives ${[...path].join('→')}.`,
    `Collect the letters in that order to read ${word}.`);
}

function mosaic(prompt) {
  const [list] = read(prompt, /Rows are ([^.]+)\./);
  const rows = entries(list, 5, /^([A-Z]) ([01]{5})$/);
  requireClue(new Set(rows.map(([name]) => name)).size === rows.length);
  const odd = bits => bits.replaceAll('0', '').length % 2 === 1;
  const [name, bits] = only(rows.filter(([, row]) => odd(row)));
  const col = only([...rows.keys()].filter(i => odd(rows.map(([, row]) => row[i]).join(''))));
  const repaired = bits.slice(0, col) + (bits[col] === '0' ? '1' : '0') + bits.slice(col + 1);
  return result(`${name}${col + 1}_${repaired}`, `Row ${name} and column ${col + 1} have odd parity.`,
    `Flip their shared tile to change ${bits} to ${repaired}.`);
}

const solvers = { postcards, turnstile, beacon, lamps, dispatch, echoes, lockers, loom, ferry, mosaic };

export function derivePractice({ id, prompt }) {
  requireClue(Object.hasOwn(solvers, id) && typeof prompt === 'string');
  return solvers[id](prompt.replaceAll('−', '-'));
}
