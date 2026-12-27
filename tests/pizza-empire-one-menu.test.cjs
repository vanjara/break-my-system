const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 9 (Two shops, one menu). The postmortem must describe the incident the reader just
// watched: the price change that really happened, and how Shop B got its prices, and when.
const PREV = 'What would have prevented it';
const mode = m => `[data-mode="${m}"]`, STOP = '[data-split="stop"]', KEEP = '[data-split="keep"]', DEDICATED = '[data-ded="1"]';

function open(step, seed = 1) {
  const shop = openLesson('one-menu', { seed });
  shop.step(step);
  shop.speed(30); // one frame = 3 shop seconds
  return shop;
}
// An incident drawn when both boards agree again after the opening price change.
const drawn = (card, setUp = () => {}, from = 1) =>
  openWithIncident('one-menu', card, s => { s.speed(30); setUp(s); s.frames(50); if (s.shows('pm')) s.press('#pmx'); }, { from });
const wrongs = pm => +pm.Impact.match(/^(\d+) orders? at the wrong price/)[1];
const NOBODY = /[Nn]o one paid a wrong price\.|prices stayed right everywhere|no customer paid a wrong price|Prices were right everywhere|right every time/;

// Defect: with Stop B selling, "No one paid a wrong price" beside a count of wrong orders: B sells
// at the old price as soon as the road opens, before the card arrives.
test('stop selling: wrong prices after the road opens are in the story', () => {
  let some = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const shop = open(6, seed);
    shop.press(STOP);
    const pm = shop.nextReport();
    if (wrongs(pm)) assert.doesNotMatch(pm.all, NOBODY);
    const after = +(pm['Root cause'].match(/before the card with the new price arrived, so (\d+) orders?/)?.[1] ?? 0);
    assert.match(pm['Root cause'], /couldn't hear from the master board, so it stopped selling\. No one paid a wrong price while the road was closed, but \d+ customers were turned away/);
    assert.equal(after, wrongs(pm), pm.all);
    if (after) some++;
  }
  assert.ok(some > 3, `${some} nights with wrong prices after the road opened`);
});

test('the road closes: keep selling, sync copy all along, and stop selling only from midway', () => {
  let pm = open(6).nextReport();
  assert.match(pm['Root cause'], /kept selling at its board's old price: availability chosen over consistency\.$/);
  assert.match(pm['What happened'], /The owner changed the price to \$12 20 s in\./);

  pm = drawn('road closes', s => s.step(3)).nextReport();
  assert.equal(wrongs(pm), 0);
  assert.match(pm['Root cause'], /prices stayed right everywhere, but the owner couldn't change any of them/);
  assert.match(pm['What happened'], /could not finish until the road reopened/);

  const shop = open(6);
  shop.frames(50);
  shop.press(STOP);
  pm = shop.nextReport();
  assert.match(pm.title, /B keeps selling, then B stops selling from 2:\d\d in the split/);
  assert.match(pm['Root cause'], /had to stop selling, \d+ customers were turned away: consistent, not available\. While Shop B kept selling it used its own board, and \d+ orders went out at a wrong price/);
});

// Defect: Sync copy clicked during the split got the credit: "prices stayed right everywhere", beside wrong orders.
test('sync copy turned on during the split does not claim that prices stayed right', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const shop = open(6, seed);
    shop.frames(20);
    shop.press(mode('sync'));
    shop.frames(3);
    assert.doesNotMatch(shop.text('caption'), /guaranteed current/);
    const pm = shop.nextReport();
    assert.ok(wrongs(pm) > 5);
    assert.doesNotMatch(pm.all, NOBODY);
    assert.match(pm.title, /async copy, then sync copy from 1:\d\d/);
    assert.match(pm['Root cause'], /switched to sync copy at 1:\d\d; that only covers changes made after it was on/);
  }
});

// Defect: click Sync copy while B is behind: the caption said "Shop B is never behind" beside
// "18 s behind", and the postmortem was titled "sync copy" while it explained async.
test('switching to sync copy while B is behind', () => {
  let reports = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const shop = open(1, seed);
    shop.frames(5);
    shop.press(mode('sync'));
    shop.frames(3);
    assert.match(shop.text('sL'), /\d+ s/);
    assert.doesNotMatch(shop.text('caption'), /never behind/);
    assert.match(shop.text('caption'), /Shop B is \d+ s behind and its customers pay the old \$15 until the card lands/);
    shop.until('B caught up', () => shop.text('sL') === 'in sync');
    shop.frames(3);
    assert.match(shop.text('caption'), /never behind/);
    const pm = shop.report();
    if (!pm) continue;
    reports++;
    assert.match(pm.title, /charged the old price · async copy, then sync copy from 0:3\d/);
    assert.match(pm['Root cause'], /^Async copy: .*You switched to sync copy at 0:3\d; that only covers changes made after it was on/);
    assert.match(pm[PREV], /has to be on before the price changes/);
  }
  assert.ok(reports > 3);
});

