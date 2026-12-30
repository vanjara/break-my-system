const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson } = require('./helpers/lesson.cjs');

// Lesson 1 (Why is my pizza late?). What these tests hold the page to:
//   The page doesn't name the slowest step until the reader has guessed it in step 3,
//   skipped ahead or changed something themselves. And what it says after a guess is
//   what the shop then does.
const label = shop => {
  const tag = shop.find('#kitchen text').find(e => e.textContent.includes('BOTTLENECK'));
  return tag.getAttribute('opacity') !== '0';
};
const named = shop => label(shop) || shop.shows('neckNote') || shop.find('.neck').length > 0
  || /busiest step|More (cooks|ovens)/.test(shop.text('caption'));

test('opens running, without naming the slowest step', () => {
  const shop = openLesson('bottlenecks');
  shop.frames(20);
  assert.equal(shop.text('clock'), 'Shop clock 0:02');
  assert.equal(named(shop), false);
  shop.step(2);
  shop.frames(20);
  assert.equal(named(shop), false);
});

test('step 3: the shop waits for a guess, then says and shows where the pile forms', () => {
  const shop = openLesson('bottlenecks');
  shop.step(3);
  shop.frames(50);
  assert.equal(shop.text('clock'), 'Shop clock 0:00');
  assert.equal(named(shop), false);
  assert.equal(shop.text('status'), 'Your guess?');
  assert.equal(shop.text('sMax'), '?');
  shop.press('In front of the cook');
  assert.match(shop.text('gq'), /You guessed “In front of the cook”\. The shop says otherwise: they pile up in front of the oven/);
  assert.equal(label(shop), true);
  shop.speed(10);
  shop.frames(120); // two shop minutes
  assert.match(shop.text('status'), /Falling behind/);
  assert.match(shop.text('caption'), /pile in front of the ovens/);
  assert.ok(Number(shop.text('sWait')) >= 3);
});

test('step 5: the old pile takes about as long to clear as the page says', () => {
  const shop = openLesson('bottlenecks');
  shop.step(5);
  assert.doesNotMatch(shop.find('.step')[4].textContent + shop.text('guess') + shop.text('caption'), /8 − 6|spare/);
  shop.press('About 10 minutes');
  assert.match(shop.text('gq'), /and the shop agrees: it takes about 10 minutes/);
  shop.speed(10);
  shop.until('the shop has caught up', () => shop.text('status') === 'Keeping up', 2000);
  const minutes = Number(shop.text('clock').match(/(\d+):/)[1]);
  assert.ok(minutes >= 7 && minutes <= 11, `caught up after ${minutes} minutes`);
});

test('a right guess is told so, and a revisit does not ask again', () => {
  const shop = openLesson('bottlenecks');
  shop.step(3);
  shop.press('In front of the oven');
  assert.match(shop.text('gq'), /and the shop agrees/);
  shop.step(1);
  shop.frames(5);
  assert.equal(label(shop), true, 'once found, the label stays');
  shop.step(3);
  assert.equal(shop.text('gq'), '');
  assert.match(shop.text('play'), /Pause/);
});

const ways = {
  skip: shop => shop.press('Skip, just show me'),
  slider: shop => shop.slide('demand', 8),
  'a cook': shop => shop.press('#cp'),
  'an oven': shop => shop.press('#op'),
};
for (const [name, act] of Object.entries(ways)) {
  test(`a reader can pass on guessing: ${name}`, () => {
    const shop = openLesson('bottlenecks');
    shop.step(3);
    assert.equal(shop.shows('play'), false, 'the bright button is not a way past the question');
    act(shop);
    assert.equal(shop.shows('play'), true);
    shop.frames(5);
    assert.equal(shop.find('#picks button').length, 0);
    assert.doesNotMatch(shop.text('caption'), /Take a guess/);
    assert.match(shop.text('play'), /Pause/);
    assert.equal(named(shop), true);
  });
}

test('skipping ahead to step 4 names the slowest step', () => {
  const shop = openLesson('bottlenecks');
  shop.step(4);
  assert.equal(label(shop), true);
  assert.equal(shop.text('gq'), '');
});

test('step 4: that more cooks won\'t help is said only once the reader has tried it', () => {
  const shop = openLesson('bottlenecks');
  shop.step(4);
  assert.doesNotMatch(shop.text('caption'), /alone won't help/);
  shop.press('#cp');
  assert.match(shop.text('caption'), /More cooks alone won't help/);
  shop.press('#op');
  assert.match(shop.text('caption'), /Catching up|flow straight/);
});

test('on a phone the picture opens on the cooks and ovens, and step 5 on its pile of tickets', () => {
  const shop = openLesson('bottlenecks');
  const frame = shop.el('kitchen').parentElement;
  frame.scrollWidth = 1000; // one pixel per unit of the picture
  shop.step(3);
  assert.equal(frame.scrollLeft, 335, 'just left of the first cook');
  shop.step(5);
  assert.equal(frame.scrollLeft, 130, 'just left of the waiting tickets');
  shop.step(6);
  assert.equal(frame.scrollLeft, 335);
});
