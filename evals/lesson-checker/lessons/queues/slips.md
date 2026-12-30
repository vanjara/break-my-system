# Lesson 2, Queues: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 2 mistakes put back that an earlier PR fixed.

## very-busy-wait-too-low
- Wrong: At 90% busy the text says to expect an average wait of about 68 s, but the Average wait shown when the step opens is usually far lower. In about one try in four it is even lower than the wait just shown at 75% busy, the opposite of the lesson.
- Where: Step 3 “Very busy”: caption against the Average wait number
- Caught if: the report says the average wait shown at 90% busy is usually well below the figure the text promises, or can come out no longer than at 75% busy.
- Needs: comparing numbers
- Kind: found by the checker
- To see it: Click step 2, note Average wait, click step 3, compare it with the caption. Reload and repeat (30 loads).

## fifteen-percent-busier
- Wrong: Step 3 says “Only 15% busier than before” when the oven goes from 75% to 90% busy. That is 15 points, but 20% more orders.
- Where: Step 3 “Very busy”, its “Try” text (shown once the step is picked)
- Caught if: the report says “15% busier” is wrong for going from 75% to 90% (it is 15 percentage points, or 20% more).
- Needs: comparing numbers
- Kind: real
- Fixed in: #32 (put back here)
- To see it: Click step 2, read Orders arriving, click step 3, read its text and Orders arriving.

## step-stays-highlighted
- Wrong: After you pick a step and then move the busy slider, the step stays highlighted though the shop no longer matches it. The “Your own settings” label does not appear either.
- Where: Guided steps, after moving “How busy is the oven?”
- Caught if: the report says a guided step stays highlighted (or “Your own settings” does not show) after the learner moves the busy slider away from that step's setting.
- Needs: playing
- Kind: real
- Fixed in: #32 (put back here)
- To see it: Click step 2, move the slider to 50%, look at the steps.
