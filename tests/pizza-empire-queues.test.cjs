const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson } = require('./helpers/lesson.cjs');

// Lesson 2 (Why do busy shops get slow?). What these tests hold the page to:
//   The shop shows the wait its words promise within the short time a visitor watches.
//   It does that by opening on a chosen "typical" night, and says so. A random night is
//   one press away and is really random.
//   A guess comes before its answer: until the reader guesses, skips or changes
//   something, neither the words nor the numbers give the answer away.
const seconds = words => (words.includes('min') ? parseFloat(words) * 60 : parseFloat(words));
const LEVELS = Array.from({ length: 16 }, (_, i) => 20 + i * 5);
const longRun = busy => (busy / 100 * 15) / (2 * (1 - busy / 100)); // one oven, 15 s bakes, random arrivals
const average = shop => seconds(shop.text('sAvg'));
const pickFor = (shop, words) => shop.press(words);
const skip = shop => shop.press('Skip, just show me');

function staysNear(shop, busy, what) {
  shop.speed(10);
  // Two real minutes at 10x: twenty shop minutes.
  for (let i = 0; i <= 80; i++) {
    const off = Math.abs(average(shop) - longRun(busy));
    // Above 90 s the page rounds to a tenth of a minute, so allow 3 s of rounding on top.
    assert.ok(off <= Math.max(3, longRun(busy) * 0.2) + (busy > 90 ? 3 : 0.5), `${what}, look ${i}: average ${shop.text('sAvg')}, long-run ${longRun(busy).toFixed(1)} s`);
    shop.frames(15);
  }
}

test('step 3: a visitor who watches for up to two minutes sees the long wait the words promise', () => {
  const shop = openLesson('queues');
  shop.step(3);
  shop.frames(1);
  skip(shop);
  assert.equal(shop.text('clock'), 'Shop clock 2:00:00');
  assert.match(shop.text('caption'), /average wait around 68 s/);
  assert.ok(Number(shop.text('sQ')) >= 3, 'a line is already there');
  staysNear(shop, 90, 'step 3');
});

test('the page looks the same whatever the visitor\'s luck', () => {
  const looks = [1, 2, 3].map(seed => {
    const shop = openLesson('queues', { seed });
    shop.step(3);
    skip(shop);
    shop.frames(100);
    return [shop.text('sAvg'), shop.text('sMax'), shop.text('sQ')].join();
  });
  assert.equal(new Set(looks).size, 1, looks.join(' / '));
});

for (const busy of LEVELS) {
  test(`slider at ${busy}%: the typical night matches the words`, () => {
    const shop = openLesson('queues');
    shop.press('#rand');
    shop.slide('busy', busy);
    assert.match(shop.text('caption'), /typical night, chosen because/);
    staysNear(shop, busy, `${busy}%`);
  });
}

test('at 95% there is a line, not an empty oven', () => {
  const shop = openLesson('queues');
  shop.step(3);
  shop.slide('busy', 95);
  shop.speed(10);
  for (let i = 0; i < 80; i++) { assert.ok(Number(shop.text('sQ')) >= 1, `look ${i}`); shop.frames(15); }
});

test('Random night is really random, says so, and its averages centre on the long-run figure', () => {
  const nights = [];
  for (let seed = 1; seed <= 6; seed++) {
    const shop = openLesson('queues', { seed });
    shop.step(3);
    for (let i = 0; i < 60; i++) { shop.press('#luck'); nights.push(average(shop)); }
    assert.match(shop.text('caption'), /pure luck/);
    assert.equal(shop.el('luck').getAttribute('aria-pressed'), 'true');
    shop.press('#typical');
    assert.match(shop.text('caption'), /typical night, chosen because/);
  }
  assert.ok(nights.filter(n => n < 40).length > 40 && nights.filter(n => n > 100).length > 30, 'nights differ a lot');
  const mean = nights.reduce((a, n) => a + n, 0) / nights.length;
  assert.ok(mean > 54 && mean < 81, `mean of 360 nights ${mean.toFixed(1)} s`);
});

test('no night to choose when customers arrive like clockwork, and nobody waits', () => {
  const shop = openLesson('queues');
  assert.equal(shop.shows('nights'), false);
  shop.speed(10);
  shop.frames(300);
  assert.equal(shop.text('sMax'), '0 s');
  shop.press('#rand');
  assert.equal(shop.shows('nights'), true);
});

test('the opening question is not answered before the reader guesses', () => {
  const shop = openLesson('queues');
  const lede = shop.find('.lede')[0].textContent;
  assert.match(lede, /why does anyone wait\?/);
  assert.doesNotMatch(lede, /clump|evenly/);
  shop.step(2);
  assert.doesNotMatch(shop.text('guess') + shop.text('caption'), /clump/);
  pickFor(shop, 'No wait at all');
  assert.match(shop.text('gq'), /You guessed “No wait at all”\. The shop says otherwise: .*23 seconds.*clumps/);
});

for (const [step, answer] of [[2, /23 s|22 s/], [3, /68 s/]]) {
  test(`step ${step}: the shop waits and hides the answer until a guess`, () => {
    const shop = openLesson('queues');
    shop.step(step);
    shop.frames(1);
    const clock = shop.text('clock');
    shop.frames(50);
    assert.equal(shop.text('clock'), clock, 'the shop waits');
    assert.equal(shop.text('sAvg'), '?');
    assert.equal(shop.text('sMax'), '?');
    assert.match(shop.text('shop'), /Average wait \?/);
    assert.doesNotMatch(shop.text('caption') + shop.find('.step')[step - 1].textContent, answer);
    assert.equal(shop.find('#dots circle').length, 0, 'no waits plotted');
    pickFor(shop, step === 2 ? 'About 20 seconds' : 'Over a minute');
    assert.match(shop.text('gq'), /and the shop agrees/);
    assert.equal(shop.find('#picks button').length, 0);
    assert.match(shop.text('caption'), answer);
    assert.notEqual(shop.text('sAvg'), '?');
    shop.frames(20);
    assert.notEqual(shop.text('clock'), clock, 'the shop runs');
    // Coming back does not ask again.
    shop.step(1);
    shop.step(step);
    assert.equal(shop.text('gq'), '');
  });
}

const ways = {
  skip,
  slider: shop => shop.slide('busy', 60),
  evenly: shop => shop.press('#even'),
  'random night': shop => shop.press('#luck'),
};
for (const [name, act] of Object.entries(ways)) {
  test(`a reader can pass on guessing: ${name}`, () => {
    const shop = openLesson('queues');
    shop.step(3);
    assert.equal(shop.shows('play'), false, 'the bright button is not a way past the question');
    act(shop);
    assert.equal(shop.shows('play'), true);
    assert.equal(shop.find('#picks button').length, 0);
    assert.doesNotMatch(shop.text('caption'), /Take a guess/);
    assert.match(shop.text('play'), /Pause/);
    assert.notEqual(shop.text('sAvg'), '?');
    if (name !== 'skip') assert.equal(shop.text('gq'), '', 'no words about the step they left');
  });
}

test('steps 1 and 4 ask nothing, and pause still works', () => {
  const shop = openLesson('queues');
  for (const n of [1, 4]) {
    shop.step(n);
    assert.equal(shop.text('gq'), '');
    shop.press('#play');
    shop.frames(1);
    const clock = shop.text('clock');
    shop.frames(20);
    assert.equal(shop.text('clock'), clock);
    shop.press('#play');
    shop.frames(20);
    assert.notEqual(shop.text('clock'), clock);
  }
});
