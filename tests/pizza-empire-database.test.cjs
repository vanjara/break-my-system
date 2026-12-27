const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Lesson 3 (How does the shop remember orders?). The story these tests hold the page to:
//   Until the till saves orders, paper is the only record. So once ticket #1027 is
//   lost in step 2, the order is gone: the picture doesn't show it and nothing can
//   find it. From step 4 on, the saved orders are there to search.
// Runs the shipped inline script with a minimal DOM double and a fake clock. It can't
// see layout (such as a ticket poking out from behind the oven): check that in a browser.
const html = fs.readFileSync(path.join(__dirname, '../docs/pizza-empire/database.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const VOID = new Set(['meta', 'link', 'input', 'br']);

function makeElement(tag, attrText = '') {
  const attrs = {}, classes = new Set();
  const el = {
    tag, own: '', children: [], parentElement: null, style: {}, dataset: {}, disabled: false, value: '',
    scrollWidth: 0, clientWidth: 0,
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    append(...cs) { for (const c of cs) { c.parentElement = el; el.children.push(c); } },
    replaceChildren(...cs) { el.children = []; el.append(...cs); },
    remove() { el.parentElement.children = el.parentElement.children.filter(c => c !== el); },
    querySelector(t) { return all(el).find(e => e !== el && e.tag === t); },
    getBoundingClientRect: () => ({ width: 1000 }), getTotalLength: () => 100,
    focus() {}, scrollIntoView() {}, scrollTo() {},
    classList: { add: c => classes.add(c), remove: c => classes.delete(c) },
    get textContent() { return el.own + el.children.map(c => c.textContent).join(''); },
    set textContent(t) { el.own = String(t); el.children = []; },
    get className() { return [...classes].join(' '); },
    set className(c) { classes.clear(); c.split(/\s+/).filter(Boolean).forEach(x => classes.add(x)); },
  };
  for (const [, k, v] of attrText.matchAll(/([\w-]+)="([^"]*)"/g)) {
    if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'data-replay') el.dataset.replay = v;
    else if (k === 'style') { const m = v.match(/visibility:\s*(\w+)/); if (m) el.style.visibility = m[1]; }
    else attrs[k] = v;
  }
  return el;
}
const all = el => [el, ...el.children.flatMap(all)];

function parsePage() {
  const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script>'));
  const root = makeElement('body');
  let at = root;
  for (const [, close, tag, attrs, selfClosed, words] of body.matchAll(/<(\/?)(\w+)((?:[^>"]|"[^"]*")*?)(\/?)>([^<]*)/g)) {
    if (close) at = at.parentElement;
    else {
      const el = makeElement(tag, attrs);
      at.append(el);
      if (!selfClosed && !VOID.has(tag)) at = el;
    }
    if (words) { const t = makeElement('#text'); t.own = words; at.append(t); }
  }
  assert.equal(at, root, 'page tags are balanced');
  return root;
}

// What a reader can see: not hidden or faded out, by itself or by what it sits in.
function visible(el) {
  for (let e = el; e; e = e.parentElement)
    if (e.style.visibility === 'hidden' || e.style.display === 'none' || Number(e.getAttribute('opacity') ?? 1) === 0) return false;
  return true;
}

function openLesson() {
  const root = parsePage();
  const el = id => {
    const found = all(root).filter(e => e.getAttribute('id') === id);
    assert.equal(found.length, 1, `exactly one #${id}`);
    return found[0];
  };
  let now = 0;
  const later = cb => { setImmediate(cb); };
  vm.runInContext(script, vm.createContext({
    document: {
      getElementById: el,
      createElement: tag => makeElement(tag), createElementNS: (ns, tag) => makeElement(tag),
      querySelectorAll: sel => all(root).filter(e => (sel === '[data-replay]' ? e.dataset.replay : e.className.split(' ').includes(sel.slice(1)))),
    },
    matchMedia: () => ({ matches: false }),
    performance: { now: () => now },
    requestAnimationFrame: cb => later(() => { now += 100; cb(now); }),
    setTimeout: later,
  }));
  const usable = id => visible(el(id)) && !el(id).disabled;
  return {
    usable,
    caption: () => el('caption').textContent,
    // Resolves once the step has played to its end.
    step: n => all(el('steps')).filter(e => e.className === 'step')[n - 1].onclick(),
    // Order labels in the picture: tickets, saved orders and index entries, not sentences.
    pictureShows: n => all(el('db')).some(e => e.tag === 'text' && [`#${n}`, `${n}`].includes(e.textContent) && visible(e)),
    pictureSays: words => all(el('db')).some(e => e.tag === 'text' && e.textContent.includes(words) && visible(e)),
    // A reader looks for the order in every way the page offers right now.
    async lookFor(n) {
      if (!usable('pick') || !usable('find')) return 'no way to look';
      el('pick').value = String(n);
      await el('find').onclick();
      return el('caption').textContent;
    },
  };
}

// Defect: a faded corner of the ticket stayed on screen, and Find still found #1027
// in saved orders that the shop doesn't have yet.
for (const route of [[2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [5, 6, 2]]) {
  test(`once the ticket is lost, order #1027 is gone (steps ${route.join(' → ')})`, async () => {
    const shop = openLesson();
    for (const n of route) await shop.step(n);
    assert.ok(shop.pictureSays('#1027 slipped off the rail.'), 'the story says the ticket is lost');
    assert.equal(shop.pictureShows(1027), false, 'the lost ticket is not in the picture');
    for (const n of [1025, 1026, 1028, 1029]) assert.ok(shop.pictureShows(n), `ticket #${n} is still on the rail`);
    assert.equal(shop.usable('idx'), false, 'no saved orders to index yet');
    assert.equal(await shop.lookFor(1027), 'no way to look');
  });
}

test('no searching while the shop runs on paper or before the first search in step 4', async () => {
  const shop = openLesson();
  assert.doesNotMatch(shop.caption(), /\bFind\b/, 'the opening line does not send readers to Find');
  assert.equal(await shop.lookFor(1027), 'no way to look');
  for (const n of [1, 3]) {
    await shop.step(n);
    assert.equal(await shop.lookFor(1027), 'no way to look', `step ${n}`);
  }
});

test('the ticket is back on the rail when a reader returns to step 1', async () => {
  const shop = openLesson();
  await shop.step(2);
  await shop.step(1);
  assert.ok(shop.pictureShows(1027));
});

test('from step 4 on, the saved order can be found', async () => {
  const shop = openLesson();
  for (const n of [2, 3, 4, 5, 6]) {
    await shop.step(n);
    if (n < 4) continue;
    assert.ok(shop.pictureShows(1027), `step ${n} shows the saved order`);
    assert.ok(shop.usable('idx'), `step ${n} offers the index button`);
    assert.match(await shop.lookFor(1027), /^Found #1027 /, `step ${n}`);
  }
});

test('the search buttons wait while a step is still playing', async () => {
  const shop = openLesson();
  for (const n of [2, 4]) {
    const playing = shop.step(n);
    assert.equal(shop.usable('find'), false, `step ${n} still playing`);
    await playing;
  }
  assert.ok(shop.usable('find'), 'ready once step 4 ends');
});
