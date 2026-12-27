const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openWithIncident } = require('./helpers/lesson.cjs');

// Lesson 15 (The city loses power). The postmortem must blame what really went wrong under
// the plan the reader chose, and advise only what would have changed that night.
const PLANS = ['Nightly backup, same office', 'Nightly backup copied to City B', 'Warm standby in City B', 'Hot: both cities active'];
const [SAME, NIGHT, WARM, HOT] = PLANS;
const CARDS = ['Storm hits City A', "The backup won't restore", "City B has last month's menu", 'Both cities lose the same supplier', 'Phone forwarding is slow'];
const [STORM, BACKUP, MENU, SUPPLIER, PHONE] = CARDS;
const drill = page => page.press('#drill');

function draw(card, plan, { ttl = 5, drilled = false } = {}) {
  return openWithIncident('city-outage', card, page => {
    page.press(plan);
    page.slide('ttl', ttl);
    if (drilled) drill(page);
    page.press(page.find('[data-sp]').at(-1).textContent);
  });
}
const report = (...night) => draw(...night).nextReport();

// Defect: with the only backup in the flooded office, the report said that drills, a fresh
// menu or faster phone forwarding would have prevented losing every record.
test('with the backup in the same office, only a copy elsewhere is said to prevent the loss', () => {
  for (const card of CARDS) for (const drilled of [false, true]) {
    const pm = report(card, SAME, { drilled });
    assert.match(pm.Impact, /every record/);
    assert.match(pm['What would have prevented it'], /^A copy .*in another city/, card);
    assert.doesNotMatch(pm['What would have prevented it'], /drill: restore|configuration as code|Lower the forwarding/, card);
  }
  assert.doesNotMatch(report(MENU, SAME)['What happened'], /standby had last month's menu/, 'there is no standby on this plan');
  assert.match(report(SUPPLIER, SAME)['Root cause'], /its records, its order desk and its dough all came from City A/);
});

// Defect: the page blamed the forwarding time the reader had set, and advised lowering it,
// on a night when forwarding took 30 minutes whatever they set.
test('slow phones: a low forwarding time is not blamed, and not advised again', () => {
  for (const plan of [NIGHT, WARM]) for (const ttl of [1, 5, 29]) {
    const page = draw(PHONE, plan, { ttl });
    page.until('callers are being moved over', () => /still dial the dead office/.test(page.text('caption')));
    assert.match(page.text('caption'), new RegExp(`up to 30 min, longer than the ${ttl} min \\(TTL\\) you set`));
    const pm = page.nextReport();
    assert.match(pm['What happened'], /took 30 minutes/);
    assert.match(pm['Root cause'], new RegExp(`You had set forwarding to ${ttl} min, but .* longer than it was told`));
    assert.match(pm['What would have prevented it'], new RegExp(`^A lower forwarding time \\(TTL\\) wouldn't have helped: yours was ${ttl} min`));
  }
});

test('slow phones: when the setting itself was slow, lowering it is still the advice', () => {
  const page = draw(PHONE, WARM, { ttl: 60 });
  page.until('callers are being moved over', () => /still dial the dead office/.test(page.text('caption')));
  assert.match(page.text('caption'), /their phones remember the old number for up to 60 min \(TTL\)/);
  const pm = page.nextReport();
  assert.match(pm['What happened'], /took 60 minutes/);
  assert.match(pm['What would have prevented it'], /^Lower the forwarding time/);
});

// Also on the later list: a drill advised to a shop that already drills, or where nothing went wrong.
test('advice fits: never what the shop already does, and none where nothing went wrong', () => {
  for (const card of [BACKUP, MENU]) {
    for (const plan of [NIGHT, WARM]) {
      const without = report(card, plan), withDrill = report(card, plan, { drilled: true });
      assert.match(without['What would have prevented it'], card === BACKUP ? /^A monthly DR drill/ : /^Build the standby/);
      assert.match(withDrill['What would have prevented it'], /^It was prevented/);
      assert.equal(/The rest comes with this plan: nothing since midnight/.test(withDrill['Root cause']), plan === NIGHT, 'the losses that remain are explained');
      if (card === MENU) assert.doesNotMatch(withDrill['What happened'], /had last month's menu/);
    }
  }
  for (const card of [BACKUP, MENU, PHONE]) for (const drilled of [false, true]) {
    const pm = report(card, HOT, { drilled });
    assert.match(pm.Impact, /City B closed 0 min · 0 calls missed/);
    assert.match(pm['What would have prevented it'], /^Nothing went wrong here/, card);
  }
  assert.doesNotMatch(report(STORM, WARM, { ttl: 1 })['What would have prevented it'], /shorter phone-forwarding/);
});

test('the shared supplier: the closing time in the story matches the count', () => {
  assert.match(report(SUPPLIER, NIGHT)['Root cause'], /Restoring the backup took longer still: 3 h/);
  for (const plan of [WARM, HOT]) {
    const pm = report(SUPPLIER, plan);
    assert.match(pm.Impact, /City B closed 1 h 30 min/);
    assert.doesNotMatch(pm['Root cause'], /longer still/);
  }
});

// From an independent play-through: advice that would have changed nothing that night.
test('advice fits the plan: what would really have made the night better', () => {
  assert.match(report(PHONE, WARM, { ttl: 30 })['What would have prevented it'], /^A lower forwarding time \(TTL\) wouldn't have helped/);
  assert.match(report(SUPPLIER, NIGHT)['What would have prevented it'], /^First a faster way back, like a warm standby/);
  assert.match(report(SUPPLIER, WARM)['What would have prevented it'], /^A second supplier/);
  const drilled = report(BACKUP, WARM, { drilled: true });
  assert.doesNotMatch(drilled.all, /backup had a fault/, 'without the drill this plan has a good copy and old steps');
  assert.match(drilled['Root cause'], /found the old steps and got them fixed/);
});

// The plain nights were right before and must keep their story.
test('the storm on its own keeps its story under each plan', () => {
  assert.match(report(STORM, SAME)['Root cause'], /same office as the records, so the flood took both/);
  assert.match(report(STORM, NIGHT)['Root cause'], /last copy outside City A was made at midnight/);
  assert.match(report(STORM, WARM)['Root cause'], /Copies every 5 minutes meant/);
  assert.match(report(STORM, HOT)['Root cause'], /City B never stopped/);
});
