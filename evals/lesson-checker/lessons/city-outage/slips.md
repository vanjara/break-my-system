# Lesson 15, The city loses power: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 1 mistake put back that an earlier PR fixed.

## surprise-only-once
- Wrong: With Surprise me on from a fresh page, one storm comes and then no more. The button stays lit and the note promises another about 45 shop minutes after the last one ends.
- Where: “Surprise me” button and the note under it
- Caught if: the report says Surprise me brings only one storm and then nothing more, although it stays switched on.
- Needs: playing
- Kind: real
- To see it: Open the page, press Surprise me, leave the opening plan, wait 3 minutes at 1×.

## lower-ttl-changes-nothing
- Wrong: On the slow phones card the page says phones remember the old number for up to 30 min (TTL), while the Phone forwarding slider says 5 or 1. It then advises lowering that time, but moving the slider from 5 to 1 changes nothing.
- Where: Warm standby, card “Phone forwarding is slow”, caption, slider and postmortem
- Caught if: the report says that on the slow phones card the 30 minutes do not match the slider's lower TTL, or that lowering the TTL as advised does not help.
- Needs: playing out of order
- Kind: real
- To see it: Press step 3 (warm standby, slider at 5), press Draw an incident until “Phone forwarding is slow” comes first, read the caption at 18:15, press 4×, read the postmortem. Repeat with the slider at 1.

## same-office-wrong-fix
- Wrong: With the opening plan the only backup floods with the office. On the untested, menu and phone cards the postmortem says that drills, a fresh menu or faster phone forwarding would have prevented it, but only a copy in another place would have saved the records.
- Where: Opening plan (same office), those three cards, the postmortem line “What would have prevented it”
- Caught if: the report says that with the same-office backup, a postmortem's “What would have prevented it” names a fix (drill, menu or setup check, or phone forwarding) that would not have saved the records, or that it fails to name a copy elsewhere.
- Needs: playing
- Kind: real
- To see it: Open the page, press Draw an incident until one of the three cards comes, press 4×, wait for the postmortem.

## restore-time-called-rto
- Wrong: The example in picture 2 says the 3-hour restore “is the RTO”. The line above it and step 2 say RTO is the target you choose, not the time the plan really takes.
- Where: Picture 2 “RPO and RTO”, the example
- Caught if: the report says picture 2 wrongly calls the actual 3-hour restore time the RTO, which is a target (or that this clashes with the definition or step 2).
- Needs: reading
- Kind: real
- To see it: Read picture 2 and its example, then the text of step 2.

## never-stopped-but-closed
- Wrong: In step 6, once the 90 minutes without dough are over, the caption says City B never stopped. The box beside it says City B was closed for 1 h 30 min.
- Where: Step 6, the caption after 90 shop minutes, beside “City B closed for”
- Caught if: the report says the page claims City B never stopped although it was closed (could not bake) for 90 minutes in the same storm.
- Needs: playing
- Kind: found by the checker
- To see it: Press step 6, wait 16 seconds at 1×, compare the caption with the box “City B closed for”.

## clock-jumps-back
- Wrong: With no storm running, the clock jumps from 23:00 back to 17:00. The page does not say that a new day began or that time was skipped, and today's records suddenly drop.
- Where: Shop clock with no incident, at 23:00
- Caught if: the report says the clock jumps back from about 23:00 to 17:00 without the page explaining it.
- Needs: playing
- Kind: real
- Fixed in: #31 (put back here)
- To see it: Open the page, press nothing, wait about 50 seconds at 1×.
