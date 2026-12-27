const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 7 (Charged twice). The postmortem must describe the order the reader just
// watched: who tapped, what was lost, what repeated, and which fix was on at the time.
const KEY = '#key', MEMORY = '#kmem', LOSE = '#lose';
const CAUSE = 'Root cause', ADVICE = 'What would have prevented it', WHAT = 'What happened';

// The page as it loads (the first reply gets lost), with its first order finished.
function firstOrderDone(shop) {
  shop.speed(2); // one frame = 0.2 shop seconds
  shop.until('the phone times out', () => shop.text('schip') === 'Phone timed out');
  shop.press('#again');
  shop.nextReport();
  shop.press('#pmx');
}
const drawn = (card, ...switches) => openWithIncident('charged-twice', card, shop => {
  firstOrderDone(shop);
  for (const s of switches) shop.press(s);
});

// Defect: an order cut short by the next one (no repeat, no fix on) was reported in green:
// "handled", "It was prevented", with taps or "0 times" retries that never happened.
test('an incident cut short by the next one is not called handled or prevented', () => {
  for (const card of ['The reply got lost', 'The app retries 3 times']) for (const fix of [[], [KEY]]) {
    const shop = drawn(card, ...fix);
    shop.frames(15);
    shop.press('#draw');
    const pm = shop.nextReport();
    assert.ok(pm.title.includes(card), pm.title);
    assert.match(pm.title, /· no repeat this time · order key (on|off)/);
    assert.ok(!shop.el('pm').classList.contains('good'), 'not marked green');
    assert.doesNotMatch(pm.all, /handled|It was prevented|tapped Pay again|0 times|Nothing went wrong/);
    assert.match(pm.all, /[Aa] new order started/);
    assert.match(pm.Impact, /charged \$15 once, 1 pizza\. But the phone never showed “Paid”/);
    assert.match(pm[ADVICE], /^No repeat came, so there was nothing to prevent/);
  }
});

