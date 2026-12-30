const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Lesson 6 (Everyone calls back at once). Executes the shipped inline script with
// a minimal DOM double and a fake clock; browser QA still covers layout.
const html = fs.readFileSync(path.join(__dirname, '../docs/pizza-empire/call-back.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function makeElement(tag, created) {
  const attrs = {};
  const el = {
    tagName: tag, textContent: '', className: '', disabled: false, hidden: false, style: {}, dataset: {},
    children: [], offsetWidth: 0,
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    append(...c) { el.children.push(...c); },
    replaceChildren(...c) { el.children = c; },
    remove() {},
    addEventListener() {},
    get innerText() { return text(el); },
  };
  el.classList = {
    add(n) { el.classList.toggle(n, true); }, remove(n) { el.classList.toggle(n, false); },
    toggle(n, force) {
      const s = new Set(el.className.split(/\s+/).filter(Boolean));
      const on = force === undefined ? !s.has(n) : force;
      if (on) s.add(n); else s.delete(n);
      el.className = [...s].join(' ');
      return on;
    },
  };
  if (created) created.push(el);
  return el;
}
const text = el => [el.textContent, ...el.children.map(text)].join(' ').trim();

function app(random = Math.random) {
  const ids = new Map(), created = [], byData = { st: [], sp: [] }, pips = [];
  for (const m of html.matchAll(/<(\w+)([^>]*)>/g)) {
    const attr = m[2];
    const id = attr.match(/\bid="([^"]+)"/)?.[1];
    const st = attr.match(/\bdata-(st|sp)="([^"]+)"/);
    if (!id && !st) continue;
    const el = makeElement(m[1]);
    el.className = attr.match(/class="([^"]*)"/)?.[1] || '';
    el.textContent = html.slice(m.index + m[0].length).split('<')[0];
    if (st) { el.dataset[st[1]] = st[2]; byData[st[1]].push(el); }
    if (id) { assert.ok(!ids.has(id), `Duplicate id: ${id}`); ids.set(id, el); }
  }
  for (let i = 0; i < 5; i++) pips.push(makeElement('i'));
  let now = 0, raf = null;
  const document = {
    getElementById(id) { assert.ok(ids.has(id), `Missing element: ${id}`); return ids.get(id); },
    createElement: tag => makeElement(tag, created),
    createElementNS: (ns, tag) => makeElement(tag, created),
    querySelectorAll(sel) {
      if (sel === '[data-st]') return byData.st;
      if (sel === '[data-sp]') return byData.sp;
      if (sel === '.step') return created.filter(e => e.className === 'step');
      if (sel === '.pips i') return pips;
      throw new Error(`Unsupported selector ${sel}`);
    },
  };
  const context = vm.createContext({
    document, JSON, Math: Object.assign(Object.create(Math), { random }),
    matchMedia: () => ({ matches: false }),
    performance: { now: () => now },
    requestAnimationFrame(cb) { raf = cb; },
    setTimeout: () => 0, clearTimeout() {},
  });
  vm.runInContext(script, context);
  const el = id => ids.get(id);
  return {
    el,
    text: id => text(el(id)),
    click: id => el(id).onclick(),
    step: n => created.filter(e => e.className === 'step')[n - 1].onclick(),
    speed: v => byData.sp.find(b => b.dataset.sp === String(v)).onclick(),
    // One 100 ms frame = speed × 0.1 shop seconds.
    frames(count) { for (let i = 0; i < count; i++) { now += 100; const cb = raf; raf = null; cb(now); } },
    framesUntil(pred, max = 3000) { for (let i = 0; i < max; i++) { if (pred()) return; this.frames(1); } assert.fail('condition never reached'); },
  };
}

const int = s => Number(String(s).replace(/[$,]/g, ''));

function crashRun(stepNo) {
  const a = app();
  a.step(stepNo);
  a.speed(10);
  a.framesUntil(() => !a.el('pm').hidden);
  a.frames(3); // let stats refresh (every 0.25 s)
  return a;
}

