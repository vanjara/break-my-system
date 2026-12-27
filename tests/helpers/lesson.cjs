// Opens a Pizza Shop Lab lesson for a test: runs the page's own script with a small
// stand-in for the browser, a clock the test moves by hand and seeded luck, so the
// same seed always plays the same night. It can't see layout: check that in a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const VOID = new Set(['meta', 'link', 'input', 'br', 'img', 'hr']);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0' };
const plain = words => words.replace(/&(\w+);/g, (all, name) => ENTITIES[name] ?? all);
const tree = el => [el, ...el.children.flatMap(tree)];

function makeElement(tag, attrText = '') {
  const attrs = {}, classes = new Set(), listeners = {};
  const el = {
    tag, tagName: tag.toUpperCase(), own: '', children: [], parentElement: null,
    dataset: new Proxy({}, {
      get: (_, k) => attrs[`data-${k}`],
      set(_, k, v) { attrs[`data-${k}`] = String(v); return true; },
    }),
    style: { setProperty(k, v) { el.style[k] = v; } },
    hidden: false, disabled: false, value: '', checked: false,
    scrollWidth: 0, clientWidth: 0, offsetWidth: 0,
    setAttribute(k, v) {
      attrs[k] = String(v);
      if (k === 'class') el.className = String(v);
    },
    getAttribute: k => attrs[k] ?? null,
    hasAttribute: k => k in attrs,
    removeAttribute(k) { delete attrs[k]; },
    append(...added) {
      for (let c of added) {
        if (typeof c === 'string') { const t = makeElement('#text'); t.own = c; c = t; }
        c.remove();
        c.parentElement = el;
        el.children.push(c);
      }
    },
    prepend(c) { el.append(c); el.children.unshift(el.children.pop()); },
    replaceChildren(...added) { for (const c of [...el.children]) c.remove(); el.own = ''; el.append(...added); },
    remove() {
      if (!el.parentElement) return;
      el.parentElement.children = el.parentElement.children.filter(c => c !== el);
      el.parentElement = null;
    },
    get firstChild() { return el.children[0] ?? null; },
    get rows() { return find(el, 'tr'); }, get cells() { return el.children; },
    closest(sel) { for (let e = el; e; e = e.parentElement) if (matches(e, sel)) return e; return null; },
    querySelector: sel => find(el, sel)[0] ?? null,
    querySelectorAll: sel => find(el, sel),
    getBoundingClientRect: () => ({ x: 0, y: 0, top: 0, left: 0, width: 1000, height: 600 }),
    getTotalLength: () => 100, getPointAtLength: () => ({ x: 0, y: 0 }),
    focus() {}, scrollIntoView() {}, scrollTo() {},
    addEventListener(type, act) { (listeners[type] ??= []).push(act); },
    send(type, event = {}) {
      const e = { target: el, currentTarget: el, preventDefault() {}, stopPropagation() {}, ...event };
      el['on' + type]?.(e);
      for (const act of listeners[type] ?? []) act(e);
    },
    classList: {
      add: (...cs) => cs.forEach(c => classes.add(c)), remove: (...cs) => cs.forEach(c => classes.delete(c)),
      contains: c => classes.has(c),
      toggle(c, force) { const on = force ?? !classes.has(c); if (on) classes.add(c); else classes.delete(c); return on; },
    },
    get id() { return attrs.id ?? ''; }, set id(v) { attrs.id = String(v); },
    get className() { return [...classes].join(' '); },
    set className(c) { classes.clear(); c.split(/\s+/).filter(Boolean).forEach(x => classes.add(x)); },
    get textContent() { return el.own + el.children.map(c => c.textContent).join(''); },
    set textContent(t) { el.replaceChildren(); el.own = String(t); },
    set innerHTML(markup) { el.replaceChildren(); parseInto(el, markup); },
  };
  for (const [, k, v] of attrText.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
    el.setAttribute(k, plain(v ?? ''));
    if (k === 'value') el.value = v;
    if (k === 'hidden' || k === 'disabled' || k === 'checked') el[k] = true;
  }
  return el;
}

