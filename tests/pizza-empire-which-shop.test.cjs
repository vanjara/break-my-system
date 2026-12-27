const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 8 (Which shop?). The postmortem must describe the incident the reader just
// watched: which shop lost the orders, and which rule, checks and backup were on, and when.
const PREV = 'What would have prevented it', BACKUP = '[data-fix="backup"]';
const rule = r => `[data-strat="${r}"]`, checks = c => `[data-hc="${c}"]`;

function open(step, seed = 1) {
  const shop = openLesson('which-shop', { seed });
  shop.step(step);
  shop.speed(60); // one frame = 6 shop seconds
  return shop;
}
const drawn = (card, setUp = () => {}, from = 1) =>
  openWithIncident('which-shop', card, s => { s.speed(60); setUp(s); }, { from });
const lost = shop => +shop.text('sLostB').match(/^\d+/)[0];
const inReport = pm => +pm.Impact.match(/: (\d+) (?:rang|cancelled)/)[1] + +(pm.Impact.match(/lost (\d+) more/)?.[1] ?? 0);
// The red "N cancelled" under each shop's pizzas served, on the map: [Shop A, Shop B].
const cancels = shop => shop.find('#map text').filter((t, i, all) => all[i - 1]?.textContent === 'pizzas served')
  .map(t => parseInt(t.textContent) || 0);

// Defect: after the oven was fixed or the rush was over, the orders left in line were told as
// "Shop B falls behind. Nothing broke", though they were at Shop A, with advice to turn on the rule already on.
test('orders left over from an incident are told as that, at the shop that lost them', () => {
  let told = 0;
  // Nights where it happens: step 5 as it is, and step 3 with a drawn incident.
  for (const [step, seeds] of [[5, [6, 12, 22, 25, 27, 45, 47]], [3, [12, 37, 64, 82]]]) {
    for (const seed of seeds) {
      const shop = open(step, seed), seen = [];
      if (step === 3) shop.press('#draw');
      for (let i = 0; i < 160; i++) {
        shop.frames(1);
        seen.push(cancels(shop));
        const pm = shop.report();
        if (!pm) continue;
        if (/fall/.test(pm.title)) {
          told++;
          const minute = [0, 1].map(k => seen.at(-1)[k] - seen.at(-13)[k]);
          if (Math.abs(minute[0] - minute[1]) > 2) assert.ok(pm.title.includes(minute[0] > minute[1] ? 'Shop A falls' : 'Shop B falls') || pm.title.includes('Both'), `${pm.title} but cancelled ${minute}`);
          assert.doesNotMatch(pm['What happened'], /Nothing broke/);
          assert.match(pm['Root cause'], /built up during earlier trouble/);
          assert.doesNotMatch(pm[PREV], /Weighted 2:1/);
          break;
        }
        shop.press('#pmx');
      }
    }
  }
  assert.ok(told > 5, `such reports were seen (${told})`);
});

