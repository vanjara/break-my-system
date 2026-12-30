const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 14 (The central kitchen). A held-up pizza is only counted as late when it leaves,
// so the postmortem must wait for it, and say so when more can still come out late.
const PREV = 'What would have prevented it', SPLIT = '[data-lay="split"]', ONE = '[data-lay="one"]';
const stations = (shop, n) => shop.find('#ks button').find(b => b.textContent.startsWith(`${n} `)).send('click');

function open(step) {
  const shop = openLesson('central-kitchen');
  shop.step(step);
  shop.speed(4); // one frame = 1.2 shop seconds
  return shop;
}
const drawn = (card, setUp = () => {}) => openWithIncident('central-kitchen', card, s => { s.speed(4); setUp(s); });
const refunds = shop => +shop.text('sLb').match(/^\d+/)[0];
const counted = pm => +pm.Impact.match(/(\d+) pizzas? late or refunded/)[1];
const lateTold = pm => +pm['Root cause'].match(/(\d+) pizzas? came out late/)[1];
function wait(shop, frames) { shop.frames(frames); return refunds(shop); }

// Defect: the report came before the delayed pizzas did: "0 pizzas came out late, $0 lost", then the refunds appeared.
test('sauce station down: the report counts the pizzas it delayed', () => {
  let some = 0;
  for (const offset of [0, 4, 8, 12, 16]) {
    const shop = open(4);
    shop.frames(offset);
    shop.press('#dSauce');
    const pm = shop.nextReport();
    const later = wait(shop, 200);
    assert.equal(counted(pm), later, `${pm.Impact} But ${later} refunds on the page.`);
    assert.equal(lateTold(pm), later);
    assert.match(pm.Impact, new RegExp(`\\$${later * 15} lost\\.$`));
    if (later) some++;
  }
  assert.ok(some >= 3, `${some} nights with late pizzas`);
});

test('every incident in every layout: the count is final, or the report says it can grow', () => {
  for (const layout of [ONE, SPLIT]) for (const k of [4, 8]) {
    for (const start of ['#dSauce', 'Hatches jam', 'Everyone has to change', 'find the rule', 'breaks the oven team']) {
      const setUp = s => { s.press(layout); stations(s, k); };
      let shop;
      if (start[0] === '#') { shop = open(1); setUp(shop); shop.press(start); } else shop = drawn(start, setUp);
      const pm = shop.nextReport(), later = wait(shop, 200);
      if (!/still catching up/.test(pm.Impact)) assert.equal(counted(pm), later, `${pm.title}: ${pm.Impact} But ${later} on the page.`);
      assert.doesNotMatch(pm.all, /undefined|NaN|null/);
    }
  }
});

test('step 6: a long meeting makes pizzas late for a while, and the report says so', () => {
  const shop = open(6), pm = shop.nextReport(), later = wait(shop, 300);
  assert.ok(counted(pm) > 0 && later > counted(pm));
  assert.match(pm.Impact, /still catching up, so more pizzas can come out late after this report/);
  assert.match(pm['Root cause'], /8 teams .* every room paused 98 s\..*distributed monolith.* came out late so far\./);
});

test('dinner rush: the oven gets its share of the blame', () => {
  const shop = open(3);
  shop.press('#dSauce');
  const pm = shop.nextReport();
  assert.ok(counted(pm) > 0);
  assert.match(pm.Impact, /Orders came faster than the oven bakes \(6 a minute against 4\), so part of the lateness comes from that/);
  assert.doesNotMatch(pm['Root cause'], /sat idle/); // the oven still had a line to bake
  const change = open(3);
  change.press('#chg');
  assert.doesNotMatch(change.nextReport().title, /cost money/);
});

test('skipping the garnish is "nothing lost" only when nothing was lost', () => {
  let shop = open(4);
  shop.press('#dGarn');
  let pm = shop.nextReport();
  assert.equal(counted(pm), 0);
  assert.match(pm['Root cause'], /skipped it and went out without basil\. Nothing was lost/);
  shop = open(4);
  shop.press('#dSauce');
  shop.frames(10);
  shop.press('#dGarn');
  shop.until('the garnish report', () => shop.report()?.title.includes('Garnish'));
  pm = shop.report();
  if (counted(pm)) assert.doesNotMatch(pm['Root cause'], /Nothing was lost/);
});

