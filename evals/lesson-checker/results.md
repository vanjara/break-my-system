# Results, December 27, 2026

48 checks: 18 on lesson 3, 30 on the other 15 lessons.

## Lesson 3, nine real mistakes

| Instructions | Caught, per run | False alarms, old page | False alarms, fixed page |
|---|---|---|---|
| Start (#33) | 4, 5, 4 | 1, 2, 1 | 1, 1 |
| + jump between steps, try controls early | 5, 6, 5 | 0, 1, 1 | 1 |
| + read every sentence as if you believe it | 5, 7, 5 | 2, 2, 0 | 3 |
| Both, + look for an explanation first | 6, 6, 6 | 0, 0, 0 | 0, 2 |

Rule, set before the first change: keep a change only if the average rises by more
than the runs differ (1 mistake) and false alarms don't rise by more than 1. For
choosing, two mistakes were held back. Neither change passed alone: each added
exactly 1, and the second brought more false alarms. Together they added 1.7, all
of it from two mistakes: step 6 keeping the old picture, and "a month" against
"millions". The two held-back mistakes didn't move.

Still missed: the lost ticket can be found too early (0 of 12 runs), reading
tickets can't answer where #1027 is (1 of 12), and index only what you search
often (1 of 12).

## The other 15 lessons, not used for tuning, one run each

| | Start (#33) | New |
|---|---|---|
| Real mistakes | 33 of 41 | 35 of 41 |
| Found by the checker before | 12 of 12 | 12 of 12 |
| Planted | 5 of 5 | 5 of 5 |
| **All** | **50 of 58** | **52 of 58** |
| False alarms | 8 in 15 runs | 7 in 15 runs |

The new instructions caught 5 that the old ones missed, and missed 3 that the old
ones caught. With one run each, that is too close to call. So the gain is shown
on lesson 3 only; on the others the change did no harm.

Both versions missed three: a crash caption that sometimes shows too small a
number (lesson 6), a refused price change told as if it happened (lesson 9), and a
postmortem that closes before the trouble ends (lesson 11).

## What to know before trusting these numbers

- **Not run with the command itself.** Claude Code wasn't signed in on the machine
  used, so other Claude agents followed the same instruction files, and the same
  grading rules. `run.cjs` was tried only with a stand-in for `claude`.
- **The checkers weren't fully blind.** They could see project notes that name the
  picture-label mistake, mention a lost ticket, and give the rule about indexing
  what you search often. They were told to ignore the notes. Lost ticket and the
  index rule were missed anyway, but don't count picture-label (12 of 12 runs).
  The notes also said that many mistakes sit in the after-incident summaries.
  Old and new instructions had the same notes, so the comparison is fair, but the
  scores themselves may be a little high.
- **Giving the checker the lesson 3 rules wasn't tested**, because those notes
  already gave it the rules. It needs a run on a signed-in machine.
- **Most of the list for the other lessons (47 of 58) comes from an audit by another Claude.** Every
  mistake was confirmed by playing the page, but mistakes that no Claude notices
  aren't on any list.
- **A repeated false alarm comes from our own list.** `docs/testing.md` check 5 says "In
  software" may use only terms the lesson showed; the checker reports it, the
  grader calls it taste. It is 8 of the 15 false alarms on the other lessons.
