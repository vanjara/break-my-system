// Claude Code runs this after each edit (see .claude/settings.json). It runs the
// tests of the lesson that was edited. Passing, or no tests yet: silent.
// Failing: exit 2, which shows the message on stderr to Claude.
//
// To cover another lesson, add tests/pizza-empire-<lesson>.test.cjs for
// docs/pizza-empire/<lesson>.html. This script finds it by its name.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = fs.realpathSync(path.join(__dirname, '../..'));
const LIMIT_S = 60;

// Each test file, with the page it covers.
const suites = fs.readdirSync(path.join(root, 'tests')).flatMap(name => {
  const lesson = name.match(/^pizza-empire-(.+)\.test\.cjs$/)?.[1];
  const page = lesson ? `docs/pizza-empire/${lesson}.html` : name === 'pizza-demo.test.cjs' ? 'docs/index.html' : null;
  return page ? [{ test: `tests/${name}`, page }] : [];
});

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const editedPath = input.tool_input?.file_path;

function wasEdited(file) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) return false;
  if (editedPath) return fs.existsSync(editedPath) && fs.realpathSync(editedPath) === full;
  // A shell command names no file, so look for one saved while it ran.
  return Date.now() - fs.statSync(full).mtimeMs < (input.duration_ms ?? 0) + 2000;
}

const failures = [];
for (const { test, page } of suites) {
  if (!wasEdited(page) && !wasEdited(test)) continue;
  const run = spawnSync(process.execPath, ['--test-reporter=spec', test], {
    cwd: root, encoding: 'utf8', timeout: LIMIT_S * 1000, killSignal: 'SIGKILL',
  });
  if (run.status === 0) continue;
  const output = run.stdout + run.stderr;
  const details = run.error?.code === 'ETIMEDOUT'
    ? `No result after ${LIMIT_S} seconds. The page's script may be stuck in a loop.`
    : output.slice(Math.max(0, output.indexOf('failing tests:'))).slice(0, 4000);
  failures.push(`Tests for ${page} fail after this edit (${test}):\n${details}`);
}

if (failures.length) {
  console.error(failures.join('\n\n') + `

Fix the page, then this check runs again on your next edit. Change an expected
value only if the new behavior is intended. If you are writing a failing test
before a fix, this failure is expected.`);
  process.exit(2);
}
