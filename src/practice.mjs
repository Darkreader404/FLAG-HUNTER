// These are fictional puzzles. Keep the answer key out of the displayed catalog.
const puzzles = [
  {
    id: 'postcards', title: 'Postcards from orbit', topic: 'Ordering', points: 50,
    prompt: 'Four postcards landed out of order. Read the first letter of each place in stamp order, starting at 1. The stamps read 4 North, 2 Orbit, 1 Marina, 3 Oasis. Submit the word as FLAG{WORD}.',
    hints: ['The numbers tell you where to put the cards.', 'Start with Marina, then Orbit.'],
    answer: 'MOON',
    explanation: 'Marina, Orbit, Oasis and North give M, O, O, N. The stamp preserves the original order even when delivery scrambles it.',
  },
  {
    id: 'turnstile', title: 'Last seat', topic: 'QA', points: 50,
    prompt: 'A capsule takes groups of 1 to 8 riders, inclusive. The test plan calls for the minimum, maximum, and one value immediately outside each end. The team tried 0, 1, 5 and 9. Submit the missing group size as FLAG{NUMBER}.',
    hints: ['Sketch the allowed interval.', 'The largest valid group should still get a ticket.'],
    answer: '8',
    explanation: 'The four boundary cases are 0, 1, 8 and 9. A middle value like 5 cannot tell you whether the last seat is bookable.',
  },
  {
    id: 'beacon', title: 'Amber beacon', topic: 'Encoding', points: 75,
    prompt: 'The beacon spells a word using hexadecimal ASCII bytes 54 49 44 45. Capital A is hex 41 and capital Z is hex 5A. Submit the word as FLAG{WORD}.',
    hints: ['Hexadecimal counts from 0 through 9, then A through F.', 'Hex 50 is P. Count four more letters for the first byte.'],
    answer: 'TIDE',
    explanation: 'Hex 54, 49, 44 and 45 are decimal 84, 73, 68 and 69. Following the ASCII alphabet from 65 gives TIDE.',
  },
  {
    id: 'lamps', title: 'Flickering lamps', topic: 'Integrity', points: 75,
    prompt: 'Each lamp has five readings and a final check digit, the ones digit of their sum. The logs are A 623045, B 410566 and C 813029. Only one check digit is wrong. Submit the lamp letter and corrected digit together as FLAG{X0}.',
    hints: ['Separate the sixth digit from the other five.', 'For A, the readings add up to 15, so 5 is correct.'],
    answer: 'C4',
    explanation: 'The three sums are 15, 16 and 14. A and B end in the correct digits. C needs a 4 instead of a 9.',
  },
  {
    id: 'dispatch', title: 'Around the clock', topic: 'Ordering', points: 100,
    prompt: 'These dispatches went out on the same day in every listed time zone. E at 08:12 UTC, R at 04:18 UTC−04:00, H at 13:35 UTC+05:30, O at 10:26 UTC+02:00. Submit the letters from earliest to latest as FLAG{WORD}.',
    hints: ['Convert every local time to UTC before sorting.', 'Subtract the signed offset. A negative offset moves the UTC clock forward.'],
    answer: 'HERO',
    explanation: 'In UTC, H left at 08:05, E at 08:12, R at 08:18 and O at 08:26. Keeping the half hour in H’s offset matters.',
  },
  {
    id: 'echoes', title: 'Echoes in the tank', topic: 'QA', points: 100,
    prompt: 'A tank starts with 2 liters. Its meter sometimes repeats a message with the same ID. Apply each ID once. The changes in liters are a +14, b +8, a +14, c −4, d +8, b +8. Submit the final volume as FLAG{NUMBER}.',
    hints: ['Cross out later copies of an ID.', 'The two changes labeled b and d both count even though their amounts match.'],
    answer: '28',
    explanation: 'The four distinct events give 2 + 14 + 8 − 4 + 8 = 28. Tracking IDs keeps a retry from changing the total twice.',
  },
  {
    id: 'lockers', title: 'One true label', topic: 'Logic', points: 100,
    prompt: 'One locker holds a medal. Exactly one label is true. A says “It is in B.” B says “It is outside C.” C says “It is in A or D.” D says “It is in C.” Submit the locker holding the medal as FLAG{LETTER}.',
    hints: ['Look for two labels that contradict each other.', 'Exactly one of B and D always tells the truth. What does that imply about A and C?'],
    answer: 'C',
    explanation: 'B and D make opposite claims, so A and C must both be false. That rules out lockers B, A and D. The medal is in C, and D has the true label.',
  },
  {
    id: 'loom', title: 'Signal loom', topic: 'Encoding', points: 125,
    prompt: 'A loom weaves runs of identical bits, alternating between 1 and 0, starting with 1. The run lengths are 3, 2, 4, 1, 1, 4. Read positions 2, 5, 8, 11 and 14 from the left, counting from 1. Submit the five bits as FLAG{BITS}.',
    hints: ['Each number says how many copies of the current bit to weave.', 'The first two runs give 11100. Mark every third position starting at the second.'],
    answer: '10110',
    explanation: 'The runs expand to 111 00 1111 0 1 0000. The chosen positions carry 1, 0, 1, 1 and 0.',
  },
  {
    id: 'ferry', title: 'The night ferry', topic: 'Logic', points: 150,
    prompt: 'Start at pier A and take each one-way crossing exactly once. Collect the letter in parentheses on each crossing. Routes are B→E (R), C→B (E), D→C (T), A→B (L), E→F (N), C→D (N), B→C (A). Submit the seven letters in travel order as FLAG{WORD}.',
    hints: ['Find the pier with no outgoing route. Save its incoming crossing for last.', 'Leaving B for E ends the journey soon. Likewise, finish the detour to D before returning from C to B.'],
    answer: 'LANTERN',
    explanation: 'The only full route is A→B→C→D→C→B→E→F. The two detours must finish before the ferry leaves their starting piers for the last time.',
  },
  {
    id: 'mosaic', title: 'The broken mosaic', topic: 'Integrity', points: 175,
    prompt: 'Every row and column should have an even number of ones. One tile flipped. Rows are A 10100, B 01111, C 11000, D 01110, E 01001. Columns run from 1 to 5 left to right. Submit the bad coordinate and the repaired five-bit row, like FLAG{A1_00000}.',
    hints: ['A flipped tile changes the parity of its row and its column.', 'Intersect the odd row and odd column. Flip only that bit and preserve any leading zeros.'],
    answer: 'D3_01010',
    explanation: 'Row D and column 3 each have three ones. Changing D3 to zero restores row D to 01010 and gives every row and column even parity.',
  },
];

export const challenges = Object.freeze(puzzles.map(({ answer, explanation, ...challenge }) => {
  Object.freeze(challenge.hints);
  return Object.freeze(challenge);
}));

export function checkAnswer(id, answer) {
  const puzzle = puzzles.find(item => item.id === id);
  if (!puzzle) return { correct: false, feedback: 'Choose a puzzle from the practice list.' };

  const flag = typeof answer === 'string' ? answer.trim() : '';
  if (!/^FLAG\{[A-Z0-9_]+\}$/i.test(flag)) {
    return { correct: false, feedback: 'Use FLAG{...} with letters, digits or underscores inside.' };
  }
  if (flag.toUpperCase() !== `FLAG{${puzzle.answer}}`) {
    return { correct: false, feedback: 'That answer did not match. Try again or ask for a hint.' };
  }
  return { correct: true, feedback: puzzle.explanation };
}
