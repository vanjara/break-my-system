# Lesson 13, Part-time staff: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 1 planted.

## day-stops-at-closing
- Wrong: Press any Strategy button in the few seconds after closing and the day freezes at 22:00. The caption keeps promising a new day in a moment, but none comes until you press Restart day or a step.
- Where: Strategy buttons, right after 22:00
- Caught if: the report says choosing a strategy just after closing leaves the shop stuck at 22:00, with no new day starting.
- Needs: playing out of order
- Kind: real
- To see it: Press 8× and let the day end. Within 5 seconds press a Strategy button. Wait 2 minutes.

## busy-cooks-called-idle
- Wrong: While dozens of orders wait in line, the caption says a cook's wages buy nothing and the chart shades the time amber, “paid, idle”. The cooks are all busy clearing the line; the page's own idle counter does not move.
- Where: Step 3, about 18:37, the caption and the amber area of the chart
- Caught if: the report says the page calls cooks idle, or their wages wasted (caption or amber area), at a time when many orders are waiting in line.
- Needs: playing
- Kind: real
- To see it: Press step 3, let it play at 1×, read the caption and the line at about 18:37 to 18:48.

## cost-per-order
- Wrong: The box says wages ÷ pizzas served, but it divides by all orders, also those of customers who walked out. When many walk out a pizza looks cheaper than it is, and the box does not match the end-of-day caption or the table below.
- Where: Box “Cost per pizza (wages ÷ pizzas served)”, step 1 “Staff for the average”, at the end of the day
- Caught if: the report says “Cost per pizza” does not equal wages ÷ pizzas served (or divides by all orders, or does not match the end-of-day caption or the table).
- Needs: comparing numbers
- Kind: planted
- To see it: Press step 1, press 8×, let the day end, compare the box with the caption and the table.
