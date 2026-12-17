import { fields, InputError } from './notebook.mjs';
import { lessons, reviewWriteup } from './review.mjs';
import { report } from './report.mjs';
import { solve, usesPuzzleInput } from './solver.mjs';
import { train } from './training.mjs';
import { study } from './study.mjs';

export const help = `  Practice
    practice [puzzle]         Start or resume a synthetic puzzle
    challenges                Browse the ten puzzles
    hint <puzzle> [1|2]       Get one clue
    answer <puzzle>           Check a practice answer from standard input
    train [logic]             Test the core solver or the rearrangement rules
    study [topic]             Browse seven exercises or see one question
    study <topic> hint        Reveal just the first clue
    study <topic> walkthrough Show the rule, trace and limitations
    solve <puzzle|all>        Show worked solutions to the practice puzzles
    solve decode              Decode printable text from JSON with text and layers
    solve coordinates         Format JSON with latitude, longitude and streets
    solve rearrange           Infer tile positions from pairs, query and optional holdout
    review                    Review a sanitized write-up from standard input
    lessons [topic]           Browse known bug concepts

  Notebook
    programs                  List programs by deadline
    program <id>              Show rules, reward and status
    add-program               Record a program
    edit-program <id>         Update a program
    findings [program-id]     List documented findings
    finding <id>              Show a finding
    add-finding               Record a documented finding
    edit-finding <id>         Update a finding
    report <id>               Save a local Markdown draft
    verify <id>               Check the saved draft against current facts

  Coach
    status                    Show score and next steps
    ./flag-hunter binwalk     Check local Binwalk from the shell with a fixed sample
    help                      Show this guide
    quit                      Leave the interactive coach

  In a terminal, run ./flag-hunter for guided forms. For scripts use
  ./flag-hunter --json <command> and send form data as JSON on stdin.`;

function dashboard(book) {
  const items = book.practice();
  const solved = items.filter(item => item.solved);
  const next = items.find(item => !item.solved && (item.attempts || item.hints)) ?? items.find(item => !item.solved);
  const programs = book.programs();
  const findings = book.findings();
  const draft = findings.find(item => item.status === 'draft');
  const deadline = programs.find(item => item.deadline && item.status === 'open');
  const suggestions = [];
  if (next) suggestions.push('Try “' + next.title + '” with practice ' + next.id + '.');
  else suggestions.push('All puzzles solved. Use lessons to revisit a concept.');
  if (deadline) {
    const today = new Date().toISOString().slice(0, 10);
    const verb = deadline.deadline < today ? 'Check the elapsed deadline' : 'Review the deadline';
    suggestions.push(verb + ' for program #' + deadline.id + ' (' + deadline.deadline + ').');
  }
  if (draft) suggestions.push('Review draft #' + draft.id + ' with finding ' + draft.id + '.');
  if (!programs.length) suggestions.push('Use add-program to track published rules and rewards.');
  return {
    solved: solved.length, total: items.length,
    score: solved.reduce((sum, item) => sum + item.points, 0),
    available: items.reduce((sum, item) => sum + item.points, 0),
    programs: programs.length, findings: findings.length, next: next?.id ?? null, suggestions,
  };
}

function parseForm(input) {
  try {
    return JSON.parse(input);
  } catch {
    throw new InputError('Supply a JSON object on stdin, or run ./flag-hunter for guided forms.');
  }
}

const arity = {
  help: [0], status: [0], challenges: [0], practice: [0, 1], hint: [1, 2], answer: [1],
  train: [0, 1], solve: [1], study: [0, 1, 2],
  review: [0], lessons: [0, 1], programs: [0], program: [1], findings: [0, 1], finding: [1],
  'add-program': [0], 'edit-program': [1], 'add-finding': [0], 'edit-finding': [1],
  report: [1], verify: [1],
};

export function validateCommand([cmd, ...args]) {
  if (!Object.hasOwn(arity, cmd) || !arity[cmd].includes(args.length)) {
    throw new InputError('Check the command and its arguments with help.');
  }
}

export function run(book, folder, words, input = '') {
  validateCommand(words);
  const [cmd, id, level] = words;
  switch (cmd) {
    case 'help': return help;
    case 'train': return train(id);
    case 'study': return study(id, level);
    case 'solve': return solve(id, usesPuzzleInput(id) ? parseForm(input) : undefined);
    case 'status': return dashboard(book);
    case 'challenges': return book.practice();
    case 'practice': {
      const next = id ?? dashboard(book).next;
      if (!next) return { complete: true };
      const { title, topic, points, prompt } = book.puzzle(next);
      return { id: next, title, topic, points, prompt };
    }
    case 'hint': return book.hint(id, level);
    case 'answer': return book.answer(id, input);
    case 'review':
      if (!input.trim()) throw new InputError('Supply a sanitized write-up as text.');
      return reviewWriteup(input);
    case 'lessons': {
      if (!id) return lessons.map(({ id, title }) => ({ id, title }));
      const lesson = lessons.find(item => item.id === id);
      if (!lesson) throw new InputError('Choose a topic from lessons.');
      return lesson;
    }
    case 'programs': return book.programs();
    case 'findings': return book.findings(id);
    case 'program':
    case 'finding': return book.get(cmd, id);
    case 'add-program':
    case 'edit-program':
    case 'add-finding':
    case 'edit-finding': {
      const kind = cmd.split('-')[1];
      const saved = book.save(kind, parseForm(input), id);
      return { kind, id: saved.id, version: saved.version };
    }
    case 'verify':
    case 'report': return report(folder, book.snapshot(id), cmd === 'verify');
  }
}