// Defect (PR #26 review): after step 1 the crowd card and postmortem said 200 hung
// up while Money lost said "485 hung up × $15", with no hint that one is the incident
// cohort and the other is every caller in the shop. Expected: each number names its
// scope, and the whole-shop total is broken down so the two reconcile.
test('whole-shop hang-ups reconcile with the crowd cohort and say so', () => {
  const a = crashRun(1); // redial instantly: the line never recovers
  const impact = a.text('pmd');
  assert.match(impact, /This crowd only: 200 callers, 0 got through, 200 hung up for good \(\$3,000/);

  for (let check = 0; check < 2; check++) {
    const small = a.text('sMoneyB');
    const m = small.match(/^([\d,]+) hung up × \$15: ([\d,]+) from crowds \+ ([\d,]+) other callers$/);
    assert.ok(m, `Money lost breakdown missing: "${small}"`);
    const [total, crowd, other] = m.slice(1).map(int);
    assert.equal(crowd, 200, 'crowd hang-ups equal the cohort');
    assert.equal(total, crowd + other, 'total = crowd + other callers');
    assert.ok(other > 0, 'ordinary callers stuck in the redial loop also hang up');
    assert.equal(int(a.text('sMoney')), total * 15, 'money matches the whole-shop count');
    a.frames(1500); // keep running: totals grow, the cohort stays at 200
  }
});

test('stat cards and postmortem label cohort versus whole-shop scope', () => {
  assert.match(html, /<span>Latest crowd through in<\/span>/);
  for (const label of ['Re-crashes', 'Wasted calls', 'Money lost'])
    assert.match(html, new RegExp(`<span>${label}, whole shop</span>`));
  const a = crashRun(1);
  assert.match(a.text('sThruB'), /^200 of 200 in this crowd hung up$/);
  const impact = a.text('pmd');
  assert.match(impact, /While this crowd was calling, the line re-crashed 26 times/);
  assert.match(impact, /this crowd's own calls hit a busy signal 23,852 times/);
  assert.match(impact, /The whole-shop stats below also count ordinary callers caught in the same jam/);
});

// The fix is wording only: the deterministic run (seed 42) must not change.
test('simulation outcomes are unchanged for the fixed seed', () => {
  // Golden values captured from the pre-fix script under this harness's 100 ms frames.
  const runs = {
    1: 'Redial instantly: 0 of 200 through · 26 re-crashes · 23,852 wasted calls · $3,000 lost · $0/mo',
    2: 'Wait 5 s: 34 of 200 through · 21 re-crashes · 4,376 wasted calls · $2,490 lost · $0/mo',
    3: 'Exponential backoff: 86 of 200 through · 3 re-crashes · 1,287 wasted calls · $1,710 lost · $0/mo',
    4: 'Backoff + jitter: 200 of 200 through in 51 s · 0 re-crashes · 1,020 wasted calls · $0 lost · $0/mo',
    5: 'Exponential backoff + 2 lines: 200 of 200 through in 94 s · 1 re-crash · 973 wasted calls · $0 lost · lines $200/mo',
  };
  for (const [stepNo, expected] of Object.entries(runs)) {
    const a = crashRun(Number(stepNo));
    assert.equal(a.text('runs'), expected);
  }
});

test('crowd card is scoped in every state and follows a later incident crowd', () => {
  const a = app(() => 0); // the incident deck picks its first card: the line crashes, 120 callers
  a.step(4); // backoff + jitter: the first crowd recovers
  a.speed(10);
  a.framesUntil(() => /in this crowd through so far$/.test(a.text('sThruB')));
  a.framesUntil(() => !a.el('pm').hidden);
  a.frames(3);
  assert.equal(a.text('sThruB'), 'all 200 in this crowd got through');
  a.click('draw');
  a.frames(3);
  assert.match(a.text('sThruB'), /^\d+ of 120 in this crowd through so far$/);
  // The whole-shop breakdown still adds up across both crowds.
  a.framesUntil(() => /of 120 in this crowd/.test(a.text('sThruB')) && a.el('pm').hidden === false && /120 callers/.test(a.text('pmd')));
  a.frames(3);
  const [total, crowd, other] = a.text('sMoneyB').match(/^([\d,]+) hung up × \$15: ([\d,]+) from crowds \+ ([\d,]+) other callers$/).slice(1).map(int);
  assert.equal(total, crowd + other);
  assert.equal(int(a.text('sMoney')), total * 15);
});

test('restart resets the whole-shop counters and the crowd card', () => {
  const a = crashRun(1);
  assert.ok(int(a.text('sMoney')) > 0);
  a.click('restart');
  a.frames(3);
  assert.equal(a.text('sMoney'), '$0');
  assert.equal(a.text('sMoneyB'), '0 hung up × $15: 0 from crowds + 0 other callers');
  assert.equal(a.text('sRe'), '0');
  assert.equal(a.text('sWaste'), '0');
  assert.equal(a.text('sThru'), '—');
});

// ---------- The postmortem and "Your runs" must describe the run the reader just watched.
const { openLesson, openWithIncident } = require('./helpers/lesson.cjs');
const CAUSE = 'Root cause', ADVICE = 'What would have prevented it';

function shopAt(stepNo, { seed = 1, lines = 0, plan } = {}) {
  const shop = openLesson('call-back', { seed });
  shop.step(stepNo);
  shop.speed(10); // one frame = 1 shop second
  if (plan) shop.press(`[data-st="${plan}"]`);
  for (let i = 0; i < lines; i++) shop.press('#lplus');
  if (plan || lines) shop.press('#restart');
  return shop;
}
const runs = shop => shop.find('#runs li').map(li => li.textContent);
const recrashes = pm => Number(pm.Impact.match(/re-crashed (\d+) times?/)[1]);

// Defect: lines bought during the crash were left out of the run: "none, $0 a month".
test('lines bought mid-crash are in the run, with what they cost', () => {
  const shop = shopAt(3);
  shop.frames(15);
  for (let i = 0; i < 10; i++) shop.press('#lplus');
  const pm = shop.nextReport();
  assert.match(pm.title, /exponential backoff · 10 extra lines \(bought at 0:14\)$/);
  assert.match(pm[CAUSE], /You changed the lines at 0:14: the line took 20 calls a second at first and 120 in the end/);
  assert.match(pm[ADVICE], /10 extra lines cost \$1,000 a month/);
  assert.equal(runs(shop).length, 1);
  assert.match(runs(shop)[0], /^Exponential backoff \+ 10 extra lines \(bought at 0:14\): 200 of 200 through .* lines \$1,000\/mo$/);
});

// Defect: a plan picked during the crash got no credit; the first plan was praised and blamed for it.
test('a plan picked mid-crash is named in the run and the postmortem', () => {
  const shop = shopAt(1);
  shop.frames(15);
  shop.press('[data-st="jitter"]');
  const pm = shop.nextReport();
  assert.match(pm.Impact, /200 got through/);
  assert.match(pm.title, /redial instantly, then backoff \+ jitter from 0:14$/);
  assert.doesNotMatch(pm[CAUSE], /never got back on its feet/);
  assert.match(pm[CAUSE], /You switched to backoff \+ jitter at 0:14/);
  assert.match(pm[ADVICE], /full jitter, from the first busy signal to the last/);
  assert.match(runs(shop)[0], /^Redial instantly, then Backoff \+ jitter from 0:14: 200 of 200 through/);
});

// Defect: the causes were ready-made for no extra lines, with crashes that never happened.
test('with extra lines the cause tells the crashes that happened, and the real limits', () => {
  for (const plan of ['instant', 'fixed', 'exp', 'jitter']) for (const lines of [0, 1, 3, 4, 6, 10]) {
    const pm = shopAt(1, { plan, lines }).nextReport(), n = recrashes(pm), about = `${plan} + ${lines}: ${n} re-crashes / ${pm[CAUSE]}`;
    if (!n) assert.doesNotMatch(pm[CAUSE], /knocked (the line|it) (over again|down)|and fell over|never got back/, about);
    if (n && plan !== 'instant') assert.match(pm[CAUSE], new RegExp(`${['once', 'twice'][n - 1] ?? n + ' times'}`), about);
    if (plan === 'instant') assert.match(pm[CAUSE], new RegExp(`takes ${20 + 10 * lines} calls a second and falls over above ${40 + 20 * lines}`), about);
    if (lines) assert.doesNotMatch(pm[CAUSE], /takes 20 calls|above 40\b/, about);
    if (n || !lines || plan === 'jitter') assert.doesNotMatch(pm[ADVICE], /That was enough this time/, about);
  }
});

// Defect: about one jitter run in seven re-crashes, and was still told as "the line stayed up".
test('backoff + jitter: "stayed up" and "did its job" only when the line really did', () => {
  let calm = 0, unlucky = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const shop = shopAt(4, { seed });
    shop.press('#newrun');
    const pm = shop.nextReport();
    if (recrashes(pm)) {
      unlucky++;
      assert.doesNotMatch(pm.all, /stayed up|jitter did its job/);
      assert.match(pm[CAUSE], /calls still landed in the same second, more than the 40 the line can survive, so it fell over/);
    } else {
      calm++;
      assert.match(pm[CAUSE], /so it stayed up and worked through the crowd/);
      assert.match(pm[ADVICE], /jitter did its job/);
    }
  }
  assert.ok(calm > unlucky && unlucky > 0, `${calm} calm runs, ${unlucky} with a re-crash`);
});

test('plain runs keep their story', () => {
  assert.match(shopAt(1).nextReport()[CAUSE], /never got back on its feet: the retries themselves were the outage/);
  assert.match(shopAt(2).nextReport()[CAUSE], /a wall of calls every 5 s and fell over 21 times/);
  const pm = shopAt(3).nextReport();
  assert.match(pm.title, /retry plan: exponential backoff$/);
  assert.match(pm[CAUSE], /big synchronized waves, and the waves knocked the line over again, 3 times/);
  assert.match(pm[ADVICE], /^Exponential backoff with full jitter: a free code change/);
});

// Also on the later list: the first calls crashed the line, but the last note blamed the retries.
// And with enough extra lines the first calls did not crash it at all.
test('radio, cache and coupon crowds: the first burst is blamed only when it knocked the line over', () => {
  for (const [card, who] of [['Radio ad', '150 callers'], ['Menu cache', '160 callers'], ['Coupon email', '180 callers']]) for (const lines of [0, 10]) {
    const shop = openWithIncident('call-back', card, s => {
      s.step(4); s.speed(10);
      s.until('the first crowd is through', () => s.report());
      s.press('#pmx');
      for (let i = 0; i < lines; i++) s.press('#lplus');
    });
    const pm = shop.nextReport();
    assert.ok(pm.Impact.includes(who));
    assert.doesNotMatch(pm['Blameless note'], /how the retries were designed/);
    if (lines) {
      assert.equal(recrashes(pm), 0);
      assert.match(pm[CAUSE], /takes 120 calls a second and only falls over above 240, so they didn't knock it over/);
    } else assert.match(pm[CAUSE], /first calls arrived together and pushed the line past the 40 calls a second/);
  }
});

// Defect: with two crowds at once, the line "fell over 26 times before it worked through the crowd"
// although 186 of 200 had hung up, and the other crowd's crashes were pinned on this one.
test('overlapping crowds: no claim that a crowd was worked through when it hung up', () => {
  for (const [seed, step] of [[1, 4], [4, 2]]) {
    const shop = shopAt(step, { seed });
    shop.frames(7);
    shop.press('#draw');
    const pm = shop.nextReport(), about = `${pm.Impact} / ${pm[CAUSE]}`;
    assert.match(pm.Impact, /[1-9]\d* hung up for good .* Other crowds were calling at the same time/);
    assert.doesNotMatch(pm[CAUSE], /worked through|crowd was through|the crowd alone|let 0 through|exactly 5 s/, about);
    assert.match(pm[CAUSE], /Other crowds were calling too, so these crashes may not be this crowd's alone\.$/, about);
  }
});

// Defect: jitter had already spread the callers when they began to redial every second, and
// the cause still said they "came back in step".
test('from jitter to redial instantly: the crashes come from too many calls, not from calling in step', () => {
  const shop = shopAt(4);
  shop.frames(20);
  shop.press('[data-st="instant"]');
  const pm = shop.nextReport();
  assert.match(pm.title, /backoff \+ jitter, then redial instantly from 0:\d\d$/);
  assert.ok(recrashes(pm) > 5);
  assert.doesNotMatch(pm[CAUSE], /in step\. *$|still came back in step/);
  assert.match(pm[CAUSE], /With every caller redialling every second, there were simply too many calls\.$/);
});

// Random nights: plans and lines pressed at any time, crowds on top of each other.
test('on random nights the title names every change made while the crowd was calling', () => {
  let reports = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const shop = shopAt(1 + seed % 5, { seed });
    let roll = seed * 7919;
    const luck = () => (roll = (roll * 16807) % 2147483647) / 2147483647;
    const names = { instant: 'redial instantly', fixed: 'wait 5 s', exp: 'exponential backoff', jitter: 'backoff + jitter' };
    const seen = []; // the last few settings on screen: the report comes 1.5 seconds after the crowd is through
    for (let i = 0; i < 350; i++) {
      seen.unshift({ plan: names[shop.find('[data-st]').find(b => b.getAttribute('aria-pressed') === 'true').dataset.st], lines: Number(shop.text('lout')) });
      seen.length = Math.min(seen.length, 4);
      shop.frames(1);
      const pm = shop.report();
      if (pm) {
        reports++;
        const told = pm.title.split('retry plan: ')[1].split(' · ')[0].split(', then ').at(-1).split(' from ')[0];
        assert.ok(seen.some(x => x.plan === told), `${pm.title} / on screen: ${seen[0].plan}`);
        assert.ok(seen.some(x => (x.lines ? pm.title.includes(`${x.lines} extra line`) : !/extra line/.test(pm.title))), `${pm.title} / on screen: ${seen[0].lines} lines`);
        if (!recrashes(pm)) assert.doesNotMatch(pm[CAUSE], /knocked the line over again|and fell over|pushed the line past/);
        const split = pm[CAUSE].match(/The line re-crashed (?:once|twice|\d+ times): (.*?)\.(?: |$)/);
        if (split) assert.equal(split[1].match(/\d+/g).reduce((sum, n) => sum + Number(n), 0), recrashes(pm));
        else if (/changed midway/.test(pm[CAUSE])) assert.equal(recrashes(pm), 0);
        assert.doesNotMatch(pm.all, /undefined|NaN|null/);
        shop.press('#pmx');
      }
      if (luck() < 0.01) shop.press('#draw');
      if (luck() < 0.01) shop.press(`[data-st="${Object.keys(names)[Math.floor(luck() * 4)]}"]`);
      if (luck() < 0.01 && !shop.el('lplus').disabled) shop.press('#lplus');
    }
  }
  assert.ok(reports > 15, `${reports} postmortems read`);
});