// Defect: a jam plus a second tap was told as "paid once" beside "Charged $30", without the
// reprinted ticket among the causes or kitchen memory in the advice.
test('a printer jam with a second tap tells both causes and both fixes', () => {
  const shop = drawn('kitchen printer jams');
  shop.until('the phone times out', () => shop.text('schip') === 'Phone timed out');
  shop.press('#again');
  const pm = shop.nextReport();
  assert.match(pm.Impact, /Charged \$30 for one \$15 pizza .* 3 pizzas made for 1 ordered/);
  assert.doesNotMatch(pm[WHAT], /paid once/);
  assert.match(pm[WHAT], /printer delivered “Make pizza #\d+” twice after a jam.*The phone timed out and the customer tapped Pay again/);
  assert.match(pm[CAUSE], /The printer jam added one more: .* reprinted ticket too/);
  assert.match(pm[ADVICE], /Turn on the order key .*Turn on Kitchen remembers order numbers/);
});

test('a printer jam: paid once, or with one of the two fixes on', () => {
  let pm = drawn('kitchen printer jams', LOSE).nextReport();
  assert.match(pm[WHAT], /^The order was paid once, but the printer delivered/);
  assert.match(pm[CAUSE], /^The kitchen doesn't remember which order numbers it has made/);
  assert.match(pm[ADVICE], /Here: Turn on Kitchen remembers order numbers \(\$1 \/ month\)\.$/);

  pm = drawn('kitchen printer jams', LOSE, MEMORY).nextReport();
  assert.match(pm.title, /handled · order key off · kitchen memory on$/);
  assert.match(pm[ADVICE], /^It was prevented/);

  const shop = drawn('kitchen printer jams', MEMORY); // the reply is lost too, and the customer taps again
  shop.until('the phone times out', () => shop.text('schip') === 'Phone timed out');
  shop.press('#again');
  pm = shop.nextReport();
  assert.match(pm[CAUSE], /reprinted ticket did no harm: the kitchen recognised/);
  assert.doesNotMatch(pm[ADVICE], /idempotent consumer|Kitchen remembers/);
  assert.match(pm[ADVICE], /Turn on the order key/);
});

// The old stories were right for these orders and must still be told.
test('incidents left to run keep their story, with and without the key', () => {
  for (const [card, what] of [
    ['The reply got lost', /reply was lost\. The phone timed out and the customer tapped Pay again\.$/],
    ['Double tap', /^The customer tapped Pay twice, 0\.2 s apart\. Two payment requests reached the server\.$/],
    ['The app retries 3 times', /^Three replies in a row were lost and the app retried automatically 3 times\. The customer never tapped twice\.$/],
    ['The card company times out', /The server retried (the|each) charge, and the slow answer made the phone time out and retry too\.$/],
  ]) {
    let pm = drawn(card, LOSE).nextReport();
    assert.match(pm[WHAT], what);
    assert.match(pm.title, new RegExp(`${card} · order key off`));
    assert.match(pm[ADVICE], /Here: Turn on the order key/);
    pm = drawn(card, LOSE, KEY).nextReport();
    assert.match(pm[WHAT], what);
    assert.match(pm.title, /handled · order key on/);
    assert.match(pm[ADVICE], /^It was prevented/);
    assert.match(pm.Impact, /^None\. 1 customer, charged \$15 once/);
  }
});

// Defect: "each duplicate became its own order" beside 3 duplicate charges and 1 extra pizza (the
// others were the server's own charge again), and the first, real order was listed as a duplicate.
test('only repeats that became orders are called orders, and the first order is not one of them', () => {
  for (const [card, extraOrders] of [['The card company times out', 1], ['The reply got lost', 1], ['Double tap', 1], ['The app retries 3 times', 3]]) {
    const shop = drawn(card, LOSE), pm = shop.nextReport();
    const listed = pm[CAUSE].match(/\((#[^)]*)\)/)[1].split(', ').length;
    assert.equal(listed, extraOrders, pm[CAUSE]);
    assert.equal(listed, Number(pm.Impact.match(/(\d+) pizzas made for 1 ordered/)[1]) - 1);
    const dup = Number(pm.Impact.match(/(\d+) duplicate charges?/)[1]);
    assert.doesNotMatch(pm[CAUSE], /[Ee]ach duplicate/);
    if (/card company/.test(card)) {
      assert.ok(dup > listed);
      assert.match(pm[CAUSE], /The server's own retr(y|ies) to the card company had no key either and charged the card again too/);
    } else assert.equal(dup, listed);
  }
});

test('extra taps are counted, and "timed out" is said only when it did', () => {
  const shop = drawn('The reply got lost');
  shop.frames(12);
  shop.press('#again');
  let pm = shop.nextReport();
  assert.match(pm[WHAT], /The customer tapped Pay again before the phone gave up\.$/);
  assert.doesNotMatch(pm.all, /timed out/);

  const page = openLesson('charged-twice');
  page.speed(2);
  page.frames(8);
  for (let i = 0; i < 2; i++) { page.press('#again'); page.frames(3); }
  pm = page.nextReport();
  assert.match(pm.title, /^\S+ Paid 3 times for one pizza/);
  assert.match(pm.Impact, /Charged \$45/);
});

// The title and advice used the switches at the time of writing, not at the time of the order.
test('a fix switched on after the damage is named as late, not as on or missing', () => {
  let shop = drawn('kitchen printer jams', LOSE);
  shop.until('the extra pizza is made', () => shop.text('caption').includes('a second time'));
  shop.press(MEMORY);
  let pm = shop.nextReport();
  assert.match(pm.title, /kitchen memory off \(turned on later\)/);
  assert.match(pm[ADVICE], /remembers order numbers now, but it started too late/);

  shop = drawn('Double tap', LOSE);
  shop.press(KEY);
  pm = shop.nextReport();
  assert.match(pm.title, /order key off \(turned on later\)/);
  assert.match(pm[ADVICE], /The order key is on now, but this order started without one/);
  assert.doesNotMatch(pm[ADVICE], /Turn on/);
});

// Random nights: taps, incidents and switches at any time, orders on top of each other.
test('on random nights the story never contradicts its own counts', () => {
  let reports = 0, cutShort = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const shop = openLesson('charged-twice', { seed });
    let roll = seed * 7919;
    const luck = () => (roll = (roll * 16807) % 2147483647) / 2147483647;
    shop.step(1 + seed % 5);
    shop.speed(2);
    for (let i = 0; i < 600; i++) {
      shop.frames(1);
      if (luck() < 0.012) shop.press('#draw');
      if (luck() < 0.02) shop.press('#pay');
      for (const s of [KEY, MEMORY, LOSE]) if (luck() < 0.004) shop.press(s);
      const pm = shop.report();
      if (!pm) continue;
      reports++;
      const charged = Number((pm.Impact.match(/Charged \$(\d+)/) ?? pm.Impact.match(/charged \$(\d+) once/))[1]) / 15;
      const pizzas = Number(pm.Impact.match(/(\d+) pizzas? made|once, (\d) pizza/).slice(1).find(Boolean));
      const caught = /repeat|ignored/.test(pm.Impact) || /card company/.test(pm.title);
      if (/handled/.test(pm.title)) assert.ok(charged === 1 && pizzas === 1 && caught, pm.all);
      if (/no repeat this time/.test(pm.title)) { cutShort++; assert.ok(charged === 1 && pizzas === 1 && !/repeat got|repeats got|ignored/.test(pm.Impact), pm.all); }
      if (/paid once/.test(pm[WHAT])) assert.equal(charged, 1, pm.all);
      const orders = 1 + (pm[CAUSE].match(/new orders? \(([^)]*)\)/)?.[1].split(', ').length ?? 0);
      assert.equal(pizzas > orders, /repeated ticket again|reprinted ticket too/.test(pm[CAUSE]), pm.all);
      if (/order key on/.test(pm.title)) assert.doesNotMatch(pm[ADVICE], /Turn on the order key/);
      assert.doesNotMatch(pm.all, /undefined|NaN|null|\b0 times/);
      shop.press('#pmx');
    }
  }
  assert.ok(reports > 60 && cutShort > 3, `${reports} postmortems read, ${cutShort} cut short`);
});
