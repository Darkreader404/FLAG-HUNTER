import { InputError } from './notebook.mjs';

// The two timeline questions use published fictional times. The other exercises
// are original paper puzzles. Source links and scope are in the README.
const exercises = [
  {
    id: 'timeline', title: 'Order the four events',
    question: 'A device connected at 14:09:03 and disconnected at 14:15:27 on the same clock. Two copies were logged at 14:11:06 and 14:10:18. How long was it connected, and what do the times establish about the copies?',
    hint: 'Set the connection time to zero and locate each event relative to it.',
    walkthrough: [
      'Convert each time to seconds from 14:09:03 before comparing.',
      'Connection at 0, first copy at 75, second copy at 123, disconnection at 384.',
      'Both copies occurred during the 6 minute 24 second interval. The times alone do not identify a destination or operator.',
    ],
  },
  {
    id: 'benchmark', title: 'Check a set of predictions',
    question: 'A picture sorter should mark cards A, D and E. It actually marks A, C and D. Which cards are false positives and which are misses?',
    hint: 'Write the two sets in separate columns. Cross out cards common to both.',
    walkthrough: [
      'Compare the marked set with the expected set in both directions.',
      'A and D agree. C was marked in error, so it is the false positive. E was missed, so it is the false negative.',
      'The sets have equal size even though two decisions are wrong.',
    ],
  },
  {
    id: 'tiles', title: 'What the printer lost',
    question: 'A toy printer prints X for either A or B and preserves 0. It printed X0X. The first and last input tiles were different. Does this identify the input?',
    hint: 'List the possible source tiles for each printed symbol.',
    walkthrough: [
      'The middle tile must be 0. Each X could have been A or B.',
      'Requiring different ends leaves A0B and B0A. Both replay to X0X.',
      'The first original tile would distinguish them. The print alone cannot.',
    ],
  },
  {
    id: 'boundary', title: 'Find the decisive example',
    question: 'A toy gate accepts only two-digit codes. Its numeric interval is either 10 through 49 or 10 through 50, inclusive. It accepts 10 and 49 and rejects 51. Can you predict its decision on 50?',
    hint: 'Compare the two sets of accepted codes and find where they differ.',
    walkthrough: [
      'Both intervals reproduce every observation. The examples are replays, not an independent confirmation.',
      'The first rule rejects 50 and the second accepts it. Only an observation at 50 distinguishes them.',
    ],
  },
  {
    id: 'harbor', title: 'Reconcile a map update',
    question: 'A map update arrived at 04:17 UTC. A mirror showed a different package eleven minutes later. When was the difference observed? Does this establish when the change happened or who made it?',
    hint: 'Separate the observation time from any unrecorded change time.',
    walkthrough: [
      'Move forward eleven minutes on the same clock. The difference was observed at 04:28 UTC.',
      'The observations concern different copies. They cannot establish a common earlier version, the instant of a change or its author.',
    ],
  },
  {
    id: 'route', title: 'Two routes to the same cell',
    question: 'A marker leaves A1 at 06:16 UTC. Columns A–C increase east and rows 1–3 increase north. It moves one cell east or north every two minutes and reaches B2 at 06:20 UTC. No waiting or wrapping is allowed. Can you identify its route?',
    hint: 'First calculate how many moves fit the time window.',
    walkthrough: [
      'Four minutes allow two moves. B2 requires one step east and one north.',
      'A1 → B1 → B2 and A1 → A2 → B2 both fit. A reliable 06:18 UTC observation would distinguish them.',
    ],
  },
  {
    id: 'recipe', title: 'Reconstruct a recipe',
    question: 'A toy machine rearranges four tiles in a fixed order, then writes their ASCII bytes as hex. PLAN gives 41 50 4e 4c. Set aside ECHO → 48 45 4f 43 as a check. What four letters appear just before hex encoding for LOOP?',
    hint: 'Undo the last operation first. Keep the two O tiles numbered separately.',
    walkthrough: [
      'Decode 41 50 4e 4c to APNL. PLAN has distinct letters, so read input positions 3, 1, 4, 2.',
      'The independent example predicts HEOC, which encodes to 48 45 4f 43 as observed.',
      'For LOOP the order is O from position 3, L, P, O from position 2. The predicted text is OLPO.',
    ],
  },
];

export function study(id, mode = 'question') {
  if (id === undefined) return exercises.map(({ id, title }) => ({ id, title }));
  const item = exercises.find(row => row.id === id);
  if (!item || !['question', 'hint', 'walkthrough'].includes(mode)) {
    throw new InputError('Choose an ID from study, optionally followed by hint or walkthrough.');
  }
  return { id, [mode]: item[mode] };
}
