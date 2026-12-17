// These are reading suggestions for terms the author used, never diagnoses.
const glossary = [
  {
    id: 'race-condition',
    title: 'Race condition',
    term: /\brace conditions?\b/i,
    explanation: 'The outcome depends on the order of overlapping operations. Two editors can each save a change based on the same old draft.',
    prevention: 'Check the draft version when saving and handle conflicts explicitly.',
  },
  {
    id: 'off-by-one',
    title: 'Off-by-one error',
    term: /\boff by one\b/i,
    explanation: 'A boundary includes one item too many or too few. A list numbered 0 through 4 has five items.',
    prevention: 'Document whether the end is inclusive. Cover empty, single-item and full lists in regression tests.',
  },
  {
    id: 'stale-cache',
    title: 'Stale cache',
    term: /\b(?:stale cach(?:es?|ed data)|cache staleness)\b/i,
    explanation: 'A saved copy outlives its useful lifetime. A calendar might still display a meeting after it was moved.',
    prevention: 'Define when a saved copy expires and refresh affected entries after a change.',
  },
  {
    id: 'access-control',
    title: 'Broken access control',
    term: /\b(?:broken access control|missing authorization)\b/i,
    explanation: 'The application did not enforce its intended permissions. Identity describes who someone is, while authorization defines what they may do.',
    prevention: 'Enforce a consistent permissions policy on the server and deny actions unless explicitly allowed.',
  },
  {
    id: 'input-validation',
    title: 'Input validation',
    term: /\b(?:input validation|validation (?:errors?|failures?))\b/i,
    explanation: 'Validation checks whether a value fits the rules of its field. A date can have the right format and still name a day that does not exist.',
    prevention: 'Check both form and meaning before saving data. Explain how the user can correct invalid entries.',
  },
  {
    id: 'rounding',
    title: 'Rounding error',
    term: /\b(?:rounding errors?|floating point (?:errors?|imprecision))\b/i,
    explanation: 'Approximating numbers can change a total. Rounding each line of an invoice may give a different result from rounding the final sum.',
    prevention: 'Choose a suitable numeric representation and specify exactly when and how rounding happens.',
  },
  {
    id: 'time-zone',
    title: 'Time zone mismatch',
    term: /\btime ?zone (?:mismatch(?:es)?|errors?|bugs?)\b/i,
    explanation: 'A clock reading can refer to different instants in different places. A meeting may appear on the wrong day if its time zone is lost.',
    prevention: 'Keep the intended time zone with recurring schedules and convert to local time for display.',
  },
];

export const lessons = Object.freeze(glossary.map(({ term, ...lesson }) => Object.freeze(lesson)));

const sections = [
  ['Expected behavior', /^expected(?: behaviou?r| result| outcome)?$/i, 'What should have happened according to the rules?'],
  ['Observed behavior', /^(?:actual|observed)(?: behaviou?r| result| outcome)?$/i, 'What did the author observe instead?'],
  ['Evidence', /^(?:evidence|observations?|supporting evidence)$/i, 'Which sanitized observation supports that account?'],
  ['Impact', /^(?:impact|consequences?)$/i, 'Who was affected and what changed for them?'],
  ['Cause', /^(?:(?:(?:root|possible) )?cause|analysis)$/i, 'What cause does the write-up establish, and what remains uncertain?'],
  ['Fix', /^(?:(?:proposed )?fix|resolution|remediation|mitigation|prevention)$/i, 'What correction was proposed, and how would the team know it worked?'],
];

// Read plain labels and Markdown headings. A heading alone does not count.
function readNotes(text) {
  const filled = new Set();
  const prose = [];
  let fence;
  let pending;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const marker = line.match(/^(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && marker === line) fence = undefined;
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    if (!line) continue;
    const clean = line
      .replace(/^(?:#{1,6}|[-*])\s+/, '')
      .replace(/\*\*|__/g, '')
      .replace(/`[^`]*`/g, ' ')
      .replace(/\]\([^)]*\)|https?:\/\/\S+/gi, ' ')
      .trim();
    prose.push(clean);
    const colon = clean.indexOf(':');
    const label = colon < 0 ? clean : clean.slice(0, colon).trim();
    const section = sections.find(([, pattern]) => pattern.test(label));
    if (section) pending = section[0];
    else if (/^#{1,6}\s/.test(line)) pending = undefined;
    const body = !section ? clean : colon < 0 ? '' : clean.slice(colon + 1).trim();
    if (pending && /[\p{L}\p{N}]/u.test(body) && !/^_?(?:unknown|todo|tbd|n\/a|pending)\.?_?$/i.test(body)) {
      filled.add(pending);
      pending = undefined;
    }
  }
  return { filled, prose: prose.join(' ').replace(/[-\u2010-\u2015\s]+/g, ' ') };
}

/** Return only catalog entries and editorial prompts. Never echo the source. */
export function reviewWriteup(text) {
  if (typeof text !== 'string') throw new TypeError('Provide the write-up as text.');
  const { filled, prose } = readNotes(text);
  const missing = sections.filter(([name]) => !filled.has(name));
  return {
    lessons: lessons.filter((_, i) => glossary[i].term.test(prose)),
    present: sections.map(([name]) => name).filter(name => filled.has(name)),
    missing: missing.map(([name]) => name),
    questions: missing.map(([, , question]) => question),
  };
}