test('round robin alone still gets the story of Shop B falling behind', () => {
  const pm = open(1).nextReport();
  assert.match(pm.title, /Shop B falls behind · round robin/);
  assert.match(pm['What happened'], /^Nothing broke\. Shop B's customers/);
  assert.match(pm['Root cause'], /every other order to B: about 5 a minute to a shop that bakes 4/);
  assert.match(pm[PREV], /^Share by real capacity: Weighted 2:1/);
  // Switched to a better rule just before customers gave up: don't advise what is already on.
  let report;
  for (let seed = 1; seed <= 20 && !report; seed++) {
    const late = open(1, seed);
    late.until('B has a long line', () => /min/.test(late.text('sB')) && parseFloat(late.text('sB')) >= 3.4);
    late.press(rule('w'));
    late.frames(60);
    report = late.report();
  }
  assert.match(report['Root cause'], /Round robin gave B half the orders for part of that time/);
  assert.match(report[PREV], /The rule you switched to \(weighted 2:1\), used from the start/);
});

// Defect: a backup hired late "picked up after 5 seconds, so orders kept flowing", beside 11 lost calls.
test('a backup dispatcher gets credit only from the moment they were hired', () => {
  const shop = drawn('dispatcher goes home');
  shop.frames(17);
  shop.press(BACKUP);
  const pm = shop.nextReport();
  assert.ok(lost(shop) > 5);
  assert.doesNotMatch(pm.all, /after 5 seconds|did its job/);
  assert.match(pm.title, /backup dispatcher hired at \d+:\d\d/);
  assert.match(pm['Root cause'], /for 10\d s nobody sent orders to the shops, and \d+ calls rang out\. Then the backup you hired picked up/);
  assert.match(pm[PREV], /hired before anyone gets sick/);
});

test('backup on all along, never, or let go midway', () => {
  let pm = drawn('dispatcher goes home', s => s.press(BACKUP)).nextReport();
  assert.match(pm['Root cause'], /picked up after 5 seconds, so orders kept reaching the shops/);
  assert.match(pm[PREV], /^The backup did its job/);
  pm = drawn('dispatcher goes home').nextReport();
  assert.match(pm['Root cause'], /only one dispatcher\..* rang out after 30 s, while both kitchens ran out of work\. .*single point of failure/);
  assert.match(pm[PREV], /^A second dispatcher/);
  const shop = drawn('dispatcher goes home', s => s.press(BACKUP));
  shop.frames(10);
  shop.press(BACKUP);
  pm = shop.nextReport();
  assert.doesNotMatch(pm.all, /after 5 seconds|did its job/);
  assert.match(pm['Root cause'], /was not there the whole time\. The desk was empty for 1\d\d s in all, and \d+ calls rang out/);
});

// Also on the later list: turn the checks off after they caught the fault and the report said there were none.
test('health checks turned on or off during the outage are told that way', () => {
  let shop = open(5);
  shop.until('B is out', () => /B failed 2 checks and is out/.test(shop.text('caption')));
  shop.press(checks('off'));
  let pm = shop.nextReport();
  assert.doesNotMatch(pm.all, /There were no health checks/);
  assert.match(pm.title, /health checks simple every 15 s, then off from \d:\d\d/);
  assert.match(pm['Root cause'], /took B out of rotation, but you turned them off at \d:\d\d/);

  shop = open(4);
  shop.frames(20);
  shop.press(checks('simple'));
  pm = shop.nextReport();
  assert.match(pm.title, /health checks off, then simple every 15 s/);
  assert.match(pm['Root cause'], /no health checks until \d:\d\d, so.*Once you turned the checks on, they took B out of rotation in \d+ s/);
  assert.match(pm[PREV], /on before the oven broke/);

  assert.match(open(4).nextReport()['Root cause'], /^There were no health checks, so .* usual share under weighted 2:1/);
  assert.match(open(5).nextReport()['Root cause'], /^The dispatcher phoned every 15 s\. B failed 2 checks/);
});

test('step 6: switching to the deep check midway, as it suggests', () => {
  assert.match(open(6).nextReport()['Root cause'], /simple check passed while customers waited: a gray failure/);
  const shop = open(6);
  shop.frames(30);
  shop.press(checks('deep'));
  const pm = shop.nextReport();
  assert.match(pm['Root cause'], /simple check passed: a gray failure\. At \d:\d\d you switched to the deep check/);
  assert.doesNotMatch(pm[PREV], /did its job/);
  const back = +(pm.Impact.match(/(\d+) more went to B/)?.[1] ?? 0);
  assert.equal(/B was put back/.test(pm['Root cause']), back > 0);
});

// Also on the later list: the broken-oven report counted fewer lost orders than the Money lost box.
test('step 5: the lost orders in the report add up to the ones on the page', () => {
  for (const seed of [1, 2, 3, 27]) {
    const shop = open(5, seed), pm = shop.nextReport();
    assert.equal(inReport(pm), lost(shop), pm.Impact);
    assert.equal(/A had to take B's orders too/.test(pm['Root cause']), /\d at Shop A/.test(pm.Impact));
  }
});

// Also on the later list: "both lines growing at the same pace", when Shop A's was twice as long.
test('a stadium rush is told with the orders each shop got', () => {
  const pace = r => drawn('Stadium rush', s => s.press(rule(r))).nextReport()['Root cause'];
  for (const r of ['rr', 'rand', 'least', 'w']) {
    assert.match(pace(r), /[\d.]+ a minute went to A, which bakes 8, and [\d.]+ to B, which bakes 4/);
    assert.doesNotMatch(pace(r), /both lines growing at the same pace/);
  }
  assert.match(pace('w'), /wait grow at about the same pace/);
  assert.match(pace('rr'), /Splitting half and half made it worse/);
});

// Also on the later list: with a rush on top, more orders "sent to B" than were affected in all.
test('overlapping incidents say that each order is counted once', () => {
  const shop = open(4);
  shop.press('#draw');
  assert.match(shop.nextReport().Impact, /Another incident overlapped/);
  assert.doesNotMatch(open(4).nextReport().Impact, /Another incident overlapped/);
});

test('flapping: the report counts the switches that happened', () => {
  let pm = drawn('keeps tripping').nextReport();
  assert.match(pm['Root cause'], /^With no checks/);
  assert.doesNotMatch(pm['What happened'], /0 times/);
  pm = drawn('keeps tripping', s => s.press(checks('simple'))).nextReport();
  assert.match(pm['Root cause'], /then taken out again: flapping/);
  const strict = every => drawn('keeps tripping', s => { s.press(checks('simple')); s.press('[data-rise="6"]'); s.slide('iv', every); }).nextReport();
  assert.match(strict(15)['Root cause'], /kept B out until it had really recovered/);
  assert.match(strict(15)[PREV], /^The health checks did their job\. Now fix the loose wire/);
  pm = strict(5);
  const times = +pm['What happened'].match(/rotation (\d+) time/)[1];
  if (times > 2) { assert.match(pm['Root cause'], /Even 6 good checks were not enough/); assert.doesNotMatch(pm.all, /did their job/); }
});

// Whatever the reader presses midway, no advice to buy what was on all along.
test('random play: praise and advice fit the settings in the title', () => {
  const buttons = [rule('rr'), rule('least'), rule('w'), checks('off'), checks('simple'), checks('deep'), BACKUP];
  let reports = 0;
  for (let seed = 1; seed <= 30; seed++) {
    let x = seed * 7919;
    const luck = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
    const shop = open(1 + seed % 6, seed);
    for (let i = 0; i < 160; i++) {
      shop.frames(1);
      if (luck() < 0.03) shop.press(buttons[Math.floor(luck() * buttons.length)]);
      if (luck() < 0.02) shop.press('#draw');
      const pm = shop.report();
      if (!pm) continue;
      reports++;
      if (/checks (simple|deep) every \d+ s(,|$)/.test(pm.title)) assert.doesNotMatch(pm.all, /^Health checks \(\$20|There were no health checks/m);
      if (/· weighted 2:1, health/.test(pm.title)) assert.doesNotMatch(pm[PREV], /Share by real capacity: Weighted/);
      if (/· least busy, health/.test(pm.title)) assert.doesNotMatch(pm[PREV], /or Least busy/);
      if (/hired at/.test(pm.title)) assert.doesNotMatch(pm.all, /picked up after 5 seconds/);
      assert.doesNotMatch(pm.all, /undefined|NaN|null/);
      shop.press('#pmx');
    }
  }
  assert.ok(reports > 60, `${reports} reports read`);
});

// Two incidents on one night: seeds where the deck gives these cards at these moments.
// plan = [frames to wait, card expected or button to press], one frame = 1 shop second.
function night(seed, setUp, plan) {
  const shop = openLesson('which-shop', { seed }), reports = [];
  for (const what of setUp) if (typeof what === 'number') shop.slide('iv', what); else shop.press(what);
  const look = () => { const pm = shop.report(); if (pm) { reports.push(pm); shop.press('#pmx'); } };
  for (const [wait, what] of plan) {
    shop.frames(wait);
    look();
    if (what[0] === '[') { shop.press(what); continue; }
    shop.press('#draw');
    assert.match(shop.text('incT'), new RegExp(what));
  }
  shop.speed(60);
  for (let i = 0; i < 150; i++) { shop.frames(1); look(); }
  return title => { const found = reports.filter(pm => pm.title.includes(title)); assert.ok(found.length, title); return found; };
}

// Defect: a line filled by a stadium rush was blamed only on Shop B's oven, which ended later.
test('a shop that falls behind after two incidents gets both named', () => {
  for (const [seed, checksOn, first, wait] of [[95, [], 'tripping', 60], [29, [], 'tripping', 60], [4, [checks('simple')], 'dies', 30]]) {
    const [pm] = night(seed, checksOn, [[4, first], [wait, 'rush']])('behind');
    assert.match(pm['Root cause'], /earlier trouble \(.*“Stadium rush”/);
    assert.match(pm[PREV], /capacity for big days/);
    // With no checks A never got B's orders, so B's oven did nothing to A's line.
    if (!checksOn.length && pm.title.includes('Shop A')) assert.doesNotMatch(pm['Root cause'] + pm[PREV], /tripping|oven at B/);
  }
});

// Defect: "A got every order: 10 a minute" during a stadium rush, when 20 a minute came in.
test('with B out during a rush, no made-up number of orders for A', () => {
  const [pm] = night(4, [checks('simple')], [[4, 'dies'], [30, 'rush']])('oven dies');
  assert.doesNotMatch(pm.all, /10 a minute/);
  assert.match(pm['Root cause'], /A had to take B's orders too\. It bakes only 8 a minute/);
});

// Defect: "It was over 4 minutes from the start", when B was out because its oven had been dead.
test('B already out when its oven gets slow: no reason made up', () => {
  const [pm] = night(6, [checks('deep'), '[data-rise="6"]', 60], [[4, 'dies'], [366, 'slow']])('gets slow');
  assert.doesNotMatch(pm['Root cause'], /over 4 minutes from the start/);
  assert.match(pm['Root cause'], /B was already out of rotation when its oven got slow/);
});

// Defect: slow twice on one night: "6 minutes" for 8, and "0 orders affected" beside 25 orders sent to B.
test('the slow oven drawn again before it ended', () => {
  const slow = night(322, [], [[4, 'slow'], [60, 'rush'], [60, 'slow']])('gets slow');
  assert.deepEqual(slow.map(pm => pm['What happened'].match(/for (\S+) minutes/)[1]).sort(), ['6', '8']);
  for (const pm of slow) assert.match(pm.Impact, /^\d+ orders? counted here: .*each order is counted in only one/);
});

// Defect: "12 more went to B later on" and, in the next row, "3 more orders went to the slow oven".
test('the two rows about later orders to B agree', () => {
  for (const seed of [24, 8]) {
    const [pm] = night(seed, [checks('deep'), 5], [[4, 'slow'], [60, 'rush']])('gets slow');
    const told = pm['Root cause'].match(/(\d+) more order/)?.[1];
    assert.ok(told, pm['Root cause']);
    assert.equal(told, pm.Impact.match(/(\d+) more went to B/)?.[1]);
  }
});

// Defect: the checks were off for most of it, and the report blamed the time between calls.
test('tripping oven with the checks off for most of it', () => {
  for (const seed of [7, 18]) {
    const [pm] = night(seed, [checks('simple')], [[4, 'tripping'], [20, checks('off')]])('tripping');
    assert.match(pm['Root cause'], /While the health checks were off, B got orders even during the cut-outs/);
    assert.doesNotMatch(pm['Root cause'], /too far apart/);
  }
});
