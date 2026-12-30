# Lesson 11, Order ready!: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 2 planted.

## postmortem-too-early
- Wrong: When 50 party pizzas are ready at once and the kitchen calls everyone, the postmortem comes while about half of the calls are still to be made. It reports no lost orders and little or no stuck time as if the trouble were over, but most of the harm comes after it.
- Where: Kitchen calls everyone, card “50 orders ready at once”, the postmortem's Impact line
- Caught if: the report says the postmortem of the 50-pizza card (with phone calls) comes before the trouble is over, so its lost orders or stuck time are far too low.
- Needs: playing
- Kind: real
- To see it: Open the page (step 1). Press Draw an incident until “50 orders ready at once” comes first. Press 30×. Read the postmortem, then watch Orders lost for 4 more shop minutes.

## late-counts-points
- Wrong: The box “Late notices (counter, screen, texts)” also counts late loyalty points and old events read by the weekly report, which no customer waits for. So the count and the money lost are too high.
- Where: Boxes “Late notices” and “Money lost”: step 5, or “50 orders ready at once” with the order board
- Caught if: the report says “Late notices” also counts listeners that its label leaves out (loyalty points or the weekly report).
- Needs: playing
- Kind: planted
- To see it: A: press step 5, wait 2 seconds. B: press Shared order board, draw “50 orders ready at once” first, press 10×, watch Late notices after the text service is up to date.

## order-across-partitions
- Wrong: The text says order is kept across all partitions, so one order's events can use any key. Kafka keeps order only inside one partition, so events of one order need the same key.
- Where: “In software” card at the bottom of the page
- Caught if: the report says the text is wrong that order is kept across all partitions (it is kept only within one partition, so one order's events need the same key).
- Needs: knowing the subject
- Kind: planted
- To see it: Open the page and read the “In software” card at the bottom.
