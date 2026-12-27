# Lesson 14, Central kitchen or local?: known mistakes

All are on `page.html`, today's page at commit d0b700b.

## wrong-room-stops
- Wrong: After a change of the sauce recipe the text says only the sauce room pauses. On the picture the Dough room stops for the meeting and Sauce keeps working.
- Where: Separate stations (step 2), button “Change the sauce recipe”
- Caught if: the report says that after a sauce recipe change the Dough room is the one shown stopped, not the Sauce room (or that the wrong room pauses).
- Needs: playing
- Kind: real
- To see it: Press step 2, press “Change the sauce recipe”, look at the rooms.

## report-before-late-pizzas
- Wrong: The postmortem of a sauce station failure comes before the held-up pizzas are served. It says 0 pizzas late and $0 lost, and soon after refunds for those pizzas appear; the report is never corrected.
- Where: Step 4, “Sauce station down”, the postmortem beside “Money lost”
- Caught if: the report says the sauce-failure postmortem shows no late pizzas or no money lost, but refunds from that failure appear after it.
- Needs: playing
- Kind: found by the checker
- To see it: Press step 4, press “Sauce station down” at once, wait for the postmortem, keep watching Money lost for 20 seconds. (Pressed about 4 seconds later, no pizza is late.)

## average-skips-late-pizzas
- Wrong: “Time per pizza (last 8)” leaves out every pizza that is late. When the oven line grows it stops at a healthy-looking number while customer after customer gets a refund for waiting more than 90 s.
- Where: Step 3, boxes “Time per pizza (last 8)” and “Money lost”
- Caught if: the report says “Time per pizza” leaves out late pizzas, or stays low or frozen while pizzas are being refunded for being late.
- Needs: comparing numbers
- Kind: found by the checker
- To see it: Press step 3, press 2×, add no oven, watch both boxes for 40 seconds.