function parseInto(root, markup) {
  let at = root;
  const lead = markup.match(/^[^<]*/)[0];
  if (lead) at.append(plain(lead));
  for (const [, close, tag, attrs, selfClosed, words] of markup.matchAll(/<(\/?)([\w-]+)((?:[^>"]|"[^"]*")*?)(\/?)>([^<]*)/g)) {
    if (close) at = at.parentElement;
    else {
      const el = makeElement(tag, attrs);
      at.append(el);
      if (!selfClosed && !VOID.has(tag)) at = el;
    }
    if (words) at.append(plain(words));
  }
  assert.equal(at, root, 'page tags are balanced');
}

// Supports what the lessons use: tag, #id, .class, [attr], [attr="v"], and "outer inner".
function matches(el, simple) {
  const parts = simple.match(/^[\w-]+|#[\w-]+|\.[\w-]+|\[[^\]]+\]/g) ?? [];
  assert.equal(parts.join(''), simple, `selector not supported by the test page: ${simple}`);
  return parts.every(p => {
    if (p[0] === '#') return el.getAttribute('id') === p.slice(1);
    if (p[0] === '.') return el.classList.contains(p.slice(1));
    if (p[0] !== '[') return el.tag === p;
    const [, k, v] = p.match(/^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]$/);
    return v === undefined ? el.hasAttribute(k) : el.getAttribute(k) === v;
  });
}
function find(root, selector) {
  return tree(root).slice(1).filter(el => selector.split(',').some(one => {
    const chain = one.trim().split(/\s+/);
    if (!matches(el, chain.pop())) return false;
    for (let up = el.parentElement; chain.length; up = up.parentElement) {
      if (!up) return false;
      if (matches(up, chain.at(-1))) chain.pop();
    }
    return true;
  }));
}

function seeded(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function openLesson(slug, { seed = 1 } = {}) {
  // LESSON_DIR lets the same tests run against another copy of the pages.
  const dir = process.env.LESSON_DIR ?? path.join(__dirname, '../../docs/pizza-empire');
  const html = fs.readFileSync(path.join(dir, `${slug}.html`), 'utf8');
  const body = makeElement('body');
  parseInto(body, html.slice(html.indexOf('<body>') + 6, html.indexOf('<script>')));
  const byId = new Map();
  const el = id => {
    if (byId.has(id)) return byId.get(id);
    const found = find(body, `#${id}`);
    assert.equal(found.length, 1, `exactly one #${id}`);
    byId.set(id, found[0]);
    return found[0];
  };
  let now = 0, frame = null, timers = [], nextTimer = 1;
  const context = vm.createContext({
    document: {
      body, documentElement: body, hidden: false,
      getElementById: el, createElement: tag => makeElement(tag), createElementNS: (ns, tag) => makeElement(tag),
      querySelector: sel => find(body, sel)[0] ?? null, querySelectorAll: sel => find(body, sel), addEventListener() {},
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    performance: { now: () => now },
    requestAnimationFrame: act => { frame = act; return 1; }, cancelAnimationFrame() { frame = null; },
    setTimeout: (act, ms = 0) => { timers.push({ id: nextTimer, at: now + ms, act }); return nextTimer++; },
    clearTimeout: id => { timers = timers.filter(t => t.id !== id); },
    addEventListener() {}, scrollTo() {}, console,
    luck: seeded(seed),
  });
  vm.runInContext('Math.random = luck; delete globalThis.luck; globalThis.window = globalThis;', context);
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);

  const lesson = {
    el,
    find: sel => find(body, sel),
    text: id => el(id).textContent,
    shows: id => { for (let e = el(id); e; e = e.parentElement) if (e.hidden) return false; return true; },
    // Press a button by its words ("Spare oven"), or anything by selector ('[data-fix="spare"]', '#draw').
    press(what) {
      const found = /^[#.[]/.test(what) ? find(body, what) : find(body, 'button').filter(b => b.textContent.includes(what));
      assert.equal(found.length, 1, `exactly one thing to press for "${what}", found ${found.length}`);
      assert.ok(!found[0].disabled, `"${what}" can be pressed`);
      found[0].send('click');
    },
    step(n) { find(body, '.step')[n - 1].send('click'); },
    speed(times) { lesson.press(`[data-sp="${times}"]`); },
    slide(id, value) { const e = el(id); e.value = String(value); e.send('input'); e.send('change'); },
    // One frame is a tenth of a second for the reader; the shop's clock runs faster by the chosen speed.
    frames(count) {
      for (let i = 0; i < count; i++) {
        now += 100;
        for (const t of timers.filter(t => t.at <= now)) { timers = timers.filter(x => x !== t); t.act(); }
        const act = frame;
        frame = null;
        act?.(now);
      }
    },
    until(what, isTrue, max = 20000) {
      for (let i = 0; i < max; i++) { if (isTrue()) return; lesson.frames(1); }
      assert.fail(`never happened: ${what}`);
    },
    // The report that sums up an incident, as the reader sees it: { title, all, <row name>: words }.
    report() {
      if (!lesson.shows('pm')) return null;
      const out = { title: lesson.text('pmt') }, cells = el('pmd').children;
      for (let i = 0; i + 1 < cells.length; i += 2) out[cells[i].textContent] = cells[i + 1].textContent;
      out.all = [out.title, ...cells.map(c => c.textContent)].join(' | ');
      return out;
    },
    // Close any report on screen, then wait for the next one.
    nextReport() {
      if (lesson.shows('pm')) lesson.press('#pmx');
      lesson.until('a report appears', () => lesson.report());
      return lesson.report();
    },
  };
  return lesson;
}

// Opens the lesson, sets it up, and draws the named incident first. The deck is luck, so
// this tries seeds in order until the first card drawn is the one asked for.
function openWithIncident(slug, card, setUp = () => {}, { from = 1 } = {}) {
  for (let seed = from; seed < from + 400; seed++) {
    const lesson = openLesson(slug, { seed });
    setUp(lesson);
    lesson.press('#draw');
    if (lesson.text('incT').includes(card)) return lesson;
  }
  assert.fail(`the deck never drew "${card}" first`);
}

module.exports = { openLesson, openWithIncident };
