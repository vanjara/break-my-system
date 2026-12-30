const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 5 (The oven breaks). The postmortem must describe the outage the reader just
// watched: the fixes that were on while a part was down, and whether they helped.
const SPARE = '[data-fix="spare"]', CONTRACT = '[data-fix="contract"]', CASH = '[data-fix="cash"]';

function open(step) {
  const shop = openLesson('oven-breaks');
  shop.step(step);
  shop.speed(60); // one frame = 6 shop seconds
  shop.frames(1);
  return shop;
}
const click = (shop, part) => shop.find('.comp').find(g => g.getAttribute('aria-label').includes(part)).send('click');

// Defect: the title and the causes came from the fixes on when the part broke, so a fix
// turned on during the outage, as step 5 asks, was reported as "none" and "no plan B".
test('a cash fallback turned on during the outage is in the postmortem', () => {
  const shop = open(5);
  shop.frames(100);
  shop.press(CASH);
  const pm = shop.nextReport();
  assert.match(pm.title, /fixes: cash fallback \(added at 11:0\d\)/);
  assert.match(pm.Impact, /\d+ sent to the ATM/);
  assert.doesNotMatch(pm['Root cause'], /and there was no plan B for them/);
  assert.match(pm['Root cause'], /Until 11:0\d there was no plan B .* Then you turned on the cash fallback/);
  assert.doesNotMatch(pm['What would have prevented it'], /Working as designed/);
});

