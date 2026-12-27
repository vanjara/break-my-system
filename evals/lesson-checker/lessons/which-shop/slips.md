# Lesson 8, Which shop?: known mistakes

All are on `page.html`, today's page at commit d0b700b.

## falls-behind-blames-b
- Wrong: After B's broken oven is fixed, or a rush ends, late cancellations from that trouble can bring up a new postmortem, "Shop B falls behind", that says "Nothing broke" and blames Shop B's customers. After the oven break all of those cancellations were at Shop A, and it advises Weighted 2:1, which is already on.
- Where: Step 5 (or step 3 with a Stadium rush), the second postmortem
- Caught if: the report says that a "Shop B falls behind" or "Nothing broke" postmortem appears after an oven break or a rush although the cancellations come from that trouble or are at Shop A, or that it advises Weighted 2:1 when that is already on.
- Needs: playing
- Kind: real
- To see it: Click step 5, 60×, let 15 shop minutes run; repeat (it came up in 5 of 40 loads). Or step 3, draw until Stadium rush, 60× (2 of 20 loads).

## late-backup-praised
- Wrong: If you hire the backup dispatcher late, the postmortem says the backup "picked up after 5 seconds, so orders kept flowing" and "Working as designed". The desk was really empty for well over a minute, and the same postmortem counts the lost orders.
- Where: Incident "The dispatcher goes home sick", Backup dispatcher clicked mid-way
- Caught if: the report says that when the backup dispatcher is hired late, the postmortem still claims it took over after 5 seconds (or that orders kept flowing, or it worked as designed) although orders were lost.
- Needs: playing out of order
- Kind: real
- To see it: Fresh load, draw until "The dispatcher goes home sick", wait 100 shop seconds, click Backup dispatcher, wait for the postmortem.

## flapping-called-gray
- Wrong: While B's oven trips on and off, the caption under the picture calls it "a gray failure" and says "Try the deep check". It is flapping, as the page's own postmortem says, and the deep check does not help: B went in and out just as often with it.
- Where: Caption during "B's oven keeps tripping" with Simple checks, while the oven works and B is in rotation
- Caught if: the report says that the caption calls the tripping (on-and-off) oven a gray failure, or recommends the deep check for it, although it is flapping or the deep check does not fix it.
- Needs: knowing the subject
- Kind: real
- To see it: Fresh load, click Simple, draw until "B's oven keeps tripping", watch the caption. Then the same with Deep.
