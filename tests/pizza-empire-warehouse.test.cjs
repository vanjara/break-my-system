const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 10 (Slow is worse than down). The postmortem must describe the trouble the reader
// just watched: how slow the warehouse really got, whether the cooks really jammed, and
// which fixes were on at the time.
const TIMEOUTS = '[data-fix="to"]', FRIDGE = '[data-fix="fridge"]', BULK = '[data-fix="bulk"]';
const CAUSE = 'Root cause', ADVICE = 'What would have prevented it', WHAT = 'What happened';

const open = (step, seed = 1) => {
  const shop = openLesson('warehouse', { seed });
  shop.step(step);
  shop.speed(5); // one frame = half a shop second
  return shop;
};
const wait = (shop, seconds) => shop.frames(seconds * 2);
const minutes = (words, what) => Number(words.match(new RegExp(`([\\d.]+) ${what}`))[1]);

// Defect: every notch the slider passed counted as a real slowdown, so an outage that was
// only Down was told as six cooks stuck waiting for 90 s deliveries.
test('an outage that was only Down is not told as a slowdown', () => {
  for (const seed of [1, 2, 3]) {
    const shop = open(3, seed);
    wait(shop, 60);
    for (const notch of [3, 2, 1, 0]) { shop.slide('spd', notch); shop.frames(3); }
    const pm = shop.nextReport();
    assert.match(pm[WHAT], /^You set the warehouse to Down for 1 min\.$/);
    assert.doesNotMatch(pm[CAUSE], /all 6 cooks|90 s deliveries|cascading/);
    assert.match(pm[CAUSE], /it said so at once .* Frozen dough from the fridge kept pizzas going/);
    assert.match(pm['The software name'], /fails fast/);
  }
});

// Defect: the story used the fixes that were on a minute after the trouble, so a shop that
// jammed with no fixes read "never all stuck ... Working as designed".
test('fixes turned on after the trouble get no credit for it', () => {
  const shop = open(2);
  wait(shop, 120);
  shop.until('all six cooks are at the door', () => shop.text('sC') === '6 of 6');
  shop.slide('spd', 0);
  wait(shop, 5);
  shop.press(TIMEOUTS);
  shop.press(FRIDGE);
  const pm = shop.nextReport();
  assert.match(pm.title, /fixes on: none · added after the trouble: timeouts, fridge/);
  assert.doesNotMatch(pm.all, /never all stuck|Working as designed|Cooks stopped waiting/);
  assert.match(pm[CAUSE], /all 6 cooks ended up waiting/);
  assert.match(pm[ADVICE], /A timeout on every fetch/);
});

// Defect: with a 60 s timeout all six cooks stood at the door for a minute, but the
// postmortem always said "never all stuck".
test('a long timeout that left all six cooks stuck is told that way', () => {
  const shop = open(4);
  shop.slide('tN', 60);
  let six = 0;
  for (let i = 0; i < 240; i++) { shop.frames(1); if (shop.text('sC') === '6 of 6') six++; }
  assert.ok(six > 60, 'all six cooks really were at the door');
  shop.slide('spd', 0);
  const pm = shop.nextReport();
  assert.doesNotMatch(pm[CAUSE], /never all stuck/);
  assert.match(pm[CAUSE], /all 6 were still at the door together/);
  assert.match(pm[ADVICE], /shorter timeout/);
});

// Defect: two minutes at Busy lose nothing, yet the postmortem told a cascading failure.
test('a warehouse that was only Busy is not told as a jam', () => {
  for (const seed of [1, 2, 3, 4]) {
    const shop = open(1, seed);
    shop.slide('spd', 1);
    wait(shop, 120);
    shop.slide('spd', 0);
    const pm = shop.nextReport();
    assert.match(pm.Impact, /: 0 orders lost/);
    assert.doesNotMatch(pm.all, /nobody was left to cook|ended up waiting|One slow dependency used up/);
    assert.match(pm[CAUSE], /somebody was (always )?free to cook/);
    assert.match(pm[ADVICE], /^Nothing was lost this time/);
  }
});

