const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 12 (Premade dough). The postmortem must fit the fridge the shop really had while
// the trouble lasted, or the fact that it had none.
const COALESCE = '[data-g="coal"]', JITTER = '[data-g="jit"]', RANDOM = '[data-ev="0"]', THROW_OUT = '#inval';
const CAUSE = 'Root cause', ADVICE = 'What would have prevented it', WHAT = 'What happened';

const draw = (card, slots = 0, presses = [], from = 1) => openWithIncident('premade-dough', card, shop => {
  shop.speed(30); // one frame = 3 shop seconds
  if (slots) { shop.slide('size', slots); shop.frames(60); }
  for (const p of presses) shop.press(p);
}, { from });
const count = (words, what) => Number(words.match(new RegExp(`(\\d+) ${what}`))?.[1] ?? 0);

// Defect: with no fridge the postmortem said "The fridge still held the old dough" and
// advised throwing out the old tray.
test('a recipe change in a shop with no fridge has no old tray in its story', () => {
  for (const from of [1, 30, 60]) {
    const pm = draw('recipe changed', 0, [], from).nextReport();
    assert.match(pm.Impact, / 0 pizzas on an old recipe/);
    assert.doesNotMatch(pm.all, /still held the old dough|The fridge doesn't hear|^Throw out the old tray/);
    assert.match(pm[WHAT], /no fridge, so it held no old dough/);
    assert.match(pm[ADVICE], /^Nothing to prevent this time/);
  }
});

// Defect: with no fridge the 6:00 card said every tray had been stocked at once, and told
// "55 truck trips, 81 of them" duplicates.
test('the 6:00 card in a shop with no fridge stocks no trays, and its trips add up', () => {
  for (const from of [1, 30, 60]) {
    const pm = draw('made at 6:00', 0, [], from).nextReport();
    assert.doesNotMatch(pm.all, /Every tray had been stocked|trays went off|\d+ of them|staggers? expiry/);
    assert.match(pm[WHAT], /no fridge, so there were no trays/);
    assert.match(pm[CAUSE], /nothing could go off/);
    assert.match(pm[ADVICE], /^A fridge/);
    const trips = count(pm.Impact, 'truck trips?'), duplicates = count(pm[CAUSE], 'duplicate trips?');
    assert.match(pm[CAUSE], new RegExp(`sent ${trips} truck trips`));
    if (duplicates > trips) assert.match(pm[CAUSE], /asked for .* more than the warehouse could even send/);
  }
});

test('the usual stories are still told', () => {
  let pm = draw('recipe changed', 5).nextReport();
  assert.match(pm[WHAT], /The fridge still held the old dough/);
  assert.match(pm[CAUSE], /doesn't hear about recipe changes/);
  assert.match(pm[ADVICE], /^Throw out the old tray/);
  pm = draw('made at 6:00', 5).nextReport();
  assert.match(pm[WHAT], /^Every tray had been stocked at the same moment.*went off together/);
  assert.match(pm[ADVICE], /^Cheap guards: let one cook fetch .*; and stagger expiry/);
  pm = draw('made at 6:00', 5, [COALESCE, JITTER]).nextReport();
  assert.match(pm[CAUSE], /kept it to one truck per kind/);
  assert.match(pm[ADVICE], /^Both guards were on/);
  pm = draw('Power cut', 5).nextReport();
  assert.match(pm[CAUSE], /a cold cache.*warm-up/);
  pm = draw('viral', 5).nextReport();
  assert.match(pm[ADVICE], /\(LRU\) adapted on its own/);
  pm = draw('viral', 4, [RANDOM]).nextReport();
  assert.match(pm[ADVICE], /^Throw out the tray used longest ago/);
});

// Defect: with no fridge the postmortem said "A power cut emptied the fridge".
test('a power cut in a shop with no fridge empties nothing', () => {
  const pm = draw('Power cut').nextReport();
  assert.match(pm[CAUSE], /the power cut changed nothing/);
  assert.doesNotMatch(pm[WHAT], /emptied the fridge/);
});

test('throwing out the old tray is told, with the old pizzas sold before that', () => {
  const shop = draw('recipe changed', 5);
  shop.until('an old-recipe pizza is sold', () => !/old recipe \$0/.test(shop.text('sMb')));
  shop.press(THROW_OUT);
  const pm = shop.nextReport();
  assert.match(pm[CAUSE], /A cook threw out the old Margherita tray/);
  assert.equal(count(pm[CAUSE], 'pizzas? went out'), count(pm.Impact, 'pizzas? on an old recipe'));
});

// Defect: the story used the setup that was on a minute after the trouble.
test('a fridge or a guard added after the trouble is not in its story', () => {
  let shop = draw('recipe changed');
  shop.frames(65); // the three minutes are over
  shop.slide('size', 5);
  let pm = shop.nextReport();
  assert.match(pm.title, /· no fridge$/);
  assert.match(pm[CAUSE], /There is no fridge/);

  shop = draw('made at 6:00', 5);
  shop.frames(45);
  shop.press(COALESCE);
  shop.press(JITTER);
  pm = shop.nextReport();
  assert.doesNotMatch(pm.all, /Both guards were on|kept it to one truck/);
  assert.match(pm[ADVICE], /^Cheap guards/);
});

test('a guard or a fridge added during the trouble is told as half the story', () => {
  let shop = draw('made at 6:00', 5);
  shop.frames(20);
  shop.press(COALESCE);
  let pm = shop.nextReport();
  assert.match(pm.title, /one cook fetches \(from \d+:\d\d\)/);
  assert.match(pm[CAUSE], /for only part of it/);

  shop = draw('Power cut');
  shop.frames(10);
  shop.slide('size', 4);
  pm = shop.nextReport();
  assert.match(pm.title, /no fridge, then 4 slots/);
  assert.match(pm[CAUSE], /no fridge when the power went.*The fridge you bought at 1:\d\d/);
});

const step = (n, seed) => { const shop = openLesson('premade-dough', { seed }); shop.step(n); return shop; };
const clock = shop => shop.text('clock').match(/\d+:\d\d/)[0];

// Defect: a truck loaded before the change brought the old dough back after it was thrown out,
// 37 more old pizzas were sold, and the report said "Throwing out the old tray worked".
test('an old tray that comes back after being thrown out is told', () => {
  let shop = step(4, 501);
  shop.frames(3);
  shop.press(THROW_OUT);
  shop.speed(30);
  let pm = shop.nextReport();
  assert.ok(count(pm.Impact, 'pizzas? on an old recipe') > 10, 'the old dough really came back');
  assert.doesNotMatch(pm.all, /Throwing out the old tray worked|so the next order fetched the new recipe/);
  assert.match(pm[CAUSE], /loaded before the change brought the old dough back/);
  assert.match(pm[ADVICE], /look again 10 s later/);

  shop = step(4, 1);
  shop.speed(5);
  shop.frames(40); // no old truck is on the road any more
  shop.press(THROW_OUT);
  pm = shop.nextReport();
  assert.match(pm[ADVICE], /^Throwing out the old tray worked/);
});

// Defect: "The fridge still held the old dough" stood above "There was no old copy to serve".
test('an old tray thrown out at once, even while paused, was still there', () => {
  const paused = step(4, 1);
  paused.press('#play');
  paused.press(THROW_OUT);
  paused.press('#play');
  const shrunk = step(4, 1);
  shrunk.press('#play');
  shrunk.slide('size', 0);
  shrunk.press('#play');
  for (const shop of [paused, shrunk]) {
    shop.speed(30);
    const pm = shop.nextReport();
    assert.match(pm[WHAT], /still held the old dough/);
    assert.doesNotMatch(pm.all, /There was no old copy|There is no fridge|Nothing to prevent this time/);
  }
});

// Defect: "LRU kept it" (or "random eviction left it alone") was said of a Kimchi tray that had gone off.
test('a Kimchi tray that went off is not told as kept', () => {
  for (const [slots, presses] of [[5, []], [8, []], [8, [RANDOM]]]) {
    const shop = draw('viral', slots, ['[data-ttl="60"]', ...presses]);
    let had = false, gone = false;
    while (!shop.report()) {
      const has = shop.find('#map text').some(t => t.textContent === 'Kimchi' && t.getAttribute('font-size') === '10.5');
      if (had && !has) gone = true;
      had = has;
      shop.frames(1);
    }
    assert.ok(gone, 'the tray really was gone for a while');
    assert.doesNotMatch(shop.report()[CAUSE], /LRU kept it|leave it alone/);
  }
});

// Defect: "every order was a miss while the power was off", though the 6:00 card had put dough back.
test('a power cut with dough put back in the fridge is not told as all misses', () => {
  for (let seed = 1; ; seed++) {
    assert.ok(seed < 100, 'the 6:00 card is drawn during some power cut');
    const shop = step(5, seed);
    shop.frames(20);
    shop.press('#draw');
    if (!shop.text('incT').includes('made at 6:00')) continue;
    shop.frames(20);
    assert.match(shop.text('map'), /power off/);
    assert.match(shop.text('map'), /✓ fridge/, 'an order found dough during the cut');
    shop.speed(30);
    const pm = shop.nextReport();
    assert.doesNotMatch(pm[CAUSE], /every order was a miss/);
    assert.match(pm[CAUSE], /every order misses until there is dough in it again/);
    break;
  }
});

// Defect: any later change of the fridge's size was told as the moment it was bought.
test('the report knows when the fridge was bought and when it was given up', () => {
  let shop = draw('viral');
  shop.speed(5);
  shop.frames(60);
  const bought = clock(shop);
  shop.slide('size', 3);
  shop.frames(200);
  shop.slide('size', 6);
  shop.speed(30);
  assert.match(shop.nextReport()[CAUSE], new RegExp(`You bought one at ${bought}\\.`));

  shop = draw('Power cut');
  shop.speed(5);
  shop.frames(10);
  const first = clock(shop);
  shop.slide('size', 3);
  shop.frames(40);
  const last = clock(shop);
  shop.slide('size', 0);
  shop.speed(30);
  const pm = shop.nextReport();
  assert.match(pm[CAUSE], new RegExp(`The fridge you bought at ${first} .*You gave the fridge up at ${last},`));
  assert.doesNotMatch(pm.title, /· no fridge/);
});

// Defect: with a single slot there is nothing to choose, but the report advised LRU, praised it, or staggered one tray.
test('a one-slot fridge gets advice that can help it', () => {
  for (const presses of [[], [RANDOM]]) {
    const pm = draw('viral', 1, presses).nextReport();
    assert.match(pm[CAUSE], /thrown out again to make room \d+ times\./);
    assert.doesNotMatch(pm[ADVICE], /LRU/);
    assert.match(pm[ADVICE], /^More slots/);
  }
  for (const presses of [[], [COALESCE]]) {
    const pm = draw('made at 6:00', 1, presses).nextReport();
    assert.doesNotMatch(pm[WHAT] + pm[CAUSE] + pm[ADVICE], /stagger|together|Every tray|Both guards/);
  }
});

// Defect: a power cut had emptied the fridge, but the 6:00 report blamed the rush and never named the cut.
test('a power cut just before the trays go off is named in the 6:00 story', () => {
  for (let seed = 1; ; seed++) {
    assert.ok(seed < 100, 'the power cut is drawn in some step 6');
    const shop = step(6, seed);
    shop.frames(20);
    shop.press('#draw');
    if (!shop.text('incT').includes('Power cut')) continue;
    shop.speed(30);
    let pm = shop.nextReport();
    while (!/^⏰/.test(pm.title)) pm = shop.nextReport();
    assert.doesNotMatch(pm[CAUSE], /the rush did most of this/);
    assert.match(pm[CAUSE], /^A power cut emptied the fridge before the trays could go off/);
    break;
  }
});

// Defect: the longest wait and the queue were read once per picture, so at 30x the report missed the peaks.
test('the longest wait is the same at any speed', () => {
  const at = speed => { const shop = step(5, 1); shop.speed(speed); return shop.nextReport().Impact.match(/longest wait \S+ \S+/)[0]; };
  assert.equal(at(30), at(1));
});

test('whatever is pressed, the words agree with the counts', () => {
  let reports = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const shop = openLesson('premade-dough', { seed });
    shop.step(1 + seed % 6);
    shop.speed(30);
    const presses = ['#draw', COALESCE, '#draw', THROW_OUT, RANDOM, '#draw', JITTER];
    let last = '';
    for (let i = 0; i < 70; i++) {
      if (i % 7 === seed % 7) shop.press(presses[(i + seed) % 7]);
      if (i % 17 === 9) shop.slide('size', [0, 4, 2, 8, 0, 5][(i + seed) % 6]);
      shop.frames(5);
      const pm = shop.report();
      if (!pm || pm.all === last) continue;
      last = pm.all;
      reports++;
      const says = `seed ${seed}: ${pm.all}`, cause = pm[CAUSE];
      if (/· no fridge( ·|$)/.test(pm.title)) assert.doesNotMatch(pm[WHAT] + cause, /still held|emptied the fridge|Every tray|had a tray|went off together/, says);
      else assert.doesNotMatch(cause, /There is no fridge/, says);
      if (/went out on the old recipe/.test(cause)) assert.equal(count(cause, 'pizzas? went out'), count(pm.Impact, 'pizzas? on an old recipe'), says);
      else if (/^📜/.test(pm.title)) assert.match(pm.Impact, / 0 pizzas on an old recipe/, says);
      if (/kept it to one truck per kind/.test(cause)) assert.doesNotMatch(cause, /duplicate/, says);
      const [, from, to] = cause.match(/fell from (\d+)% to (\d+)%/) ?? [];
      if (from) assert.ok(+to < +from, says);
      assert.doesNotMatch(pm.all, /undefined|NaN|\b0 slots|\b0 trips queued/, says);
    }
  }
  assert.ok(reports > 30, `${reports} reports read`);
});
