/* node tests/cron.test.cjs */
const assert = require('node:assert/strict');
const cron = require('../cron.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

function local(y, mo, d, h, mi) {
  return new Date(y, mo - 1, d, h || 0, mi || 0, 0, 0);
}

function stamp(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' +
    String(date.getDate()).padStart(2, '0') + ' ' +
    String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

test('reads a step, a range and a weekday range', () => {
  const p = cron.parse('*/15 9-17 * * 1-5');
  assert.deepEqual(p.fields.minute.values, [0, 15, 30, 45]);
  assert.deepEqual(p.fields.hour.values, [9, 10, 11, 12, 13, 14, 15, 16, 17]);
  assert.deepEqual(p.fields.dow.values, [1, 2, 3, 4, 5]);
  assert.equal(p.fields.dom.wildcard, true);
});

test('next runs skip the weekend', () => {
  const p = cron.parse('*/15 9-17 * * 1-5');
  const runs = cron.nextRuns(p, local(2026, 12, 12, 10, 44), 3);
  assert.equal(stamp(runs[0]), '2026-12-14 09:00');
  assert.equal(stamp(runs[1]), '2026-12-14 09:15');
  assert.equal(stamp(runs[2]), '2026-12-14 09:30');
});

test('a daily schedule keeps its time', () => {
  const p = cron.parse('0 9 * * *');
  const runs = cron.nextRuns(p, local(2026, 12, 12, 10, 44), 2);
  assert.equal(stamp(runs[0]), '2026-12-13 09:00');
  assert.equal(stamp(runs[1]), '2026-12-14 09:00');
});

test('29 February waits for a leap year', () => {
  const p = cron.parse('0 0 29 2 *');
  const runs = cron.nextRuns(p, local(2026, 1, 1, 0, 0), 2);
  assert.equal(stamp(runs[0]), '2028-02-29 00:00');
  assert.equal(stamp(runs[1]), '2032-02-29 00:00');
});

test('day of month and day of week match either way', () => {
  const p = cron.parse('0 0 13 * 5');
  const runs = cron.nextRuns(p, local(2026, 12, 1, 0, 0), 3);
  // Friday 4 Dec, Friday 11 Dec, Sunday 13 Dec
  assert.equal(stamp(runs[0]), '2026-12-04 00:00');
  assert.equal(stamp(runs[1]), '2026-12-11 00:00');
  assert.equal(stamp(runs[2]), '2026-12-13 00:00');
});

test('7 and 0 both mean Sunday', () => {
  assert.deepEqual(cron.parse('0 0 * * 7').fields.dow.values, [0]);
  assert.deepEqual(cron.parse('0 0 * * 0').fields.dow.values, [0]);
  assert.deepEqual(cron.parse('0 0 * * sun').fields.dow.values, [0]);
});

test('names work for months and weekdays', () => {
  assert.deepEqual(cron.parse('0 12 * * mon-fri').fields.dow.values, [1, 2, 3, 4, 5]);
  assert.deepEqual(cron.parse('0 0 1 JAN *').fields.month.values, [1]);
});

test('a start value with a step runs to the end of the field', () => {
  assert.deepEqual(cron.parse('5/15 * * * *').fields.minute.values, [5, 20, 35, 50]);
});

test('macros expand to the five fields', () => {
  const p = cron.parse('@daily');
  assert.equal(p.expression, '0 0 * * *');
  assert.equal(p.macro, '@daily');
});

test('a schedule that can never run returns nothing', () => {
  const p = cron.parse('0 0 31 2 *');
  assert.deepEqual(cron.nextRuns(p, local(2026, 1, 1, 0, 0), 5), []);
});

test('next runs are in order with no duplicates', () => {
  const p = cron.parse('0 12 * * 1-5');
  const runs = cron.nextRuns(p, local(2026, 12, 12, 0, 0), 20);
  for (let i = 1; i < runs.length; i++) {
    assert.ok(runs[i].getTime() > runs[i - 1].getTime(), 'runs must increase');
  }
});

test('plain-words sentences', () => {
  assert.equal(cron.describe(cron.parse('0 9 * * *')).summary, 'At 09:00, every day.');
  assert.equal(cron.describe(cron.parse('*/5 * * * *')).summary, 'Every 5 minutes, every day.');
  assert.equal(cron.describe(cron.parse('0 0 1 * *')).summary, 'At 00:00, on the 1st of the month.');
  assert.equal(cron.describe(cron.parse('0 18 * * 0')).summary, 'At 18:00, on Sunday.');
  assert.equal(
    cron.describe(cron.parse('*/15 9-17 * * 1-5')).summary,
    'Every 15 minutes during hours 09 through 17, on Monday through Friday.'
  );
  assert.match(cron.describe(cron.parse('0 0 13 * 5')).notes[0], /either one matches/);
});

test('bad expressions explain themselves', () => {
  const cases = [
    ['60 * * * *', /outside the minute range/],
    ['*/0 * * * *', /step/],
    ['* * *', /five fields/],
    ['0 0 32 * *', /outside the day of month range/],
    ['mon * * * *', /not a valid minute value/],
    ['0 0 * * 9', /outside the day of week range/],
    ['10-5 * * * *', /runs backwards/],
    ['', /Type a cron expression/]
  ];
  for (const [expression, pattern] of cases) {
    assert.throws(() => cron.parse(expression), pattern, expression);
  }
});

console.log('\n' + passed + ' tests passed');
