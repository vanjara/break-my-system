# Lesson 5, The oven breaks: known mistakes

All are on `page.html`, today's page at commit d0b700b.

## idle-spare-breaks
- Wrong: Break only the idle spare oven and the caption says every oven is down and pizzas are ruined, while both main ovens work and nothing is lost. The postmortem then says the spare took over and N+1 did its job, though the spare was the part that broke.
- Where: Step 1 with Spare oven on, caption and postmortem after clicking the spare
- Caught if: the report says that breaking only the spare makes the page wrongly say every oven is down (or pizzas ruined), or makes the postmortem wrongly say the spare took over.
- Needs: playing out of order
- Kind: real
- To see it: Step 1, turn on Spare oven, 10×, click the spare oven, read the caption, 60×, wait for the postmortem.

## spare-alone-celebrated
- Wrong: With both main ovens broken and only the spare working, the caption still says the spare took over, capacity is back and that's N+1. Capacity is 4 a minute while 6 orders arrive, so the line grows.
- Where: Step 4, caption after also breaking Oven 1
- Caught if: the report says the caption praises the spare or N+1 (or says capacity is back) when both main ovens are down and the shop cannot keep up.
- Needs: playing out of order
- Kind: real
- To see it: Step 4, 10×, wait to 3:20 (spare covering), click Oven 1, watch to 15:00.

## cash-fallback-not-credited
- Wrong: Turn on Cash fallback during the outage, as step 5 tells you to, and the postmortem says there were no fixes and no plan B, and recommends a cash fallback. The same postmortem counts more than 150 customers sent to the ATM.
- Where: Step 5 “Card reader down”, postmortem
- Caught if: the report says the postmortem says no fixes or no plan B (or recommends a cash fallback) although the learner turned Cash fallback on during the outage.
- Needs: playing
- Kind: found by the checker
- To see it: Step 5, 10×, turn on Cash fallback at 1:15, 60×, wait for the postmortem.
