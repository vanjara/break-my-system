# Lesson 1, Bottlenecks: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 2 planted.

## pile-before-ovens
- Wrong: With 20 orders a minute and one cook, the caption says the pile in front of the ovens grows by about 16 a minute. In the picture that pile stays small; almost all the waiting orders are tickets still waiting for the cook.
- Where: Caption under the kitchen, orders slider set far above what the cook can do
- Caught if: the report says the caption puts the growing pile (or its growth rate) in front of the ovens when most of the waiting orders are really tickets waiting for the cook.
- Needs: playing
- Kind: real
- To see it: Step 1, Orders per minute to 20, 10×, watch to 4:00.

## never-shrinks-but-shrinks
- Wrong: After you add an oven in step 4, the caption says any pile that forms never shrinks. The pile in front of the ovens then shrinks to nothing in under 3 minutes, because the two ovens can now bake more than the cook sends them.
- Where: Step 4 “Fix it”, caption after pressing + on Ovens
- Caught if: the report says the text claims a pile never shrinks (nothing is spare) while the pile in front of the ovens does shrink or clear after an oven is added.
- Needs: playing
- Kind: found by the checker
- To see it: Step 4, 10×, wait to 3:00, press + on Ovens, watch to 5:30.

## served-not-reset
- Wrong: When the learner clicks a step, the shop starts again but the big “pizzas served” number keeps the count from the old shop. The clock says 0:00 and pizzas are already served.
- Where: Kitchen picture, “pizzas served” number, after clicking any step once some pizzas have been served
- Caught if: the report says “pizzas served” does not go back to 0 when a guided step starts a new shop.
- Needs: playing
- Kind: planted
- To see it: 10×, wait to 3:00, click step 1. Click steps 2 and 5 later in the same way.

## backlog-clear-time
- Wrong: The caption divides the pile by everything the kitchen makes, not by the spare part. In step 5 it says the pile clears in about 3 minutes, but it takes 9 to 10. The step's own text says about 10.
- Where: Caption under the kitchen in step 5 “Catch up” (any time the shop is catching up)
- Caught if: the report says the caption's time to clear the waiting orders is too short (it does not match pile ÷ spare, or the 10 minutes in step 5, or the real time).
- Needs: comparing numbers
- Kind: planted
- To see it: Step 5, read the caption, 10×, watch to 10:00.
