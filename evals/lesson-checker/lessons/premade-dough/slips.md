# Lesson 12, Pre-made dough: known mistakes

All are on `page.html`, today's page at commit d0b700b.

## every-order-sends-truck
- Wrong: With no fridge and “One cook fetches, others wait” switched on, the caption still says that every order sends a truck and that the queue of trips keeps growing. On screen orders share trucks, trips stay under the limit and there is no queue.
- Where: Step 1 with “One cook fetches, others wait” on, the caption
- Caught if: the report says that with no fridge and one cook fetching, the caption still claims every order sends a truck or that the queue of trips keeps growing, though the picture shows this is not so.
- Needs: playing
- Kind: real
- To see it: Press step 1, press “One cook fetches, others wait”, press Restart, press 30×, watch for 6 shop minutes.

## random-called-lru
- Wrong: With “A random tray” chosen, the caption during the Kimchi card still says “LRU keeps it”. LRU is off, and the random rule can throw Kimchi out.
- Where: “A random tray” chosen, card “A new pizza goes viral”, the caption while Kimchi has a tray
- Caught if: the report says the caption credits LRU (used longest ago) with keeping Kimchi although “A random tray” is chosen.
- Needs: playing
- Kind: real
- To see it: Press step 2, press “A random tray”, press Draw an incident until “A new pizza goes viral” comes first, wait until Kimchi has a tray.

## recipe-report-invents-fridge
- Wrong: With no fridge, the postmortem of the recipe card says the fridge still held the old dough and advises throwing out the old tray. There is no fridge and no tray.
- Where: Step 1 (no fridge), card “The recipe changed”, the postmortem
- Caught if: the report says the recipe-change postmortem talks about old dough or a tray in the fridge although there is no fridge.
- Needs: playing
- Kind: real
- To see it: Press step 1, press Draw an incident until “The recipe changed” comes first, press 30×, wait for the postmortem.

## batch-report-invents-trays
- Wrong: With no fridge, the caption and postmortem of the 6:00 card say every tray was stocked at once and went off together, though there are no trays. The postmortem also counts more duplicate trips than trips in total.
- Where: Step 1 (no fridge), card “All the dough was made at 6:00”, the caption and the postmortem
- Caught if: the report says the 6:00 card's text blames trays going off together although there is no fridge, or says its postmortem counts more duplicate trips than trips in total.
- Needs: playing
- Kind: found by the checker
- To see it: Press step 1, press Draw an incident until “All the dough was made at 6:00” comes first, press 30×, wait for the postmortem.
