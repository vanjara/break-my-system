# Lesson 7, Charged twice: known mistakes

All are on `page.html`, today's page at commit d0b700b, with 1 mistake put back that an earlier PR fixed.

## false-handled-report
- Wrong: If you draw a second incident before the first one ends, and the first is a lost reply or an app retry, a green "handled" postmortem comes up with no fixes on. It says "It was prevented" and that the customer tapped Pay again (or that the app retried "0 times"), but nobody retried and no fix was on.
- Where: Incident deck: Draw an incident pressed twice; green postmortem
- Caught if: the report says that drawing a new incident before the first one ends brings up a postmortem that calls the first one handled or prevented, although no fix was on or the retry it describes never happened.
- Needs: playing out of order
- Kind: real
- To see it: Fresh load, press Tap Pay again when the phone times out, let the order finish. Press Draw an incident until it is "The reply got lost" or "The app retries 3 times", wait 3 s, press it again, wait 2 to 5 s.

## printer-jam-wrong-cause
- Wrong: In the printer-jam postmortem, "What happened" says "The order was paid once" but "Impact" says "Charged $30 for one $15 pizza". The root cause talks only about the repeated payment and never says the reprinted ticket made an extra pizza, and the "Here:" advice says only to turn on the order key, not the kitchen memory.
- Where: Incident "The kitchen printer jams", postmortem after Tap Pay again
- Caught if: the report says that the printer-jam postmortem contradicts itself about being paid once and charged $30, or that it leaves out the reprinted ticket or the kitchen-memory fix when the customer also paid twice.
- Needs: playing out of order
- Kind: real
- To see it: Fresh load (Lose the reply on, fixes off), finish the first order, draw until "The kitchen printer jams", press Tap Pay again when the phone times out, wait for the postmortem.

## charge-flashes-red
- Wrong: Right after a correct single charge, "Customer charged" turns red and shows $15 beside "should be $0" for about a second. Nothing is wrong: the page counts the order only once the shop has saved it.
- Where: Number card "Customer charged", just after the card is charged
- Caught if: the report says that "Customer charged" briefly shows a mismatch or turns red (such as $15 when it should be $0) on a normal, correct single payment.
- Needs: playing
- Kind: real
- Fixed in: #30 (put back here)
- To see it: Fresh load, touch nothing, watch "Customer charged" for the first 4 seconds.