test('the old price report as it was: async copy, shared or dedicated courier', () => {
  const pm = open(1, 4).nextReport();
  assert.match(pm.title, /· async copy, shared courier, 20 s trip$/);
  assert.match(pm['What happened'], /changed the price to \$12 at 0:20\. Shop B showed the old price for \d+ s, until the courier arrived/);
  assert.match(pm['Root cause'], /shared courier the card first waited 40 s for a ride\.$/);
  assert.match(pm[PREV], /^A dedicated courier/);
  const fast = open(2, 2);
  fast.slide('trip', 60);
  const own = fast.nextReport();
  assert.doesNotMatch(own['Root cause'], /shared courier/);
  assert.doesNotMatch(own[PREV], /dedicated courier/);
});

// Defect: an incident drawn while the owner still waits for a sync OK. Its own price change was
// refused, and the postmortem told it as done ("the price dropped to $10").
test('a price change that was refused is told as refused', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60 && seen.size < 3; seed++) {
    const shop = open(3, seed);
    shop.press('#draw');
    const card = ['Happy hour', 'stuck in traffic', 'falls off the wall'].find(c => shop.text('incT').includes(c));
    if (!card || seen.has(card)) continue;
    seen.add(card);
    const pm = shop.nextReport();
    assert.ok(pm.title.includes(card));
    assert.doesNotMatch(pm['What happened'], /price dropped to \$10|as the owner changed the price|The owner started a price change|went back to/);
    assert.match(pm['What happened'], /[Tt]he owner tried to (change|drop) the price to \$\d+.*but was told: “The owner is still waiting for Shop B to confirm the last change\.”/);
  }
  assert.equal(seen.size, 3);
});

