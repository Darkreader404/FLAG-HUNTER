import { InputError } from './notebook.mjs';

function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(key => !['pairs', 'query', 'holdout'].includes(key)) ||
      !Array.isArray(data.pairs) || !data.pairs.length || data.pairs.length > 10) {
    throw new InputError('Supply one to ten example pairs, a query and an optional holdout pair.');
  }
  const tiles = text => typeof text === 'string' && /^[\x20-\x7e]{1,8}$/.test(text);
  if (!tiles(data.query)) throw new InputError('Use one to eight printable ASCII tiles for the query.');
  const examples = Object.hasOwn(data, 'holdout') ? [...data.pairs, data.holdout] : data.pairs;
  for (const pair of examples) {
    if (!Array.isArray(pair) || pair.length !== 2 || !tiles(pair[0]) || !tiles(pair[1]) ||
        pair[0].length !== data.query.length || pair[1].length !== data.query.length) {
      throw new InputError('Each pair must contain two printable ASCII strings as long as the query.');
    }
  }
}

// Match source positions, not symbols. Two identical tiles can still move separately.
function inferRules(pairs, width) {
  const positions = Array.from({ length: width }, (_, i) => i);
  const choices = positions.map(to => positions.filter(from =>
    pairs.every(([input, output]) => input[from] === output[to])));
  const rules = [];
  function extend(order) {
    if (order.length === width) {
      rules.push(order);
      return;
    }
    for (const source of choices[order.length]) {
      if (!order.includes(source)) extend([...order, source]);
    }
  }
  extend([]);
  return rules;
}

const apply = (order, input) => order.map(i => input[i]).join('');
const describe = order => order.map(i => i + 1).join(', ');

export function solveRearrange(data) {
  validate(data);
  const { pairs, query, holdout } = data;
  let rules = inferRules(pairs, query.length);
  const steps = [`Replaying the examples leaves ${rules.length} possible position order${rules.length === 1 ? '' : 's'}.`];
  if (holdout && rules.length) {
    const [input, output] = holdout;
    const before = rules.length;
    rules = rules.filter(rule => apply(rule, input) === output);
    if (pairs.some(([source]) => input === source)) {
      steps.push(rules.length ? 'The holdout repeats an example. It is a replay.' :
        'The holdout gives a different output for an input already seen.');
    } else if (!rules.length) {
      steps.push('Every fitting order fails on the new holdout.');
    } else if (rules.length < before) {
      steps.push(`The new holdout narrows the choices to ${rules.length}. It helped refine the rule.`);
    } else {
      steps.push('The new holdout independently matches the prediction of every fitting order.');
    }
  }

  const ruleCount = rules.length;
  if (!ruleCount) {
    steps.push('No single rearrangement fits all the observations. Check the example pairs.');
    return { status: 'contradictory', flag: null, value: null, steps, ruleCount };
  }
  const first = rules[0];
  const value = apply(first, query);
  const other = rules.find(rule => apply(rule, query) !== value);
  if (other) {
    for (const rule of [first, other]) {
      steps.push(`Reading positions ${describe(rule)} gives ${JSON.stringify(apply(rule, query))}.`);
    }
    const probe = (query.startsWith('A') ? '12345678' : 'ABCDEFGH').slice(0, query.length);
    steps.push(`What output does "${probe}" give? Its distinct tiles distinguish the orders.`);
    return { status: 'uncertain', flag: null, value: null, steps, ruleCount };
  }
  if (ruleCount === 1) {
    steps.push(`Read input positions ${describe(first)}, counting from 1.`);
  } else {
    steps.push(`All ${ruleCount} orders agree on this query. The rule itself is still ambiguous.`);
  }
  if (pairs.some(([source]) => source === query) || holdout?.[0] === query) {
    steps.push('This query replays a supplied observation.');
  }
  return { status: 'candidate', flag: null, value, steps, ruleCount };
}
