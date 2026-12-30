const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { openLesson } = require('./helpers/lesson.cjs');

const DOCS = path.join(__dirname, '../docs');

test('the game comes before the lessons, and is still the finale in the list', () => {
  const hub = openLesson('index');
  const links = hub.find('a').map(a => a.getAttribute('href') ?? a.href);
  assert.equal(links[0], 'game-night.html');
  assert.equal(links.filter(l => l === 'game-night.html').length, 2);
  const lessons = hub.find('.lesson').filter(l => l.tag === 'a');
  assert.match(lessons.at(-1).textContent, /LESSON 16.*Game Night/);
});

test('every lesson link opens a page that exists', () => {
  for (const a of openLesson('index').find('.lesson').filter(l => l.tag === 'a'))
    assert.ok(fs.existsSync(path.join(DOCS, 'pizza-empire', a.href)), a.href);
});

test('the lesson count does not read as the visitor\'s own progress', () => {
  const hub = openLesson('index');
  assert.equal(hub.text('pt'), '16 lessons to play, in any order. 2 more on the way.');
  assert.equal(hub.find('.fill').length, 0, 'no progress bar');
});