test('happy hour and traffic when the change did happen', () => {
  let pm = drawn('Happy hour').nextReport();
  assert.match(pm['What happened'], /the price dropped to \$10 for 3 minutes and went back to \$12, while customers doubled/);
  assert.match(pm['Root cause'], /^Every B customer between .* It happened twice: at the start, with twice as many customers as usual, and again at the end/);
  pm = drawn('Happy hour', s => s.press(mode('rfp'))).nextReport();
  assert.equal(wrongs(pm), 0);
  assert.match(pm['Root cause'], /^B phoned A for every price: right every time/);
  pm = drawn('stuck in traffic').nextReport();
  assert.match(pm['What happened'], /right as the owner changed the price to \$16/);
  assert.match(pm['Root cause'], new RegExp(`showed the old price until the slow courier arrived, and ${wrongs(pm)} orders`));
  const shop = drawn('stuck in traffic', s => s.press(mode('sync')));
  shop.frames(3);
  pm = shop.nextReport();
  assert.match(pm['What happened'], /as the owner asked for a change to \$16/);
  assert.match(pm['Root cause'], /no customer paid a wrong price\. But the owner's change waited for the slow round trip/);
});

test('the fallen board: lost, already on its way, or not confirmed yet', () => {
  let pm = drawn('falls off the wall').nextReport();
  assert.match(pm['Root cause'], /still in the courier's bag .* Shop B took over with \$12 on its board: .* is gone/);
  assert.match(pm.Impact, /The owner's change to \$15 was lost/);
  assert.match(pm[PREV], /^A dedicated courier/);
  pm = drawn('falls off the wall', s => s.press(DEDICATED)).nextReport();
  assert.match(pm['Root cause'], /had already left with the courier.*Nothing was lost/);
  assert.match(pm.Impact, /No confirmed change went down with the board/);
  pm = drawn('falls off the wall', s => s.press(mode('sync'))).nextReport();
  assert.match(pm['Root cause'], /not confirmed yet, so the owner has to ask for it again/);
});

// Whatever the reader presses midway: no praise for right prices beside a count of wrong ones.
test('random play: the words agree with the counters', () => {
  const buttons = [mode('async'), mode('sync'), mode('sync'), mode('rfp'), mode('ryw'), STOP, KEEP, DEDICATED, '[data-at="B"]', '[data-at="A"]', '[data-price="12"]', '[data-price="16"]'];
  let reports = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let x = seed * 7919;
    const luck = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
    const shop = open(1 + seed % 6, seed);
    for (let i = 0; i < 300; i++) {
      shop.frames(1);
      if (luck() < 0.03) shop.press(buttons[Math.floor(luck() * buttons.length)]);
      if (luck() < 0.015) shop.press('#draw');
      const pm = shop.report();
      if (!pm) continue;
      reports++;
      if (wrongs(pm)) assert.doesNotMatch(pm['Root cause'], NOBODY, pm.all);
      if (/but was told/.test(pm['What happened'])) assert.doesNotMatch(pm['What happened'], /dropped to \$10 for 3 minutes/);
      if (/^\S+ [^·]*· sync copy, [^,]*,[^,]*$/.test(pm.title)) assert.doesNotMatch(pm['Root cause'], /With async copy|You switched/);
      assert.doesNotMatch(pm.all, /undefined|NaN|null/);
      shop.press('#pmx');
    }
  }
  assert.ok(reports > 60, `${reports} reports read`);
});

// Seeds where the deck gives these cards at these moments, from the lesson as it opens (step 1).
// plan = [frames to wait, card expected or button to press], one frame = 1 shop second.
function night(seed, plan) {
  const shop = openLesson('one-menu', { seed }), reports = [];
  const look = () => { const pm = shop.report(); if (pm) { reports.push(pm); shop.press('#pmx'); } };
  shop.speed(10);
  for (const [wait, what] of plan) {
    shop.frames(wait);
    look();
    if (what[0] === '[') { shop.press(what); continue; }
    shop.press('#draw');
    assert.match(shop.text('incT'), new RegExp(what));
  }
  shop.speed(30);
  for (let i = 0; i < 250; i++) { shop.frames(1); look(); }
  return title => { const pm = reports.find(x => x.title.includes(title)); assert.ok(pm, title); return pm; };
}

// Defect: "twice as many of them ... at the start and at the end", though the rush is over when the price goes back.
test('happy hour: only the first change meets a double crowd', () => {
  for (const seed of [2, 7]) {
    const pm = night(seed, [[90, 'Happy hour']])('Happy hour');
    assert.doesNotMatch(pm['Root cause'], /twice as many of them/);
    assert.match(pm['Root cause'], /at the start, with twice as many customers as usual, and again at the end/);
  }
});

// Defect: "B phoned A for every price: right every time" while the phone line was cut.
test('read from primary with the phone line cut: no claim that every call got through', () => {
  const RFP = [3, mode('rfp')];
  const nights = [
    [19, [RFP, [99, 'road closes'], [30, 'Happy hour']], 'Happy hour'],
    [1, [RFP, [1, '[data-at="B"]'], [145, 'road closes'], [40, 'Happy hour']], 'Happy hour'],
    [17, [RFP, [99, 'road closes'], [10, 'stuck in traffic']], 'stuck in traffic'],
  ];
  for (const [seed, plan, card] of nights) {
    const pm = night(seed, plan)(card);
    assert.doesNotMatch(pm['Root cause'], /for every price|right every time|didn't reach them/);
    assert.match(pm['Root cause'], /When the call can't get through, Shop B sells at its own board's price/);
    if (/traffic/.test(card)) assert.match(pm[PREV], /keeps customers safe from it whenever the call gets through/);
  }
});

// Defect: "For the customers there was nothing to prevent", beside 13 wrong orders from a change made before sync copy.
test('sync copy turned on while an earlier change is still travelling, then traffic', () => {
  for (const seed of [9, 31]) {
    const pm = night(seed, [[5, mode('sync')], [5, 'stuck in traffic']])('stuck in traffic');
    assert.ok(wrongs(pm) > 0);
    assert.doesNotMatch(pm[PREV], /nothing to prevent/);
    assert.match(pm['Root cause'], /an earlier change was still on its way to Shop B/);
  }
});

// Defect: with A's board on the floor: "the price was changed again: Shop A now charges $13 and Shop B $14".
test('both managers, and the master board falls before the cards have crossed', () => {
  for (const seed of [3, 11]) {
    const pm = night(seed, [[100, DEDICATED], [0, 'falls off'], [2, 'Both managers']])('Both managers');
    assert.doesNotMatch(pm['Root cause'], /changed again|now charges?|When two cards cross/);
    assert.match(pm['Root cause'], /A's master board fell before both cards had arrived\. A's \$13 was lost without anyone being told/);
  }
  assert.match(drawn('Both managers').nextReport()['Root cause'], /When two cards cross.* last write wins\. A's \$13 was thrown away without anyone being told, and both shops now charge \$14\./);
});

// From the last play-through: step 6 asks the reader to try a price change under sync copy.
// It never goes through while the road is closed, but the report counted it as made.
test('a price change still waiting for the other shop is not reported as made', () => {
  const page = openLesson('one-menu');
  page.step(6);
  page.speed(page.find('[data-sp]').at(-1).dataset.sp);
  page.frames(10);
  page.press('[data-mode="sync"]');
  page.frames(3);
  page.press('[data-price="15"]');
  const pm = page.nextReport();
  assert.doesNotMatch(pm.all, /You also changed the price/);
  assert.match(pm.Impact, /You also tried to change the price, but the other shop's OK had not come/);
});
