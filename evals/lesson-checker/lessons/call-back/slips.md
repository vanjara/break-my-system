# Lesson 6, Everyone calls back: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 1 mistake put back that an earlier PR fixed.

## lines-bought-not-counted
- Wrong: Buy extra lines while the line is down and the finished run is saved as plain Exponential backoff at $0 a month. A rescue that costs $1,000 a month looks like a free win for backoff.
- Where: “Your runs” entry (and postmortem title) after pressing + on Extra lines during the crash
- Caught if: the report says lines bought during the crash are missing from the saved run or postmortem, so it shows no extra lines or $0 a month.
- Needs: playing out of order
- Kind: real
- To see it: Step 3, 10×, press + on Extra lines ten times at 0:14, wait for the postmortem.

## crash-that-never-happened
- Wrong: With 4 extra lines and exponential backoff the line never re-crashes, yet the postmortem says the waves knocked the line over again. With Redial instantly and extra lines, the postmortem also still quotes the limits for no extra lines (20 and 40 calls a second).
- Where: Postmortem, Root cause row, with Extra lines bought before Restart
- Caught if: the report says the postmortem's root cause describes the line being knocked over again when that run had no re-crash.
- Needs: playing
- Kind: real
- To see it: Pick Exponential backoff, + Extra lines four times, Restart, 10×, wait for the postmortem. For the limits: Redial instantly, 10 extra lines, Restart.

## jitter-recrash-denied
- Wrong: In about one New run in six, Backoff + jitter does re-crash the line. The postmortem still says the line stayed up and jitter did its job.
- Where: Step 4 “Add jitter”, postmortem after 🎲 New run
- Caught if: the report says that on some runs backoff + jitter re-crashes the line but the postmortem still says the line stayed up or that jitter did its job.
- Needs: playing
- Kind: real
- To see it: Step 4, 10×, press New run and read the postmortem, again and again (570 runs in all).

## run-credits-old-plan
- Wrong: Switch from Redial instantly to Backoff + jitter during the crash, and Your runs gives the good result to Redial instantly. The postmortem says everyone redialled every second and the line never got back on its feet, though everyone got through with no re-crash.
- Where: “Your runs” and postmortem after changing the retry plan during the crash
- Caught if: the report says that after switching the retry plan during a crash, the saved run or the postmortem still names the old plan and credits or blames it for the result.
- Needs: playing out of order
- Kind: found by the checker
- To see it: Step 1, 10×, pick Backoff + jitter at 0:14, wait for the postmortem.

## recrash-count-too-small
- Wrong: The re-crash caption names the calls in the current second, not in the second that caused the crash. So it can say that a number well below the limit is “more than twice what the line takes” and knocked it over.
- Where: Re-crash caption under the chart, a second or two after a re-crash, in steps 2, 3 and 5 (not in step 1, where the number is always far above the limit)
- Caught if: the report says the re-crash caption gives a number of calls that is not above the crash limit it names.
- Needs: playing
- Kind: real
- Fixed in: #30 (put back here)
- To see it: Step 3, 2×, read the caption at 0:38. Or step 2, read it about 2 s after each re-crash (0:32, 0:37, 0:42).
