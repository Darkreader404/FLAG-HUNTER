import { randomInt } from 'node:crypto';
import { InputError } from './notebook.mjs';
import { challenges } from './practice.mjs';
import { solve } from './solver.mjs';

// These cases measure the CLI, not model weights or the player's progress.
export function train(track) {
  const checks = [];
  function check(id, task, input, status, expected, count) {
    try {
      const result = solve(task, input);
      const passed = result.status === status && (task === 'rearrange'
        ? result.ruleCount === count && result.value === expected && result.flag === null
        : expected === undefined || result.flag === expected);
      checks.push({ id, passed });
    } catch {
      checks.push({ id, passed: false });
    }
  }
  function summary() {
    return { passed: checks.filter(item => item.passed).length, total: checks.length, checks };
  }

  if (track === 'logic') {
    // Generate a fresh rotation with an independent example. Other exercises
    // make sure the solver can refuse a prediction for the right reason.
    const shift = randomInt(1, 6);
    const rotate = text => text.slice(shift) + text.slice(0, shift);
    const query = '0 a0B!';
    check('new-rotation', 'rearrange', {
      pairs: [['ABCDEF', rotate('ABCDEF')]], query, holdout: ['STUDIO', rotate('STUDIO')],
    }, 'candidate', rotate(query), 1);
    const pair = ['AAB', 'BAA'];
    const ambiguous = { pairs: [pair], query: 'xyz' };
    check('duplicate-tiles', 'rearrange', ambiguous, 'uncertain', null, 2);
    check('same-prediction', 'rearrange', { ...ambiguous, query: '00x' }, 'candidate', 'x00', 2);
    check('replay', 'rearrange', { ...ambiguous, holdout: pair }, 'uncertain', null, 2);
    check('new-evidence', 'rearrange', { ...ambiguous, holdout: ['ABC', 'CAB'] }, 'candidate', 'zxy', 1);
    check('conflicting-evidence', 'rearrange', { ...ambiguous, holdout: ['ABC', 'ABC'] }, 'contradictory', null, 0);
    check('changed-symbol', 'rearrange', { pairs: [['AB', 'AC']], query: '00' }, 'contradictory', null, 0);
    return summary();
  }
  if (track !== undefined) throw new InputError('Use train or train logic.');

  for (const { id } of challenges) check(id, id, undefined, 'verified');

  // Use fresh strings to distinguish a working decoder from recalled examples.
  const flag = 'LAB{' + Array.from({ length: 8 }, () => String.fromCharCode(randomInt(65, 91))).join('') + '}';
  const bytes = Buffer.from(flag);
  check('layer-order', 'decode', {
    layers: ['base64', 'hex'], text: Buffer.from(bytes.toString('hex')).toString('base64'),
  }, 'candidate', flag);
  check('bit-order', 'decode', {
    layers: ['binary'], text: [...bytes].map(n => n.toString(2).padStart(8, '0')).join(' '),
  }, 'candidate', flag);
  check('byte-values', 'decode', { layers: ['decimal'], text: [...bytes].join(' ') }, 'candidate', flag);

  const map = { latitude: '47.3532', longitude: '-8.8974', streets: ['Grótmørk'], prefix: 'LAB' };
  check('signed-sum', 'coordinates', map, 'candidate', 'LAB{GRTMRK_38}');
  check('ambiguous-street', 'coordinates', {
    ...map, streets: ['Ash', 'Elm'], rejected: ['LAB{ASH_38}'],
  }, 'uncertain', null);
  check('rejected-answer', 'coordinates', { ...map, rejected: ['LAB{GRTMRK_38}'] }, 'uncertain', null);
  return summary();
}