// Defect: "The fridge was full the whole time" stood beside "9 pizzas made with frozen dough".
test('the fridge is called full only when nobody opened it', () => {
  const shop = open(3);
  wait(shop, 60);
  shop.slide('spd', 3);
  wait(shop, 120);
  shop.slide('spd', 0);
  let pm = shop.nextReport();
  assert.match(pm.Impact, /pizzas made with frozen dough/);
  assert.doesNotMatch(pm[CAUSE], /fridge was full the whole time/);
  assert.match(pm[CAUSE], /fridge couldn't help with that.*While the warehouse was down.*Frozen dough from the fridge kept pizzas going/);
  assert.match(pm[WHAT], /Crawl \(2 min\) and Down \(1 min\)/);

  pm = openWithIncident('warehouse', 'slows to a crawl', s => { s.press(FRIDGE); s.speed(30); }).nextReport();
  assert.doesNotMatch(pm.Impact, /frozen dough/);
  assert.match(pm[CAUSE], /fridge was full the whole time/);
});

test('the usual stories are still told', () => {
  let shop = open(2);
  wait(shop, 120);
  shop.slide('spd', 0);
  let pm = shop.nextReport();
  assert.match(pm.title, /fixes on: none$/);
  assert.match(pm[CAUSE], /With 90 s deliveries all 6 cooks ended up waiting.*a cascading failure/);

  shop = open(5);
  wait(shop, 120);
  shop.slide('spd', 0);
  pm = shop.nextReport();
  assert.match(pm[CAUSE], /Cooks stopped waiting after 15 s.*circuit breaker counted slow fetches.*Frozen dough/);
  assert.match(pm[ADVICE], /^Working as designed/);

  pm = open(6).nextReport();
  assert.match(pm[CAUSE], /filled every truck, so Shop B's cooks waited at the door behind them/);
  assert.match(pm[ADVICE], /^Bulkheads/);
  shop = open(1);
  shop.press(BULK);
  shop.step(6);
  pm = shop.nextReport();
  assert.match(pm[CAUSE], /could only use A's 3\. Shop B's cooks got their dough as usual/);
});

test('fixes turned on during the trouble are told as half the story', () => {
  let shop = open(2);
  wait(shop, 60);
  shop.press(TIMEOUTS);
  shop.press(FRIDGE);
  wait(shop, 60);
  shop.slide('spd', 0);
  let pm = shop.nextReport();
  assert.match(pm.title, /timeouts \(15 s, from 1:15\), fridge \(from 1:15\)/);
  assert.match(pm[CAUSE], /Without them cooks waited .* all 6 were stuck there\. With them cooks stopped waiting after 15 s/);
  assert.doesNotMatch(pm[ADVICE], /Working as designed/);

  shop = open(6);
  wait(shop, 60);
  shop.press(BULK);
  pm = shop.nextReport();
  assert.match(pm[CAUSE], /Bulkheads .* were on for only part of it \(from 1:2\d\)/);
  assert.doesNotMatch(pm[ADVICE], /Working as designed/);
});

test('the fridge card fits a shop that has no fridge, and advice skips what is already on', () => {
  let pm = openWithIncident('warehouse', 'never restocked', s => s.speed(30)).nextReport();
  assert.doesNotMatch(pm[WHAT], /not been restocked/);
  assert.match(pm[CAUSE], /no fridge \(fallback\) at all/);
  pm = openWithIncident('warehouse', 'never restocked', s => { s.press(TIMEOUTS); s.speed(30); }).nextReport();
  assert.doesNotMatch(pm[ADVICE], /A timeout/);
  pm = openWithIncident('warehouse', 'never restocked', s => { s.press(TIMEOUTS); s.press(FRIDGE); s.speed(30); }).nextReport();
  assert.match(pm[CAUSE], /nobody had refilled.*The fridge was empty, so pizza orders got a quick “sorry”/);
});

test('a slower supplier and a 15 s timeout: the lost dough is explained', () => {
  const pm = openWithIncident('warehouse', 'new dough supplier', s => { s.press(TIMEOUTS); s.speed(30); }).nextReport();
  assert.match(pm[CAUSE], /20 s instead of 10.*15 s timeout was too short for these deliveries/);
  assert.ok(minutes(pm.Impact, 'told “sorry”') > 0);
});

// Defect: with timeouts on, no truck ever came free for Shop B's cooks: they gave up at 15 s,
// but the report said they waited "up to 15 s before a truck was free".
test('cooks who gave up behind the 40 trays are not told as cooks who got a truck', () => {
  const shop = openWithIncident('warehouse', 'Stadium rush', s => { s.press(TIMEOUTS); s.speed(5); s.frames(20); });
  const pm = shop.nextReport();
  assert.ok(minutes(pm.Impact, 'told “sorry”') > 0, 'the timeout really cost orders');
  assert.doesNotMatch(pm[CAUSE], /before a truck was free/);
  assert.match(pm[CAUSE], /waited at the door behind them \(for up to 15 s\).*a noisy neighbour/);
});

// Defect: when the wait was only 20 s, the lost orders were praised as "a quick sorry instead of an endless wait".
test('orders lost over a 20 s delivery are not told as a good trade', () => {
  for (const fix of [TIMEOUTS, '[data-fix="cb"]']) {
    const supplier = openWithIncident('warehouse', 'new dough supplier', s => { s.press(fix); s.speed(30); });
    const busy = openLesson('warehouse', { seed: 3 });
    busy.press(fix);
    busy.speed(30);
    busy.slide('spd', 1);
    busy.frames(60);
    busy.slide('spd', 0);
    for (const pm of [supplier.nextReport(), busy.nextReport()]) {
      assert.ok(minutes(pm.Impact, 'told “sorry”') > 5, pm.Impact);
      assert.doesNotMatch(pm[CAUSE], /endless wait|but the cook was free/);
      assert.match(pm[CAUSE], /pizza orders got a quick “sorry”: each one a lost sale/);
    }
  }
});

// Defect: bulkheads turned on after the last tray had gone were said to have held A's trays back.
test('bulkheads turned on after the trays are gone get no credit for them', () => {
  const shop = open(6);
  shop.until('all 40 trays are delivered', () => shop.find('#map text').some(t => /\b(3\d|40) spare trays/.test(t.textContent)));
  shop.until('no one waits for a truck', () => /no one waiting for a truck/.test(shop.text('map')));
  shop.press(BULK);
  const pm = shop.nextReport();
  assert.match(pm.title, /bulkheads \(from/);
  assert.doesNotMatch(pm[CAUSE], /A's trays had to share/);
});

test('whatever is pressed, the words agree with the counts', () => {
  let reports = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const shop = openLesson('warehouse', { seed });
    shop.step(1 + seed % 6);
    shop.speed(30);
    const presses = [TIMEOUTS, FRIDGE, '#draw', BULK, '[data-fix="cb"]', '#draw'];
    let last = '';
    for (let i = 0; i < 60; i++) {
      if (i % 9 === seed % 9) shop.press(presses[(i + seed) % 6]);
      if (i % 13 === 5) shop.slide('spd', (i * seed) % 5);
      if (i % 13 === 11) shop.slide('spd', 0);
      shop.frames(4);
      const pm = shop.report();
      if (!pm || pm.all === last) continue;
      last = pm.all;
      reports++;
      const says = `seed ${seed}: ${pm.all}`, cause = pm[CAUSE];
      if (/Working as designed/.test(pm.all)) assert.doesNotMatch(cause, /ran out|was empty|only part of it|nobody was left/, says);
      if (/full the whole time/.test(cause)) assert.doesNotMatch(cause, /Frozen dough from the fridge/, says);
      if (/fridge.* kept pizzas going/.test(cause)) assert.match(pm.Impact, /frozen dough/, says);
      if (/got a (quick )?“sorry”/.test(cause)) assert.ok(minutes(pm.Impact, 'told “sorry”') > 0, says);
      if (/fixes on: none/.test(pm.title)) assert.doesNotMatch(cause, /Cooks stopped waiting|circuit breaker/, says);
      if (/fixes on: [^·]*fridge/.test(pm.title)) assert.doesNotMatch(cause, /no fallback dough|\(fallback\) at all/, says);
      if (/fixes on: [^·]*timeouts/.test(pm.title)) assert.doesNotMatch(pm[ADVICE], /^A timeout/, says);
      assert.doesNotMatch(pm.all, /undefined|NaN|\b0 min/, says);
    }
  }
  assert.ok(reports > 30, `${reports} reports read`);
});

// From the last play-through: step 4 suggests trying a 60 s timeout, which leaves cooks at the
// door almost as long as no timeout, but half the nights ended with "Working as designed".
test('a 60 s timeout is never called working as designed after a slow night', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const page = openLesson('warehouse', { seed });
    page.step(4);
    page.slide('tN', 60);
    page.until('two minutes pass', () => /[4-9]:\d\d$/.test(page.text('clock')));
    page.slide('spd', 0);
    const pm = page.nextReport();
    assert.doesNotMatch(pm['What would have prevented it'], /Working as designed/, `seed ${seed}`);
    assert.match(pm['What would have prevented it'], /shorter timeout: 60 s/, `seed ${seed}`);
  }
});
