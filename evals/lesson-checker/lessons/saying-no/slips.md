# Lesson 4, Saying no: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 1 mistake put back that an earlier PR fixed.

## postmortem-blames-old-rule
- Wrong: If you change the door rule or turn on the per-customer limit during an incident, the postmortem still explains the results by the old rule. In step 5 it recommends the per-customer limit that the learner has already turned on.
- Where: Step 5 postmortem, after pressing Per-customer limit (or another door rule) during the incident
- Caught if: the report says the postmortem ignores a rule or limit changed during the incident: it names or blames the old rule, or recommends the limit that is already on.
- Needs: playing out of order
- Kind: real
- To see it: Step 5, 10×, press Per-customer limit at 5:30, wait for the postmortem at 17:00. Again with Quote the wait.

## quote-says-walkouts-rare
- Wrong: The caption for Quote the wait says walk-outs stay rare and nobody is surprised. If you switch to it while a long line is waiting, dozens of people who never saw a quote keep walking out under that caption.
- Where: Step 2, caption after pressing Quote the wait
- Caught if: the report says the Quote the wait text claims walk-outs stay rare (or nobody is surprised) while walk-outs keep climbing after switching to it with a line already waiting.
- Needs: playing out of order
- Kind: real
- To see it: Step 2, 10×, press Quote the wait at 15:03, watch to 25:00.

## nobody-waiting-outside
- Wrong: The step 5 postmortem says some orders are “still waiting politely outside”. Nobody is outside at that moment: the planner's last orders are in the line, with the cook, on the shelf or in the oven.
- Where: Step 5 postmortem, Impact row
- Caught if: the report says the orders the postmortem calls “still waiting politely outside” are not outside but already in the line or the kitchen.
- Needs: playing
- Kind: real
- To see it: Step 5, 10×, touch nothing, wait for the postmortem at 17:00, look at the pink tickets.

## cap-says-nobody-walks
- Wrong: The caption for a full capped line says almost nobody walks out angry. If you cap a line that is already long, or set Patience to 2, it says so while walk-outs climb by dozens.
- Where: Caption under the shop with Cap the line on (step 2 then Cap the line, or step 3 with low Patience)
- Caught if: the report says the Cap the line text claims almost nobody walks out angry while the walk-out count is climbing.
- Needs: playing out of order
- Kind: found by the checker
- To see it: Step 2, 10×, press Cap the line at 15:03, watch to 25:00. Separately: step 3, Patience to 2, watch to 30:00.

## lost-sales-not-similar
- Wrong: The note says lost sales come out similar under every rule. The table under it shows very different amounts, and the lowest is low mainly because many of its customers are still in line.
- Where: “Same 30-minute game night, three door rules”: the note against the Lost sales column
- Caught if: the report says the note's claim that lost sales are similar under every rule does not match the table's Lost sales column.
- Needs: comparing numbers
- Kind: real
- Fixed in: #27 (put back here)
- To see it: Load the page, read the note and the table.
