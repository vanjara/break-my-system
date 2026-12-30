const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 11 (Your order is ready). The postmortem must cover the whole trouble and tell it
// for the setup that was on while it lasted.
const PHONE = '[data-mode="A"]', BOARD = '[data-mode="B"]', MEMORY = '[data-fx="dedupe"]', TRAY = '[data-fx="tray"]';
const CAUSE = 'Root cause', ADVICE = 'What would have prevented it', WHAT = 'What happened';

const draw = (card, presses = [], from = 1) => openWithIncident('order-ready', card, shop => {
  for (const p of presses) shop.press(p);
  shop.speed(30); // one frame = 3 shop seconds
}, { from });
const partyCallsLeft = shop => shop.find('#map text').some(t => /^\+\d+ party$/.test(t.textContent));
const seconds = words => { const [, n, unit] = words.match(/kitchen stuck ([\d.]+) (s|min)/); return n * (unit === 'min' ? 60 : 1); };
const lost = words => Number(words.match(/(\d+) orders? lost/)[1]);

// Defect: with phone calls the 50-pizza party takes over six minutes to announce, but the
// report came after three and showed a third of the stuck time and almost none of the lost orders.
test('the report on the 50-pizza party waits until the party is over', () => {
  for (const from of [1, 40, 80, 120]) {
    const shop = draw('50 orders', [], from);
    const pm = shop.nextReport();
    assert.ok(!partyCallsLeft(shop), 'no party calls are left when the report comes');
    shop.frames(100); // five more shop minutes
    const stuckInAll = seconds(shop.text('sLb')), lostInAll = Number(shop.text('sL'));
    assert.ok(seconds(pm.Impact) >= stuckInAll - 20, `${pm.Impact} / in the end: ${shop.text('sLb')}`);
    if (lostInAll > lost(pm.Impact) + 2) assert.match(pm.Impact, /\d+ orders were still waiting in line .* more of them may leave/);
    assert.ok(lost(pm.Impact) >= lostInAll / 2, `${pm.Impact} / in the end: ${lostInAll} lost`);
    assert.match(pm[CAUSE], /phoned every listener about each of the 50 pizzas.* the kitchen was stuck for/);
    assert.match(pm[ADVICE], /shared order board/);
  }
});

test('with the board the party is over only when every listener has caught up', () => {
  const shop = draw('50 orders', [BOARD]);
  const pm = shop.nextReport();
  assert.match(pm.Impact, /kitchen stuck 0 s/);
  assert.match(pm[CAUSE], /The furthest behind reached \d+, then caught up/);
  assert.ok(Number(shop.text('sG')) <= 3, 'they really have caught up');
  assert.match(pm[ADVICE], /^Working as designed/);
});

test('the usual stories are still told', () => {
  let pm = draw('text service goes down').nextReport();
  assert.match(pm[CAUSE], /the kitchen stopped cooking for [\d.]+ min\. One listener being down stopped the whole shop/);
  pm = draw('text service goes down', [BOARD]).nextReport();
  assert.match(pm[CAUSE], /pinned each event to the board and kept cooking.*read everything it had missed/);
  pm = draw('reboots', [BOARD]).nextReport();
  assert.match(pm[ADVICE], /^Working as designed/);
  pm = draw('mid-message', [BOARD]).nextReport();
  assert.match(pm[CAUSE], /got the same text twice/);
  pm = draw('mid-message', [BOARD, MEMORY]).nextReport();
  assert.match(pm[CAUSE], /skipped it: no duplicate/);
  pm = draw('always fails', [BOARD, TRAY]).nextReport();
  assert.match(pm[CAUSE], /^After 3 failed tries .* problem tray/);
  assert.match(pm[ADVICE], /^Working as designed/);
});

// Defect: the story used the setup that was on a minute after the trouble.
test('a board bought during or after the trouble does not take the whole credit', () => {
  let shop = draw('text service goes down');
  shop.frames(60); // three of the five minutes
  shop.press(BOARD);
  let pm = shop.nextReport();
  assert.match(pm.title, /kitchen calls everyone and shared order board \(switched\)/);
  assert.match(pm[CAUSE], /While the kitchen phoned everyone \(until 4:0\d\), it had to wait.* stopped cooking for/);
  assert.doesNotMatch(pm[ADVICE], /Working as designed/);

  shop = draw('text service goes down');
  shop.frames(105); // the outage is just over
  shop.press(BOARD);
  pm = shop.nextReport();
  assert.match(pm.title, /· kitchen calls everyone$/);
  assert.match(pm[CAUSE], /One listener being down stopped the whole shop/);
  assert.doesNotMatch(pm[ADVICE], /Working as designed/);
});

