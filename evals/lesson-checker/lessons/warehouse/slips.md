# Lesson 10, The shared warehouse: known mistakes

All are on `page.html`, today's page at commit d0b700b.

## down-told-as-slow
- Wrong: After an outage where the warehouse was only Down, moving the slider back to Normal passes Crawl, Slow and Busy, and the page counts each as a real slowdown. The postmortem then says all 6 cooks were stuck at the door with 90 s deliveries, the opposite of what happened.
- Where: Step 3, slider moved from Down to Normal; postmortem
- Caught if: the report says that after a warehouse that was only Down, the postmortem describes a slow warehouse or all cooks stuck waiting, or that it counts slider positions that were only passed through.
- Needs: playing
- Kind: real
- To see it: Click step 3, wait one shop minute, press the left arrow key 4 times on the slider, wait one shop minute.

## late-fixes-credited
- Wrong: The postmortem describes the fixes that are on a minute after the trouble, not the ones that were on during it. A shop that jammed with no fixes reads "they were never all stuck" and "Working as designed".
- Where: Step 2, fixes turned on after the slider is back at Normal; postmortem
- Caught if: the report says that the postmortem credits fixes that were turned on only after the trouble ended, or says cooks were never all stuck when they had been stuck with no fixes on.
- Needs: playing out of order
- Kind: real
- To see it: Click step 2, wait 3 shop minutes, slider to Normal, 20 shop seconds later turn on Timeouts and Fallback fridge, wait for the postmortem.

## long-timeout-never-stuck
- Wrong: With a 60 s timeout the postmortem says cooks "were never all stuck", although the page's own counter showed 6 of 6 cooks at the door.
- Where: Step 4 with Timeout at 60 s; postmortem
- Caught if: the report says that with a long timeout all the cooks do get stuck at the door, although the postmortem says they were never all stuck.
- Needs: playing
- Kind: real
- To see it: Click step 4, Timeout to 60 s, wait two shop minutes, slider to Normal, wait one shop minute.

## busy-called-cascade
- Wrong: Two minutes at Busy lose no orders and never tie up all the cooks. Yet the postmortem says all 6 cooks ended up waiting, nobody was left to cook, and calls it "a cascading failure".
- Where: Step 1, slider to Busy and back; postmortem
- Caught if: the report says that after the mild Busy setting the postmortem claims all cooks were stuck or a cascading failure happened, although nothing like that happened or no orders were lost.
- Needs: playing
- Kind: real
- To see it: Click step 1, slider to Busy, wait two shop minutes, slider to Normal, wait one shop minute.

## slow-worse-needs-fallback
- Wrong: The page says slow is worse than down. But with no fridge its own count shows the opposite: after 4 minutes Down has lost several times as many orders as Crawl, and it still leads after 20 minutes. Slow is worse only when there is a fallback, and the headline never says so.
- Where: Heading "Slow is worse than down" (picture 2, step 3) against the "Orders lost" number, no fixes on
- Caught if: the report says that without the fridge (a fallback) Down loses more orders than a slow warehouse, or that "slow is worse than down" holds on this page only when there is a fallback.
- Needs: comparing numbers
- Kind: real
- To see it: Fresh load, no fixes, slider to Crawl, 4 shop minutes, read Orders lost. Reload, the same with Down.

## fridge-full-but-used
- Wrong: The postmortem says "The fridge was full the whole time" beside a count of pizzas made with frozen dough from that same fridge.
- Where: Step 3, Down then Crawl; postmortem
- Caught if: the report says that the page claims the fridge was full (or full the whole time) although frozen dough had already been taken from it.
- Needs: playing out of order
- Kind: found by the checker
- To see it: Click step 3, wait one shop minute, drag to Crawl, wait 90 shop seconds, back to Normal, wait one shop minute.
