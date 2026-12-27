# How good is the lesson checker?

`/fresh-check` has a fresh Claude look for mistakes in a lesson. This folder
checks the checker: it runs it on pages whose mistakes we already know, and
counts how many it finds.

```sh
node evals/lesson-checker/run.cjs database    # lesson 3
node evals/lesson-checker/run.cjs             # all 16 lessons
```

You need Claude Code, signed in, and a browser for Python
(`pip install playwright && playwright install chromium`). It uses your own Claude
limits: every page takes one check and one grading, each a full Claude session of
about 5 to 25 minutes. All 16 lessons are 17 pages. A stopped run goes on where
it was. The checker may run shell commands without asking, in a temporary copy.

## What's here

- `lessons/<lesson>/page.html`: the test page, frozen, so fixing the real lesson
  doesn't change the test.
- `lessons/<lesson>/slips.md`: its known mistakes, in plain words, with when a
  report counts as having caught one. To add a mistake, copy a block.
- `lessons/database/fixed.html`: lesson 3 after its fixes. Naming an old mistake
  here is a false alarm.
- `grade.md`: the instructions for the grader, a second Claude that matches a
  report with the list and checks every other finding on the page.
- `run.cjs`: makes a clean copy, runs the checker, the grader, and counts.
- `results/`: the grades behind [results.md](results.md). `--score --name lesson-3-both`
  prints a score again.

The checker gets a copy without this folder, the lesson's tests, the git history
or pull requests.

## Kinds of mistakes

- **real**: a mistake the lesson has, or had before a fix.
- **found by the checker**: real too, but the checker's first run (#33) found it,
  so catching it again proves less.
- **planted**: put into the test page on purpose. Only lessons 1, 11 and 13.

## Changing the checker

1. Change one thing in `.claude/skills/fresh-check/SKILL.md`. Don't write a known
   mistake or its answer into it.
2. Run lesson 3 with `--runs 3 --name my-change`. Answers vary from run to run.
3. Keep the change only if the average rises by more than the runs differ among
   themselves, without more false alarms. Then try lessons you didn't tune on.