test('fixes added too late are not praised', () => {
  let shop = draw('mid-message', [BOARD]);
  shop.until('the customer got the text twice', () => /1 duplicate/.test(shop.text('sNb')));
  shop.press(MEMORY);
  let pm = shop.nextReport();
  assert.match(pm.Impact, /1 duplicate text/);
  assert.doesNotMatch(pm.all, /no duplicate|Working as designed/);

  shop = draw('always fails', [BOARD]);
  shop.frames(40);
  shop.press(TRAY);
  pm = shop.nextReport();
  assert.match(pm[CAUSE], /no problem tray at first/);
  assert.doesNotMatch(pm[ADVICE], /Working as designed/);
});

// Draws two named cards, the second some seconds after the first, and returns both reports.
const drawTwo = (first, second, gap, presses = [], from = 1) => {
  for (let seed = from; seed < from + 400; seed++) {
    const shop = openLesson('order-ready', { seed });
    for (const p of presses) shop.press(p);
    shop.speed(5); // one frame = half a shop second
    shop.frames(20);
    shop.press('#draw');
    if (!shop.text('incT').includes(first)) continue;
    shop.frames(gap * 2);
    shop.press('#draw');
    if (!shop.text('incT').includes(second)) continue;
    shop.speed(30);
    return [shop.nextReport(), shop.nextReport()];
  }
  assert.fail(`never drew "${first}" and then "${second}"`);
};

// Defect: "It was back 20 s later" was printed even when an outage kept the text service down for five minutes more.
test('a crash that runs into an outage is not told as over in 20 s', () => {
  const pm = drawTwo('mid-message', 'goes down', 18, [BOARD], 60).find(p => /^💥/.test(p.title));
  assert.match(pm[WHAT], /crashed before it could record/);
  assert.doesNotMatch(pm[WHAT], /back 20 s later/);
  assert.match(draw('mid-message', [BOARD]).nextReport()[WHAT], /It was back 20 s later\.$/);
});

// Defect: the whole stuck time was blamed on one trouble while another was stopping the kitchen too.
test('stuck time shared by two troubles is told as shared', () => {
  const SHARED = /for [\d.]+ (s|min) in all, counting other trouble around the same time/;
  for (const [first, second, from] of [['always fails', 'goes down', 7], ['50 orders', 'goes down', 13]]) {
    for (const pm of drawTwo(first, second, 30, [], from)) {
      assert.match(pm.Impact, /Other trouble overlapped/);
      assert.match(pm[CAUSE], SHARED, pm.all);
    }
  }
  for (const card of ['always fails', '50 orders', 'goes down']) assert.doesNotMatch(draw(card).nextReport()[CAUSE], SHARED);
});

test('whatever is pressed, the words agree with the counts', () => {
  let reports = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const shop = openLesson('order-ready', { seed });
    shop.step(1 + seed % 6);
    shop.speed(30);
    const presses = ['#draw', BOARD, MEMORY, '#draw', PHONE, TRAY, '#draw', '[data-bc="1"]'];
    let last = '';
    for (let i = 0; i < 70; i++) {
      if (i % 7 === seed % 7) shop.press(presses[(i + seed) % 8]);
      shop.frames(5);
      const pm = shop.report();
      if (!pm || pm.all === last) continue;
      last = pm.all;
      reports++;
      const says = `seed ${seed}: ${pm.all}`, cause = pm[CAUSE];
      if (/stopped cooking for|was stuck/.test(cause)) assert.ok(seconds(pm.Impact) > 0, says);
      if (/same text twice/.test(cause)) assert.match(pm.Impact, /[1-9]\d* duplicate text/, says);
      if (/no duplicate/.test(cause)) assert.match(pm.Impact, / 0 duplicate texts \(\d+ repeats? skipped/, says);
      if (/Working as designed/.test(pm[ADVICE])) assert.doesNotMatch(cause, /same text twice|at first|switched setups|by hand/, says);
      if (/^🎉/.test(pm.title)) assert.ok(!partyCallsLeft(shop) || /overlapped/.test(pm.Impact), says);
      const [, m1, s1, m2, s2] = pm.Impact.match(/From (\d+):(\d+) to (\d+):(\d+)/);
      assert.ok(m2 * 60 + +s2 - m1 * 60 - s1 >= 119, says);
      assert.doesNotMatch(pm.all, /undefined|NaN/, says);
    }
  }
  assert.ok(reports > 30, `${reports} reports read`);
});

// From the last play-through: with phone calls there is no board, so no bookmark either.
test('the crash story names a bookmark only on the shared board', () => {
  for (const board of [false, true]) {
    const page = openWithIncident('order-ready', 'crash', p => { if (board) p.press('[data-mode="B"]'); });
    const pm = page.nextReport();
    (board ? assert.match : assert.doesNotMatch)(pm['Root cause'], /bookmark/);
    if (!board) assert.match(pm['Root cause'], /the kitchen called again about the same order/);
  }
});
