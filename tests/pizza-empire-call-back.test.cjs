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
    5: 'Exponential backoff + 2 lines: 200 of 200 through in 94 s · 1 re-crashes · 973 wasted calls · $0 lost · lines $200/mo',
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
