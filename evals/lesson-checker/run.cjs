#!/usr/bin/env node
// Scores /fresh-check on mistakes the lessons really have or had. See README.md.
//
//   node evals/lesson-checker/run.cjs database         check, grade, print the score
//   node evals/lesson-checker/run.cjs                  the same for all 16 lessons
//   node evals/lesson-checker/run.cjs --score --name X  print a saved score again
//
// Options: --runs 1 (times per page), --name latest (folder under results/).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const here = __dirname, root = path.join(here, '../..'), lessonsDir = path.join(here, 'lessons');
const args = process.argv.slice(2), options = {}, named = [];
while (args.length) {
  const a = args.shift();
  if (a === '--score') options.score = true;
  else if (a.startsWith('--')) options[a.slice(2)] = args.shift();
  else named.push(a);
}
const RUNS = Number(options.runs ?? 1);
const out = path.join(here, 'results', options.name ?? 'latest');
const lessons = named.length ? named : fs.readdirSync(lessonsDir).sort();
const read = file => fs.readFileSync(file, 'utf8');
// page.html has the mistakes. fixed.html, where there is one, doesn't.
const pagesOf = lesson => ['page', 'fixed'].filter(p => fs.existsSync(path.join(lessonsDir, lesson, p + '.html')));
const slipsOf = lesson => read(path.join(lessonsDir, lesson, 'slips.md')).split(/^## /m).slice(1)
  .map(block => ({ id: block.split('\n')[0].trim(), kind: block.match(/^- Kind: (.+)/m)[1] }));

// A copy of the project with one test page in it, and nothing that gives the
// answers away: no list, no tests for that lesson, no git history, no pull requests.
function workspace(lesson, page) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'shop-')), 'break-my-system');
  for (const item of ['AGENTS.md', 'README.md', 'package.json', 'docs', 'tests', '.claude/agents', '.claude/skills'])
    fs.cpSync(path.join(root, item), path.join(dir, item), { recursive: true });
  fs.rmSync(path.join(dir, `tests/pizza-empire-${lesson}.test.cjs`), { force: true });
  fs.copyFileSync(path.join(lessonsDir, lesson, page + '.html'), path.join(dir, `docs/pizza-empire/${lesson}.html`));
  for (const git of [['init', '-q', '-b', 'main'], ['add', '-A'],
    ['-c', 'user.name=shop', '-c', 'user.email=shop@example.invalid', 'commit', '-q', '-m', 'Snapshot']])
    spawnSync('git', git, { cwd: dir });
  return dir;
}

// Claude Code with only that folder's instructions: no personal notes, settings,
// connectors or web, any of which could hold the answers.
function claude(prompt, cwd) {
  const run = spawnSync('claude', ['-p', prompt, '--setting-sources', 'project', '--strict-mcp-config',
    '--allowedTools', 'Bash,Read,Glob,Grep,Skill,Agent', '--disallowedTools', 'Edit,Write,NotebookEdit,WebFetch,WebSearch,Bash(gh *)'],
  { cwd, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' } });
  if (run.status !== 0) { console.error((run.stdout || '') + (run.stderr || run.error || '')); process.exit(1); }
  return run.stdout;
}

const gradePrompt = (lesson, report) => [read(path.join(here, 'grade.md')),
  '# The list of mistakes', read(path.join(lessonsDir, lesson, 'slips.md')),
  '# The page', `docs/pizza-empire/${lesson}.html in this folder`, '# The report', report].join('\n\n');

function runAll() {
  fs.mkdirSync(out, { recursive: true });
  for (const lesson of lessons) for (const page of pagesOf(lesson)) for (let n = 1; n <= RUNS; n++) {
    const name = `${lesson}-${page}-${n}`, file = path.join(out, name);
    if (fs.existsSync(file + '.json')) continue; // so a stopped run can go on
    const dir = workspace(lesson, page);
    console.error(name + ': checking…');
    const report = claude('/fresh-check ' + lesson, dir);
    // A check that never ran must not count as one that found nothing.
    if (!/ready|could not tell/i.test(report)) { console.error('No report came back:\n' + report); process.exit(1); }
    fs.writeFileSync(file + '.md', report);
    console.error(name + ': grading…');
    const answer = claude(gradePrompt(lesson, report), dir);
    const json = answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1);
    JSON.parse(json);
    fs.writeFileSync(file + '.json', json + '\n');
  }
}

function score() {
  const total = {}, alarms = [], extra = [];
  console.log(`\n${path.basename(out)}\n`);
  for (const lesson of fs.readdirSync(lessonsDir).sort()) {
    const runs = page => fs.readdirSync(out).filter(f => f.startsWith(`${lesson}-${page}-`) && f.endsWith('.json')).sort()
      .map(f => JSON.parse(read(path.join(out, f))).findings);
    const bad = runs('page'), good = runs('fixed'), slips = slipsOf(lesson);
    if (!bad.length && !good.length) continue;
    const hits = slips.map(s => bad.filter(run => run.some(f => f.slip === s.id && f.true)).length);
    slips.forEach((s, i) => {
      const t = total[s.kind] ??= { hits: 0, chances: 0 };
      t.hits += hits[i]; t.chances += bad.length;
    });
    // Wrong findings, and on the fixed page also any listed mistake: it isn't there.
    const wrong = [...bad.map(r => r.filter(f => !f.true)), ...good.map(r => r.filter(f => !f.true || f.slip))].map(r => new Set(r.map(f => f.what)).size);
    alarms.push(...wrong);
    extra.push(...[...bad, ...good].map(r => r.filter(f => f.true && !f.slip).length));
    const perRun = bad.map(run => slips.filter(s => run.some(f => f.slip === s.id && f.true)).length);
    console.log(`  ${lesson.padEnd(16)} caught ${perRun.join(', ')} of ${slips.length}, false alarms ${wrong.join(', ')}`);
    slips.forEach((s, i) => { if (hits[i] < bad.length) console.log(`      missed ${bad.length - hits[i]} of ${bad.length}: ${s.id}`); });
  }
  const sum = list => list.reduce((a, b) => a + b, 0);
  console.log('');
  for (const [kind, t] of Object.entries(total)) console.log(`  ${(kind + ':').padEnd(24)} ${t.hits} of ${t.chances}`);
  console.log(`  ${'False alarms:'.padEnd(24)} ${sum(alarms)} in ${alarms.length} runs`);
  console.log(`  ${'Other real problems:'.padEnd(24)} ${sum(extra)}`);
}

module.exports = { workspace };
if (require.main === module) { if (!options.score) runAll(); score(); }