test('one big kitchen: no hatches to jam, and no advice about hand-offs it does not have', () => {
  const pm = drawn('Hatches jam', s => s.press(ONE)).nextReport();
  assert.doesNotMatch(pm['What happened'], /every hand-off took 15 s/);
  assert.match(pm['Root cause'], /no hatches, so nothing changed/);
  assert.doesNotMatch(pm[PREV], /Fewer hand-offs/);
  const split = drawn('Hatches jam', s => { s.press(SPLIT); stations(s, 8); }).nextReport();
  assert.match(split['Root cause'], /crosses 7 hatches, and every hatch crossed during the jam took 12 s longer/);
});

test('changes made while the incident ran are named', () => {
  let shop = drawn('find the rule', s => s.press(SPLIT));
  shop.frames(10);
  shop.press('#track');
  let pm = shop.nextReport();
  assert.match(pm.Impact, /You changed the tracking board before this report/);
  assert.match(pm['Root cause'], /no map of who owns what: it took 48 s to find\. The tracking board came too late/);
  shop = drawn('Everyone has to change', s => { s.press(SPLIT); s.slide('team', 30); });
  pm = shop.nextReport();
  assert.match(pm['Root cause'], /every room paused 26 s\. One big kitchen with 30 people would have paused 53 s/);
  assert.doesNotMatch(pm.Impact, /You changed/);
});

test('a second change that cuts a meeting short is not told as the full pause', () => {
  const shop = open(6);
  shop.frames(10);
  shop.press('#chg');
  shop.until('the long meeting is reported', () => shop.report()?.title.includes('Everyone has to change'));
  assert.match(shop.report()['Root cause'], /every room was to pause 98 s, but another change sent people back to work after \d+ s/);
});

// Defect: "The skipping itself cost nothing: the losses above have another cause", when the one late pizza
// was the one locked in the garnish room by this very incident.
test('garnish station down with a pizza inside the room', () => {
  let stuck = 0;
  for (const wait of [28, 40, 60, 110, 114, 126]) {
    const shop = openLesson('central-kitchen');
    shop.step(4);
    shop.frames(wait);
    shop.press('#dGarn');
    shop.speed(4);
    const pm = shop.nextReport();
    if (!counted(pm)) { assert.match(pm['Root cause'], /Nothing was lost/); continue; }
    stuck++;
    assert.doesNotMatch(pm['Root cause'], /another cause/);
    assert.match(pm['Root cause'], /one pizza was already in the garnish room, and it was stuck there until the room opened again/);
    assert.doesNotMatch(pm[PREV], /^Nothing/);
  }
  assert.ok(stuck >= 2, `${stuck} nights with a pizza stuck inside`);
});

// Defect: "every room paused 26 s. One big kitchen with 30 people would have paused 53 s", then the advice to merge the rooms.
test('everyone has to change: merging is advised only when it would shorten the pause', () => {
  const setUp = (n, k) => s => { s.press(SPLIT); if (k) stations(s, k); s.slide('team', n); };
  let pm = drawn('Everyone has to change', setUp(30)).nextReport();
  assert.match(pm['Root cause'], /paused 26 s\. .* would have paused 53 s/);
  assert.doesNotMatch(pm[PREV], /merge/);
  for (const [n, k] of [[8, 4], [12, 8]]) assert.match(drawn('Everyone has to change', setUp(n, k)).nextReport()[PREV], /merge them back/);
  pm = drawn('Everyone has to change', s => { s.press(ONE); s.slide('team', 30); }).nextReport();
  assert.match(pm['Root cause'], /the whole kitchen paused 53 s\./);
  assert.doesNotMatch(pm[PREV], /^Nothing/);
});

// Defect: "the whole kitchen paused 68 s", though another change sent everyone back to work after 13 s.
test('a recipe change cut short by another one is not told as the full pause', () => {
  const shop = openLesson('central-kitchen', { seed: 12 });
  shop.step(1);
  shop.slide('team', 40);
  shop.press('[data-dem="6"]');
  shop.frames(100);
  shop.press('#chg');
  shop.frames(10);
  shop.press('#draw');
  assert.match(shop.text('incT'), /breaks the oven team/);
  shop.speed(4);
  let pm;
  for (let i = 0; i < 300 && !/A recipe change/.test(pm?.title); i++) { shop.frames(1); pm = shop.report(); }
  assert.match(pm?.title ?? 'no report', /A recipe change/);
  assert.doesNotMatch(pm['Root cause'], /paused 68 s/);
  assert.match(pm['Root cause'], /was to pause 68 s, but another change sent people back to work after 1[34] s/);
});
