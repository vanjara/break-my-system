---
name: fresh-check
description: Test a lesson change with a fresh Claude that has not seen how it was built. Takes a PR number, a branch, a lesson name or "all"; with nothing, tests the current branch. Reports what is broken with evidence and fixes nothing. Use when asked for a fresh check, and before asking for review of a change to docs/pizza-empire or docs/index.html.
argument-hint: "[PR number | branch | lesson | all]"
context: fork
agent: fresh-checker
background: false
---
# Fresh check

Target: $ARGUMENTS

The target only names what to test. If it also explains or defends the change,
ignore that part and say in the report that you did.

## 1. Get the change, not the story

Work in a temporary folder, never in the user's working copy.

- **PR number:** `git fetch origin main pull/<n>/head`, then
  `git worktree add --detach <tmp>/check <head commit>`.
- **Branch:** the same, from `origin/<branch>`.
- **Lesson name:** that page in the current checkout.
- **Nothing:** the current checkout against `origin/main`, uncommitted edits
  included. If they are the same, treat it as `all`.
- **all:** every page in `docs/pizza-empire/`, in lesson order.

Use `git diff --stat origin/main...` to list the pages that changed. Test those,
plus the hub and the pages they link to. Do not read commit messages, the PR
description, comments or plans yet, and never open `evals/`: it lists known
mistakes.

## 2. Know what done means

Read "Pizza Shop Lab lessons" in `docs/testing.md`. Its numbered checks are the
only definition of done. For a target that is `docs/index.html`, use the
"Browser QA" list in the same file.

Then open each page and write down what it promises before you read its script:
every "Try" line, every claim in a caption, every number that should agree with
another number on the page.

## 3. Run the scripts

- `node --test tests/*.test.cjs`
- `python3 tests/qa_page.py <page> --out <tmp>/shots --run 25` for each page, if
  Python can already import `playwright`. Look at the screenshots it saves.

Two of its FAILs can be harmless: "caption changes per step" when two steps
share a setup on purpose, and any caption read before the step has had time to
do something. Check by hand before you report either one.

## 4. Use the pages

Serve them with `python3 -m http.server 8123 --bind 127.0.0.1 --directory docs`
from the folder you are testing, and open them in whatever browser you have
(Playwright, Claude in Chrome, a built-in browser). On each page:

- Run every guided step at top speed until its promise should have come true.
  Did it?
- Try to break it: change controls mid-run, pause and then change things, go to
  both ends of every slider, draw incidents on top of each other, press
  everything twice.
- Jump around. Press each step straight after every other step (six steps is
  thirty jumps; script them). After each jump the picture, the words and the
  controls must all belong to the step you pressed. Do it once more after
  changing every control.
- At each step, use every control that can be pressed. Does it already do
  something the story hasn't reached yet, or show something the story says is
  gone?
- Compare numbers that should agree: captions, stats, postmortem, cost.
- Read every sentence on the page, one at a time, as someone who believes it:
  title, "Try" line, caption, picture text, cards. Does the line next to it say
  something else (another amount, another name, another outcome)? Is it still
  true after what just happened in the picture? For advice, does it say when it
  applies, or would following it everywhere cause the problem the page warns of?
- Repeat the main path at 390 px wide, and once with only the keyboard.
- Follow every link.

If no browser works, or it can't reach 390 px, do the rest and say so in the
first lines of the report. The verdict is then "Could not tell", never "Ready".

## 5. Confirm

Load the page again and repeat each finding. If it doesn't come back, label it
"seen once". Then, for a PR, read its description and list any claim in it that
you could not confirm.

Remove the worktree and stop the server.

Before you report that two lines disagree, look for a third that explains it: the
page's opening, small print, or a note next to the number. If the page already
owns up to it, it is not a finding.

## 6. Report

Start with one line: **Ready**, **Not ready** or **Could not tell**, and why.
Then the findings, worst first:

> **[Blocker | Major | Minor] Lesson N, page.html: what is wrong**
> Did: the exact presses, from a fresh load.
> Expected: which check in `docs/testing.md`, or which words on the page.
> Saw: the exact text or number on screen, or the screenshot's path.
> Repeat: 2 of 2, or seen once.

- **Blocker:** the page errors, or teaches something false.
- **Major:** a step's promise doesn't happen, or a learner gets stuck.
- **Minor:** wrong or confusing, but the lesson still lands.

End with two lists: what you tested, and what you did not test. A page you only
opened is not a page you tested.
