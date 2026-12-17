import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { prefixedCanonicalId } from '../vendor/rea/canonicalDigest.mjs';
import { InputError } from './notebook.mjs';

const sections = [
  ['expected', 'Expected behavior'],
  ['observed', 'Observed behavior'],
  ['evidence', 'Evidence'],
  ['impact', 'Impact'],
  ['cause', 'Possible cause'],
  ['fix', 'Proposed fix'],
  ['unknowns', 'Open questions'],
];

// Make user-supplied Markdown and HTML literal, including at the start of a line.
function literal(value) {
  return value.split('\n').map(line => line.trimStart()
    .replace(/[\\`*_{}[\]<>#&~|]/g, '\\$&')
    .replace(/^([-+=])/, '\\$1')
    .replace(/^(\d+)([.)])/, '$1\\$2')).join('  \n');
}

export function draft({ program, finding }) {
  const facts = { format: 'flag-hunter/1', program: program.name, title: finding.title };
  const missing = [];
  const paragraphs = sections.map(([key, label]) => {
    facts[key] = finding[key];
    if (!finding[key]) missing.push(label);
    return '## ' + label + '\n\n' + (finding[key] ? literal(finding[key]) : '_Unknown_');
  });
  const fingerprint = prefixedCanonicalId('fh', facts);
  const markdown = [
    '# ' + literal(facts.title),
    '**Program**  ' + literal(facts.program),
    'Draft for human review. Observations come from the author. Possible causes remain unverified.',
    ...paragraphs,
    '---',
    'Record `' + fingerprint + '`',
  ].join('\n\n') + '\n';
  return { fingerprint, missing, markdown };
}

export function report(folder, snapshot, verify = false) {
  const { fingerprint, markdown, missing } = draft(snapshot);
  const directory = join(folder, 'reports');
  if (!verify) mkdirSync(directory, { mode: 0o700, recursive: true });
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) {
    throw new InputError('No regular reports directory. Export a report first.');
  }
  const file = join(directory, 'finding-' + snapshot.finding.id + '-' + fingerprint + '.md');
  let created = false;
  if (!verify) {
    try {
      writeFileSync(file, markdown, { mode: 0o600, flag: 'wx' });
      created = true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (!info) throw new InputError('No report for the current facts. Export a new draft first.');
  if (!info.isFile() || info.size !== Buffer.byteLength(markdown) || readFileSync(file, 'utf8') !== markdown) {
    throw new InputError('The saved report differs from the current draft. No file was overwritten.');
  }
  return { file, fingerprint, missing, created, verified: true };
}
