const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 4 (Saying no). The postmortem must describe the night the reader just played:
// which door rule and limit were on, when they changed, and where the customers really were.
const ALL = '[data-pol="all"]', CAP = '[data-pol="cap"]', QUOTE = '[data-pol="quote"]', LIMIT = '#lim';
const CAUSE = 'Root cause', ADVICE = 'What would have prevented it';

function open(step, seed = 1) {
  const shop = openLesson('saying-no', { seed });
  shop.step(step);
  shop.speed(10); // one frame = 1 shop second
  return shop;
}
// `from` skips seeds known to draw another card first; without it the search only takes longer.
const drawn = (card, step, rule, from = 1) => openWithIncident('saying-no', card, s => { s.step(step); if (rule) s.press(rule); s.speed(10); s.frames(2); }, { from });
// The planner orders still outside, as the picture shows them ("×12").
const outside = shop => Number(shop.find('text').map(t => t.textContent).find(t => /^×\d+$/.test(t)).slice(1));

// Defect: the title, cause and advice came from the rules on when the planner called, so a
// limit turned on during the incident was missing, and the advice was to turn it on.
test('a per-customer limit turned on midway is in the story, not in the advice to buy one', () => {
  for (const seed of [1, 2]) {
    const shop = open(5, seed);
    shop.frames(30);
    shop.press(LIMIT);
    const pm = shop.nextReport();
    assert.match(pm.title, /cap the line \+ per-customer limit \(on from 5:30\)$/);
    assert.doesNotMatch(pm[CAUSE], /for about 10 minutes almost every regular was turned away/);
    assert.match(pm[CAUSE], /^Until 5:30 nothing limited one customer, and \d of the 40 orders got in\. Then you turned on the per-customer limit/);
    assert.doesNotMatch(pm[ADVICE], /^A per-customer limit|Working as intended/);
    assert.match(pm[ADVICE], /^The same per-customer limit, on from the planner's first order/);
  }
});

test('the limit: never on, on all along, turned off midway, or on too late', () => {
  let pm = open(5).nextReport();
  assert.match(pm.title, /door rule: cap the line$/);
  assert.match(pm[CAUSE], /grabbed every place .* for about 10 minutes almost every regular was turned away/);
  assert.match(pm[ADVICE], /^A per-customer limit/);

  pm = open(6).nextReport();
  assert.match(pm.title, /cap the line \+ per-customer limit$/);
  assert.match(pm[CAUSE], /token bucket let the planner in at 2 a minute/);
  assert.match(pm[ADVICE], /^Working as intended/);

  let shop = open(6);
  shop.frames(120);
  shop.press(LIMIT);
  pm = shop.nextReport();
  assert.match(pm.title, /per-customer limit \(off from 7:00\)/);
  assert.match(pm[CAUSE], /on for only part of the time/);
  assert.doesNotMatch(pm[ADVICE], /Working as intended/);

  shop = drawn('party planner', 4);
  shop.frames(20);
  shop.press(LIMIT);
  pm = shop.nextReport();
  assert.match(pm[ADVICE], /When you turned it on at 15:2\d, all 40 orders were already in/);
  assert.doesNotMatch(pm[CAUSE], /token bucket/);
});

// Same defect, for the door rule.
test('a door rule changed midway is named, and its results are not blamed on the old one', () => {
  let shop = open(5);
  shop.frames(120);
  shop.press(QUOTE);
  let pm = shop.nextReport();
  assert.match(pm.title, /cap the line, then quote the wait from 7:00$/);
  assert.match(pm[CAUSE], /until the door rule changed at 7:00\. Then the rest of the 40 orders went in at once/);
  assert.doesNotMatch(pm[CAUSE], /about 10 minutes/);

  shop = drawn('food blogger', 1, ALL);
  shop.frames(60);
  shop.press(CAP);
  pm = shop.nextReport();
  assert.match(pm.title, /accept everyone, then cap the line from 1:0\d$/);
  assert.doesNotMatch(pm[CAUSE], /Every extra customer was let in/);
  const turned = pm.Impact.match(/\((\d+) turned away fast/)[1];
  assert.ok(turned > 0);
  assert.match(pm[CAUSE], new RegExp(`The door rule changed during the spike\\. ${turned} of the \\d+ got a fast no`));

  shop = drawn('A bus of 30', 1, ALL);
  shop.frames(30);
  shop.press(CAP);
  pm = shop.nextReport();
  assert.match(pm[ADVICE], /new door rule at 0:3\d came too late for this one: the bus was already in line/);
});

// Defect: everyone not finished yet was "still waiting politely outside", also the ones in the kitchen.
test('orders not finished yet are placed where they really are', () => {
  for (const seed of [1, 2]) {
    let shop = open(5, seed);
    let pm = shop.nextReport();
    assert.equal(outside(shop), 0);
    assert.doesNotMatch(pm.Impact, /outside/);
    assert.match(pm.Impact, /· \d+ still in line or in the kitchen\./);

    shop = open(6, seed);
    pm = shop.nextReport();
    const told = Number(pm.Impact.match(/(\d+) still waiting outside/)[1]), inside = Number(pm.Impact.match(/(\d+) still in line or in the kitchen/)[1]);
    assert.ok(Math.abs(told - outside(shop)) <= 1, `${told} told, ${outside(shop)} in the picture`);
    assert.ok(inside <= 13, 'no more than a full line and a full kitchen');
  }
  const bus = drawn('A bus of 30', 2, ALL).nextReport();
  assert.doesNotMatch(bus.Impact, /outside/);
});

// The old story was right on these nights and must still be told.
test('nights with one door rule keep their story', () => {
  assert.match(drawn('A bus of 30', 1, ALL, 9).nextReport()[CAUSE], /The line had no limit\. 30 extra tickets/);
  assert.match(drawn('A bus of 30', 3, null, 6).nextReport()[CAUSE], /The line was capped, so (all|\d+ of the) 30 read the sign and left within seconds/);
  assert.match(drawn('A bus of 30', 4, null, 6).nextReport()[CAUSE], /^The screen showed the wait, so (all|\d+ of the) 30 left at once instead of finding out the hard way/);
  assert.match(drawn('food blogger', 3, null, 16).nextReport()[CAUSE], /^The cap absorbed the spike/);
  assert.match(drawn('food blogger', 4, null, 16).nextReport()[ADVICE], /^Already handled at the door/);
  assert.match(drawn('oven runs slow', 1, ALL).nextReport()[CAUSE], /With no limit on the line, it just got longer/);
  assert.match(open(2).nextReport()[CAUSE], /^The shop said yes to everyone/);
});

test('the slow oven: no advice to do what the wait screen already does, no doubled waits', () => {
  const quote = drawn('oven runs slow', 4, null, 5).nextReport();
  assert.match(quote[ADVICE], /The screen already gives newcomers a longer quote/);
  assert.doesNotMatch(quote[ADVICE], /re-quote/);
  assert.equal(/ran out of patience/.test(quote[CAUSE]), !/ 0 walked out/.test(quote.Impact));
  assert.doesNotMatch(drawn('oven runs slow', 3, null, 5).nextReport()[CAUSE], /doubled/);
});

test('duplicate orders: the copies turned away, baked or still in line add up', () => {
  for (const rule of [ALL, CAP]) {
    const pm = drawn('sent twice', 2, rule).nextReport();
    const [, copies, turned, baked, left] = pm.Impact.match(/^Of the (\d+) copies it sent: (\d+) turned away at the door · (\d+) pizzas? made for nobody · \$\d+ lost(?: · (\d+) still in line or in the kitchen)?\./).map(Number);
    assert.equal(turned + baked + (left || 0), copies);
    if (rule === ALL && left) assert.doesNotMatch(pm[CAUSE], /and got baked/);
  }
});

// Defect: walk-outs were left out. With a roomy cap and little patience the cap "absorbed the
// spike" and there was "nothing more" to do at the door, while nearly everyone waited and left angry.
test('people let in who gave up waiting are in the story, and the advice helps them', () => {
  const impatient = (card, cap, from) => openWithIncident('saying-no', card, s => { s.step(3); s.slide('cap', cap); s.slide('pat', 2); s.speed(10); }, { from }).nextReport();
  for (const [card, cap, from] of [['food blogger', 30, 8], ['food blogger', 5, 8], ['A bus of 30', 30, 6]]) {
    const pm = impatient(card, cap, from), walked = pm.Impact.match(/(\d+) walked out after waiting/)[1];
    assert.ok(walked > 0);
    assert.doesNotMatch(pm.all, /absorbed the spike|Already handled|Nothing more at the door|\b1 of the \d+ were/);
    assert.match(pm[CAUSE], new RegExp(`But ${walked} who got in line gave up after waiting\\.$`));
    assert.match(pm[ADVICE], /^A lower cap or a quoted wait/);
  }
  assert.doesNotMatch(drawn('party planner', 1, ALL, 10).nextReport()[CAUSE], /waited much longer/);
});

// Defect: "the quote rose quickly" on nights when it hardly moved.
test('a blogger under quote the wait: no claim that the quote jumped', () => {
  for (const seed of [8, 31]) {
    const pm = openWithIncident('saying-no', 'food blogger', s => { s.step(4); s.speed(10); }, { from: seed }).nextReport();
    assert.doesNotMatch(pm[CAUSE], /rose quickly/);
    assert.match(pm[CAUSE], /^The screen showed the wait, and newcomers without that much patience left at once/);
  }
});

// Defect: after a switch from one fast no to another, the advice was to say no "from the start".
test('a door rule changed during the spike: advice only for the time everyone was let in', () => {
  const run = (step, next) => {
    const shop = openWithIncident('saying-no', 'food blogger', s => { s.step(step); s.speed(10); }, { from: 8 });
    shop.frames(60);
    shop.press(next);
    return shop.nextReport();
  };
  let pm = run(4, CAP);
  assert.match(pm.title, /quote the wait, then cap the line/);
  assert.doesNotMatch(pm[ADVICE], /Shed load/);
  assert.match(pm[ADVICE], /^Already handled at the door/);
  pm = run(3, ALL); // the cap was on at the start: what was missing is the end
  assert.doesNotMatch(pm[ADVICE], /from the start/);
  assert.match(pm[ADVICE], /^Shed load at the door for the whole spike/);
});

// Defect: the slow oven's cause spoke of old quotes in an empty shop, and of a short line at 30.
test('the slow oven: old quotes only with people inside, and the line as long as it was', () => {
  const at = (step, press, cap, from) => openWithIncident('saying-no', 'oven runs slow', s => {
    s.step(step); if (press) s.press(press); if (cap) s.slide('cap', cap); s.speed(10);
  }, { from }).nextReport();
  let pm = at(1, QUOTE, 0, 2);
  assert.doesNotMatch(pm.all, /People inside had been quoted|Tell the people inside/);
  assert.match(pm[CAUSE], /Nobody was waiting on an old quote/);
  assert.match(at(4, null, 0, 1)[CAUSE], /^People inside had been quoted a wait for a healthy oven/);
  assert.match(at(3, null, 0, 1)[CAUSE], /^The cap held the line to 8 or fewer/);
  pm = at(3, null, 30, 5);
  assert.doesNotMatch(pm[CAUSE], /kept the line short/);
  assert.match(pm[CAUSE], /^The cap held the line to 30 or fewer/);
  pm = at(1, CAP, 30, 2); // the line never filled up
  assert.doesNotMatch(pm[CAUSE], /The cap/);
  assert.match(pm[CAUSE], /^The line still had room for everyone/);
});

// Also on the later list: with everyone let in, the overload report covered an incident's own at once.
test('with everyone let in, an incident still gets its own postmortem', () => {
  const shop = drawn('party planner', 2);
  const pm = shop.nextReport();
  assert.match(pm.title, /party planner/);
  assert.match(shop.nextReport().title, /Game night overload/);
});

test('the overload report blames saying yes only for the time it was the rule', () => {
  const shop = open(3);
  shop.press(ALL);
  const pm = shop.nextReport();
  assert.match(pm.title, /Game night overload · door rule: accept everyone$|cap the line, then accept everyone from 15:0\d$/);
  assert.match(pm[CAUSE], /^From 15:0\d the shop said yes to everyone/);
});

// Random nights: rules and limits pressed at any time, incidents on top of each other.
test('on random nights the title lists the rules in the order they were pressed, and no advice repeats what is on', () => {
  let reports = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const shop = open(1 + seed % 6, seed);
    shop.speed(30);
    let roll = seed * 7919;
    const luck = () => (roll = (roll * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) {
      shop.frames(1);
      if (luck() < 0.02) shop.press('#draw');
      if (luck() < 0.01) shop.press([ALL, CAP, QUOTE][Math.floor(luck() * 3)]);
      if (luck() < 0.01) shop.press(LIMIT);
      const pm = shop.report();
      if (!pm) continue;
      reports++;
      const rule = { all: 'accept everyone', cap: 'cap the line', quote: 'quote the wait' }[shop.find('[data-pol]').find(b => b.getAttribute('aria-pressed') === 'true').dataset.pol];
      const door = pm.title.split('door rule: ')[1].split(' + per')[0].split(', ').at(-1);
      assert.ok(door.includes(rule), `${rule} is on: ${pm.title}`);
      const limitOn = shop.el('lim').getAttribute('aria-pressed') === 'true';
      if (limitOn) assert.match(pm.title, /per-customer limit( \(.*on from [\d:]+\))?$/);
      if (/party planner/.test(pm.title) && limitOn) assert.doesNotMatch(pm[ADVICE], /^A per-customer limit/);
      const lost = pm.Impact.match(/(\d+) orders? lost \((\d+) turned away fast, (\d+) walked/);
      if (lost) assert.equal(+lost[1], +lost[2] + +lost[3]);
      assert.doesNotMatch(pm.all, /undefined|NaN|null|\b0 of the/);
      shop.press('#pmx');
    }
  }
  assert.ok(reports > 15, `${reports} postmortems read`);
});
