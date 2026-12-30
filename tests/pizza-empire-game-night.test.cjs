const assert = require('node:assert/strict');
const { test } = require('node:test');
const { openLesson } = require('./helpers/lesson.cjs');

// Lesson 16 (Game Night). The sentence that sums up the night must agree with the table of
// incidents and the sums right beside it.
const money = words => Number(words.replace('−', '-').replace(/[$,]/g, ''));

function play(setUp, seed) {
  const page = openLesson('game-night');
  if (typeof setUp === 'string') page.press(setUp);
  else { page.press('[data-pre="none"]'); for (const defence of setUp) page.press(`[data-k="${defence}"]`); }
  page.slide('seed', seed);
  page.press('#kick');
  page.press('#skip');
  return {
    page,
    says: page.text('insight'),
    incidents: page.el('pmb').children.map(row => {
      const [, name, covered, cost] = row.children.map(c => c.textContent);
      return { name: name.replace(/^\S+ /, ''), covered: covered.startsWith('✓'), cost: money(cost) };
    }),
  };
}

// Defect: "hurt most" looked only at incidents without a defence, so a storm that cost
// $1,748 in spite of its defence lost to a $560 one in the row above it.
test('"hurt most" names the most expensive incident in the table', () => {
  const night = play('[data-pre="bal"]', 3);
  assert.match(night.says, /^“Storm in City A” hurt most: \$1,748, even with Warm standby in City B on\./);
  assert.match(night.says, /no defence for, “Shop B3 gray failure” cost the most: \$560/);

  const seen = { covered: 0, uncovered: 0 };
  for (const preset of ['bal', 'gold', 'cheap']) for (let seed = 1; seed <= 18; seed++) {
    const { says, incidents } = play(`[data-pre="${preset}"]`, seed);
    const most = says.match(/^“([^”]+)” hurt most: \$([\d,]+)/);
    if (!most) continue;
    const named = incidents.find(i => i.name === most[1]);
    assert.equal(named.cost, money(most[2]), `${preset} ${seed}`);
    assert.ok(named.cost > 0, `${preset} ${seed}: something that cost $0 hurt nobody`);
    assert.ok(named.cost >= Math.max(...incidents.map(i => i.cost)) - 1, `${preset} ${seed}: ${says}`);
    seen[named.covered ? 'covered' : 'uncovered']++;
  }
  assert.ok(seen.covered > 1 && seen.uncovered > 1, 'nights of both kinds were tried');
});

test('a night when nothing cost anything is not blamed on an incident', () => {
  const { says, incidents } = play('[data-pre="bal"]', 36);
  assert.ok(incidents.every(i => i.cost === 0) && incidents.some(i => !i.covered));
  assert.match(says, /^No incident cost you anything tonight/);
});

// Defect: the extra oven bakes in every shop all night, but without a kickoff rush the
// results said it "never fired" and suggested playing without it.
test('the extra oven is never listed among defences that did nothing', () => {
  let nights = 0;
  for (const preset of ['bal', 'gold']) for (const seed of [431, ...Array(30).keys()].map(s => s || 1)) {
    const { says, incidents } = play(`[data-pre="${preset}"]`, seed);
    if (incidents.some(i => i.name === 'Kickoff rush') || !/never fired|sat idle/.test(says)) continue;
    nights++;
    const [, listed = ''] = says.match(/never fired tonight \((.*)\)\. Insurance/) ?? [];
    assert.doesNotMatch(listed, /Extra oven/, `${preset} ${seed}`);
  }
  assert.ok(nights > 5);
  assert.doesNotMatch(play(['oven'], 431).says, /never fired/, 'the oven on its own');
});

test('the line cap counts as idle only if no line got long enough for it', () => {
  // The longest wait on the six shop cards while the night plays.
  const longestWait = seed => {
    const page = openLesson('game-night');
    page.press('[data-pre="bal"]');
    page.slide('seed', seed);
    page.press('#kick');
    let longest = 0;
    while (page.shows('round')) {
      for (const [, wait] of page.text('cities').matchAll(/wait ([\d.]+) min/g)) longest = Math.max(longest, Number(wait));
      page.frames(2);
    }
    return longest;
  };
  const checked = { idle: 0, busy: 0 };
  for (let seed = 1; seed <= 24; seed++) {
    const { says, incidents } = play('[data-pre="bal"]', seed);
    if (incidents.some(i => /^Halftime/.test(i.name)) || !/never fired/.test(says)) continue;
    const kind = /Line cap/.test(says) ? 'idle' : 'busy';
    if (checked[kind]++ >= 2) continue;
    const longest = longestWait(seed);
    if (kind === 'idle') assert.ok(longest <= 2.6, `seed ${seed}: called idle, but a line reached ${longest} min`);
    else assert.ok(longest > 2.4, `seed ${seed}: no line got past ${longest} min`);
  }
  assert.ok(checked.idle && checked.busy, JSON.stringify(checked));
});

// From an independent play-through: it told the reader to switch on a defence that made the
// night worse, or that didn't fit the budget. Now it says what that very night would have made.
test('the advice to switch a defence on comes true', () => {
  const PRESETS = { none: [], cheap: ['cap', 'jitter'], bal: ['oven', 'cap', 'jitter', 'idem', 'bulk', 'board', 'standby'] };
  const profit = night => money(night.page.text('formula').match(/profit (\S+)$/)[1]);
  const seen = { better: 0, worse: 0 };
  const check = (on, seed) => {
    const night = play(on, seed), advised = night.says.match(/([^.”]+) costs \$[\d,]+ a month\. (On this night|With it, tonight)/);
    if (!advised) return;
    const button = night.page.find('[data-k]').find(b => b.textContent.includes(advised[1].trim()));
    const gain = profit(play([...on, button.dataset.k], seed)) - profit(night);
    const promised = night.says.match(/tonight would have made \$([\d,]+) more profit/);
    if (promised) { assert.equal(gain, money(promised[1]), `${on} ${seed}`); seen.better++; }
    else { assert.ok(gain <= 0, `${on} ${seed}: said it wouldn't pay, but it made $${gain}`); seen.worse++; }
  };
  for (const on of Object.values(PRESETS)) for (let seed = 1; seed <= 8; seed++) check(on, seed);
  check(PRESETS.none, 590030);
  assert.ok(seen.better > 3 && seen.worse > 0, JSON.stringify(seen));
  assert.match(play('[data-pre="gold"]', 3).says, /To fit it in the budget, switch something else off\.$/);
});

// Also on the later list: the sum could be $1 off, because each part was rounded alone.
test('the profit sum adds up to the dollar', () => {
  for (const preset of ['bal', 'gold', 'none']) for (let seed = 1; seed <= 10; seed++) {
    const { page } = play(`[data-pre="${preset}"]`, seed);
    const [sales, defences, losses, profit] = page.text('formula').match(/−?\$[\d,]+/g).map(money);
    assert.equal(sales - defences - losses, profit, `${preset} ${seed}: ${page.text('formula')}`);
    assert.ok(page.text('rstats').includes(page.text('formula').match(/profit (\S+)$/)[1]), 'the card above says the same');
  }
});