test('cash fallback: on all along, never on, or turned off midway', () => {
  let shop = open(1);
  shop.press(CASH);
  click(shop, 'Card reader');
  let pm = shop.nextReport();
  assert.match(pm.title, /fixes: cash fallback$/);
  assert.match(pm['What would have prevented it'], /^Working as designed/);

  pm = open(5).nextReport();
  assert.match(pm.title, /fixes: none$/);
  assert.match(pm['Root cause'], /no plan B for them/);

  shop = open(1);
  shop.press(CASH);
  click(shop, 'Card reader');
  shop.frames(100);
  shop.press(CASH);
  pm = shop.nextReport();
  assert.match(pm.title, /cash fallback \(off at \d+:\d\d\)/);
  assert.match(pm['Root cause'], /until you turned it off .* after that they couldn't pay/);
  assert.doesNotMatch(pm['What would have prevented it'], /Working as designed/);
});

// Defect: a click on the idle spare told the usual story: every oven down, then the
// spare taking over, while both ovens baked at 8 a minute.
test('breaking only the idle spare is not told as a rescue or a full stop', () => {
  const shop = open(1);
  shop.press(SPARE);
  shop.frames(3);
  click(shop, 'Spare oven');
  shop.frames(3);
  assert.equal(shop.text('sCap'), '8/min');
  assert.doesNotMatch(shop.text('caption'), /Every oven is down|Pizzas inside are ruined/);
  assert.match(shop.text('caption'), /The spare oven is down .* still bake 8 a minute/);
  const pm = shop.nextReport();
  assert.doesNotMatch(pm.all, /took over|N\+1 did its job|was ruined/);
  assert.match(pm['Root cause'], /only the spare, and the ovens in use kept baking/);
});

// Also on the later list: a spare bought during the breakdown saves the night, but the
// postmortem said "fixes: none" and advised buying one.
test('a spare bought during the breakdown gets the credit', () => {
  const shop = open(2);
  shop.frames(50);
  shop.press(SPARE);
  const pm = shop.nextReport();
  assert.match(pm.title, /spare oven \(added at 7:0\d\)/);
  assert.match(pm['Root cause'], /no spare when it broke\. You bought one at 7:0\d; .* took over, and capacity came back to normal/);
  assert.match(pm['What would have prevented it'], /bought before the breakdown/);
});

test('the spare is praised only when it covered the whole outage', () => {
  assert.match(open(4).nextReport()['What would have prevented it'], /N\+1 did its job/);
  for (const second of ['Oven 1', 'Spare oven']) {
    const shop = open(4);
    shop.frames(50);
    click(shop, second);
    const pm = shop.nextReport();
    assert.doesNotMatch(pm.all, /N\+1 did its job|capacity came back to normal/, `after ${second} breaks too`);
  }
});

test('with no spare the cause fits the ovens that were really out', () => {
  assert.match(open(2).nextReport()['Root cause'], /one of two ovens down, the kitchen could bake 4 a minute/);
  assert.match(open(3).nextReport()['Root cause'], /only oven: a single point of failure/);
  const shop = open(2);
  shop.frames(50);
  click(shop, 'Oven 1');
  assert.match(shop.nextReport()['Root cause'], /For 55 min no oven worked at all/);
});

// From an independent play-through: a fix switched off and on again, or on for only part of
// the outage, was told as if it had been on all along, or never.
test('a fix that was on for only part of the outage is told that way', () => {
  let shop = open(1);
  shop.press(CASH);
  shop.frames(1);
  click(shop, 'Card reader');
  shop.frames(50);
  shop.press(CASH);
  shop.frames(450);
  shop.press(CASH);
  let pm = shop.nextReport();
  assert.match(pm.title, /cash fallback \(on and off\)/);
  assert.match(pm['Root cause'], /For 15 min the cash fallback sent .* For the other 45 min it was off/);
  assert.doesNotMatch(pm.all, /Working as designed/);

  for (const end of [s => s.press(SPARE), s => click(s, 'Spare oven')]) { // sold, or broken, after 3 minutes of work
    shop = open(2);
    shop.frames(10);
    shop.press(SPARE);
    shop.frames(40);
    end(shop);
    pm = shop.nextReport();
    assert.match(pm.title, /spare oven/);
    assert.match(pm['Root cause'], /took over for part of the outage, but not all of it/);
  }

  shop = openWithIncident('oven-breaks', 'Fire inspection', s => { s.speed(60); s.press(SPARE); });
  shop.frames(12);
  shop.press(SPARE);
  pm = shop.nextReport();
  assert.doesNotMatch(pm.all, /barely touched service/);
  assert.match(pm['Root cause'], /helped for only part of the check/);
});

test('a spare that broke on standby was not covering for anything', () => {
  const shop = open(1);
  shop.press(SPARE);
  shop.frames(1);
  click(shop, 'Spare oven');
  shop.frames(100);
  click(shop, 'Oven 1');
  assert.match(shop.nextReport()['Root cause'], /^It was on standby when it broke/);
});

test('a shop with one cook is advised a second one, not a third', () => {
  const sick = openWithIncident('oven-breaks', 'calls in sick', s => { s.press('One oven, one cook'); s.speed(60); });
  assert.match(sick.nextReport()['What would have prevented it'], /a second cook/);
});

test('two parts down together for a moment do not decide the whole story', () => {
  const shop = open(2);
  shop.until('Oven 2 is nearly fixed', () => /fix in 0:[12]\d/.test(shop.text('caption')));
  click(shop, 'Oven 1');
  assert.doesNotMatch(shop.nextReport().all, /For 0 min|both|no oven worked/);
});

test('a power flicker is not said to spare a shop with a spare on another circuit', () => {
  for (const setup of ['One oven, one cook', 'Two ovens, two cooks']) {
    const pm = openWithIncident('oven-breaks', 'Power flicker', s => { s.press(setup); s.speed(60); }).nextReport();
    assert.doesNotMatch(pm['What would have prevented it'], /spare/, 'a spare needs the same minute to warm up');
    if (/One/.test(setup)) assert.doesNotMatch(pm['Root cause'], /All the ovens/);
  }
});

// Also on the later list: advice to buy the repair contract the shop already had.
test('the repair contract: no advice to buy it twice, and no credit when it came too late', () => {
  let shop = open(1);
  shop.press(CONTRACT);
  click(shop, 'Oven 1');
  let pm = shop.nextReport();
  assert.match(pm['Root cause'], /fixed in 15 min instead of 60/);
  assert.doesNotMatch(pm['What would have prevented it'], /repair contract/);

  shop = open(2);
  shop.frames(20);
  shop.press(CONTRACT);
  pm = shop.nextReport();
  assert.match(pm['What happened'], /out for 60 min/);
  assert.match(pm['What would have prevented it'], /contract came too late for this one/);
});

// Also on the later list: a ruined pizza was in the story but not in the losses.
test('a pizza is called ruined exactly when the losses count it', () => {
  let ruinedNights = 0;
  for (let wait = 0; wait < 12; wait++) {
    const shop = open(1);
    shop.frames(wait);
    click(shop, 'Oven 1');
    const pm = shop.nextReport();
    const told = /pizza inside was ruined/.test(pm['What happened']), counted = /, 1 pizza ruined/.test(pm.Impact);
    assert.equal(told, counted, `${pm['What happened']} / ${pm.Impact}`);
    if (counted) { ruinedNights++; assert.doesNotMatch(pm.Impact, /\$0 lost/); }
  }
  assert.ok(ruinedNights > 0 && ruinedNights < 12, 'both kinds of night were tried');
});

test('a power flicker tells how long each oven was really out', () => {
  const plain = openWithIncident('oven-breaks', 'Power flicker', s => s.speed(60)).nextReport();
  assert.match(plain['What happened'], /They were back after 1 min/);
  const both = openWithIncident('oven-breaks', 'Power flicker', s => { s.speed(60); s.step(2); s.speed(60); });
  both.until('the flicker is reported', () => /Power flicker/.test(both.text('pmt')));
  assert.match(both.report()['What happened'], /already broken stayed down longer/);
});
