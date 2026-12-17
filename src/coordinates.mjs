import { InputError } from './notebook.mjs';

const fields = ['latitude', 'longitude', 'streets', 'prefix', 'rejected'];
const scale = 10n ** 18n;

// Preserve the side of an integer boundary even when the sum is very close to it.
function degrees(text, limit) {
  if (typeof text !== 'string' || !/^[+-]?\d{1,3}(?:\.\d{1,18})?$/.test(text)) {
    throw new InputError('Use decimal degree strings with up to 18 fractional digits.');
  }
  const [whole, fraction = ''] = text.split('.');
  const value = BigInt(whole + fraction.padEnd(18, '0'));
  if (value < -limit * scale || value > limit * scale) {
    throw new InputError('Latitude must be within ±90 and longitude within ±180.');
  }
  return value;
}

function decimal(value) {
  const magnitude = value < 0n ? -value : value;
  const fraction = String(magnitude % scale).padStart(18, '0').replace(/0+$/, '');
  return (value < 0n ? '-' : '') + String(magnitude / scale) + (fraction ? '.' + fraction : '');
}

export function solveCoordinates(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(key => !fields.includes(key))) {
    throw new InputError('Supply latitude, longitude, streets and optionally prefix and rejected.');
  }
  const { latitude, longitude, streets, prefix = 'FLAG', rejected = [] } = data;
  const sum = degrees(latitude, 90n) + degrees(longitude, 180n);
  if (typeof prefix !== 'string' || !/^[A-Z][A-Z0-9_]{0,31}$/i.test(prefix)) {
    throw new InputError('Use a short ASCII flag prefix starting with a letter.');
  }
  if (!Array.isArray(rejected) || !rejected.every(flag => typeof flag === 'string' &&
      /^[A-Z][A-Z0-9_]{0,31}\{[A-Z0-9]{1,120}_-?\d{1,3}\}$/i.test(flag))) {
    throw new InputError('Provide rejected flags as a list in PREFIX{STREET_NUMBER} format.');
  }
  if (!Array.isArray(streets) || !streets.length || new Set(streets).size !== streets.length) {
    throw new InputError('Supply one or more distinct street labels.');
  }
  const names = new Set();
  for (const label of streets) {
    if (typeof label !== 'string' || label.length > 120 || !label.isWellFormed() ||
        /[\p{Cc}\p{Bidi_Control}]/u.test(label)) {
      throw new InputError('Use plain street labels up to 120 characters.');
    }
    const name = label.normalize('NFC').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!name) throw new InputError('Every street must contain an ASCII letter or digit.');
    names.add(name);
  }

  const number = sum / scale;
  const steps = [
    `Add the signed degrees. (${latitude}) + (${longitude}) = ${decimal(sum)}.`,
    `Truncate the sum toward zero to get ${number}. Keep only ASCII letters and digits, then uppercase.`,
  ];
  if (names.size !== 1) {
    steps.push('The streets yield different flags. Withhold all guesses until a clue identifies the street.');
    if (rejected.length) steps.push('A rejected answer does not establish which alternative is correct.');
    return { status: 'uncertain', flag: null, steps };
  }
  const [street] = names;
  const flag = `${prefix.toUpperCase()}{${street}_${number}}`;
  if (rejected.some(previous => previous.toUpperCase() === flag)) {
    steps.push('This candidate was already rejected. Check the source and the formatting rule.');
    return { status: 'uncertain', flag: null, steps };
  }
  steps.push('The supplied labels agree after formatting. The location and answer remain unverified.');
  return { status: 'candidate', flag, steps };
}