function describe(lesson) {
  return lesson.title + '\n' + lesson.explanation + '\n' + lesson.prevention;
}

function solutionText(result) {
  if ('ruleCount' in result) {
    const label = { candidate: 'Predicted output', uncertain: 'Multiple possible outputs', contradictory: 'Conflicting examples' };
    const prediction = result.value === null ? '' : '  ' + JSON.stringify(result.value);
    return [label[result.status] + prediction, ...result.steps].join('\n');
  }
  const title = result.id ? result.id + '  ·  verified by the local grader'
    : result.status === 'candidate' ? 'Unverified candidate' : 'Uncertain  ·  flag withheld';
  const value = result.flag ?? result.value;
  return [title, ...result.steps.map(step => '  ' + step), ...(value ? [value] : [])].join('\n');
}

export function format(cmd, result) {
  switch (cmd) {
    case 'help': return result;
    case 'solve': return Array.isArray(result) ? result.map(solutionText).join('\n\n') : solutionText(result);
    case 'study':
      return Array.isArray(result) ? result.map(item => item.id.padEnd(12) + item.title).join('\n')
        : result.question ?? result.hint ?? result.walkthrough.join('\n');
    case 'train':
      return [
        result.passed + '/' + result.total + ' offline checks passed. Practice score unchanged.',
        ...result.checks.map(item => (item.passed ? '[pass] ' : '[fail] ') + item.id),
      ].join('\n');
    case 'status':
      return [
        result.solved + '/' + result.total + ' solved  ·  ' + result.score + '/' + result.available +
          ' points  ·  ' + result.programs + ' programs  ·  ' + result.findings + ' findings',
        ...result.suggestions.map(text => '  ' + text),
      ].join('\n');
    case 'challenges':
      return result.map(row => (row.solved ? '[done] ' : '[    ] ') + row.id.padEnd(12) +
        row.title + '  ·  ' + row.topic + '  ·  ' + row.points + ' pts').join('\n');
    case 'practice':
      if (result.complete) return 'All puzzles solved. Choose a puzzle ID to replay.';
      return result.title + '  ·  ' + result.id + '  ·  ' + result.points + ' pts\n' + result.prompt;
    case 'hint': return 'Hint ' + result.level + '  ' + result.text;
    case 'answer': return (result.correct ? 'Correct!  +' + result.awarded + ' points\n' : '') + result.feedback;
    case 'lessons':
      return Array.isArray(result) ? result.map(row => row.id.padEnd(20) + row.title).join('\n') : describe(result);
    case 'review':
      return [
        'Sections covered  ' + (result.present.join(', ') || 'None identified'),
        ...result.questions.map((question, i) => '  ' + result.missing[i] + ' — ' + question),
        result.lessons.length ? 'Named concepts for study' : 'No glossary terms recognized. Browse lessons for more.',
        ...result.lessons.map(describe),
      ].join('\n\n');
    case 'programs':
      return result.map(row => '#' + row.id + '  ' + row.name + '  ·  ' + row.status + '  ·  ' +
        (row.deadline || 'No deadline') + '  ·  ' + (row.reward || 'Reward unspecified')).join('\n') ||
        'No programs yet. Use add-program.';
    case 'findings':
      return result.map(row => '#' + row.id + '  ' + row.title + '  ·  ' + row.status + '  ·  Program #' + row.programId)
        .join('\n') || 'No findings here yet. Use add-finding.';
    case 'program':
    case 'finding':
      return [cmd + ' #' + result.id + '  ·  version ' + result.version,
        ...Object.entries(fields[cmd]).map(([key, field]) => field.label + '  ' + (result[key] || 'Unknown'))].join('\n');
    case 'report':
    case 'verify':
      return [(result.created ? 'Saved and verified ' : 'Verified ') + result.file,
        result.missing.length ? 'Still unknown  ' + result.missing.join(', ') : 'All sections filled.',
        'Review locally before sharing. Nothing was submitted.'].join('\n');
    default:
      return 'Saved ' + result.kind + ' #' + result.id + '  ·  version ' + result.version;
  }
}
