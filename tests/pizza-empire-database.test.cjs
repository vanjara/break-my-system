const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Lesson 3 (How does the shop remember orders?). The story these tests hold the page to:
//   Until the till saves orders, paper is the only record. So once ticket #1027 is
//   lost in step 2, the order is gone: the picture doesn't show it and nothing can
//   find it. From step 4 on, the saved orders are there to search.
//   Without an index, finding #1027 means checking the orders one by one. With one,
//   it is quick, but each index adds work to every new order, so index only what
//   the shop searches by often.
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
    stepWords: n => all(el('steps')).filter(e => e.className === 'step')[n - 1].textContent,
    caption: () => el('caption').textContent,
    // Resolves once the step has played to its end.
    step: n => all(el('steps')).filter(e => e.className === 'step')[n - 1].onclick(),
    // Order labels in the picture: tickets, saved orders and index entries, not sentences.
    pictureShows: n => all(el('db')).some(e => e.tag === 'text' && [`#${n}`, `${n}`].includes(e.textContent) && visible(e)),
    pictureSays: words => all(el('db')).some(e => e.tag === 'text' && e.textContent.includes(words) && visible(e)),
    // Where a ticket on the rail is, or null once it is off the picture.
    ticket(n) {
      const label = all(el('db')).find(e => e.tag === 'text' && e.textContent === `#${n}` && visible(e));
      if (!label) return null;
      const [, x, y] = label.parentElement.getAttribute('transform').match(/translate\(([-\d.]+),([-\d.]+)\)/);
      return { x: Number(x), y: Number(y) };
    },
    pick: n => { el('pick').value = String(n); },
    find: () => el('find').onclick(),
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

// Defect: the cook took #1029, the newest ticket, while the words said the oldest.
test('in step 1 the cook takes the oldest ticket, from the right', async () => {
  const shop = openLesson();
  const rail = [1025, 1026, 1027, 1028, 1029];
  const start = new Map(rail.map(n => [n, shop.ticket(n)]));
  const taken = new Set();
  let playing = true;
  const step = shop.step(1).then(() => { playing = false; });
  while (playing) {
    for (const n of rail) if (shop.ticket(n)?.x !== start.get(n).x) taken.add(n);
    await new Promise(setImmediate);
  }
  await step;
  assert.match(shop.caption(), /takes the oldest from the right/);
  assert.deepEqual([...taken], [Math.min(...rail)], 'only the lowest number, the oldest order, is taken');
  assert.equal(start.get(1025).x, Math.max(...rail.map(n => start.get(n).x)), 'it hangs at the right end');
});

// Defect: step 2 said the shop "can't answer quickly" and that reading paper answers
// every question, but the lost order is on no paper at all.
test('step 2 says that no amount of reading finds the lost order', async () => {
  const shop = openLesson();
  await shop.step(2);
  assert.doesNotMatch(html, /can't answer quickly/);
  assert.doesNotMatch(shop.caption(), /each one means reading paper/);
  assert.match(shop.caption(), /read every ticket on the rail and still not find #1027/);
  assert.ok(shop.pictureSays("#1027 isn't there"));
});

// Defect: steps 4 and 5 say #1027 but searched for whichever order was picked last.
test('steps 4 and 5 look for #1027 whatever the reader picked before', async () => {
  const shop = openLesson();
  for (const n of [4, 5, 4]) {
    await shop.step(n);
    assert.match(shop.caption(), /^Found #1027 /, `step ${n}`);
    shop.pick(1003);
    await shop.find();
    assert.match(shop.caption(), /^Found #1003 /, `Find still follows the picker in step ${n}`);
  }
});

// Defect: going from steps 1-3 straight to step 6 left the paper tickets (after step 2,
// the lost one) under words about a shop with saved orders.
for (const route of [[6], [1, 6], [2, 6], [3, 6], [5, 2, 6]]) {
  test(`step 6 shows the saved orders (steps ${route.join(' → ')})`, async () => {
    const shop = openLesson();
    for (const n of route) await shop.step(n);
    assert.equal(shop.pictureSays('slipped off the rail'), false);
    assert.equal(shop.pictureSays('The ticket rail'), false);
    assert.ok(shop.pictureSays("The till's saved orders"));
    assert.ok(shop.pictureShows(1027));
    assert.match(await shop.lookFor(1027), /^Found #1027 /);
  });
}

// Defect: step 6 was called "A month of orders" and asked about millions of orders,
// while its caption said that a month is thousands.
test('step 6 is about millions of orders everywhere it is described', async () => {
  const shop = openLesson();
  await shop.step(6);
  assert.match(shop.stepWords(6), /Millions of orders/);
  assert.doesNotMatch(shop.stepWords(6), /month/);
  assert.match(shop.caption(), /thousands of orders a month.*millions/);
});

// Defect: the page said the orders are listed "in the order they were saved", but page 1
// starts with #1021. If that were true they would already be sorted by number.
test('the saved orders are not said to be in the order they were saved', async () => {
  const shop = openLesson();
  const step = shop.step(4);
  const said = new Set();
  let playing = true;
  step.then(() => { playing = false; });
  while (playing) { said.add(shop.caption()); await new Promise(setImmediate); }
  await step;
  assert.ok([...said].some(s => /checks the saved orders one by one/.test(s)), [...said].join('\n'));
  for (const s of said) assert.doesNotMatch(s, /in the order (it was|they were) saved/);
  assert.equal(shop.pictureSays('in the order they were saved'), false);
  assert.ok(shop.pictureSays('wherever there was room'));
});

// Defect: "Index what you search by" would index every search, rare ones too.
test('the advice is to index only the common searches', () => {
  const advice = [...html.matchAll(/Index what you search by( often)?/g)];
  assert.equal(advice.length, 2);
  for (const [words, often] of advice) assert.ok(often, words);
  assert.match(html, /a rare search can do without/);
});

// Defect: the picture shows #1027 on page 6, but its description, which screen readers
// read out, said page 4.
test('the index picture and its description send #1027 to the same page', () => {
  const picture = html.match(/<svg[^>]*aria-label="A sorted list[^"]*"[\s\S]*?<\/svg>/)[0];
  const described = picture.match(/from order 1027 straight to page (\d)/)[1];
  assert.equal(described, picture.match(/1027 → page (\d)/)[1]);
  assert.match(picture, new RegExp(`page ${described} · [^<]*<tspan[^>]*>#1027`), 'and #1027 is on that page');
});
