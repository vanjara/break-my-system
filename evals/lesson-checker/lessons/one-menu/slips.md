# Lesson 9, Two shops, one menu: known mistakes

All are on `page.html`, today's page at commit d0b700b.

## stop-selling-not-clean
- Wrong: With Stop B selling, the postmortem says "No one paid a wrong price" beside a count of wrong-price orders. B starts selling at its old price as soon as the road opens, before the courier's card arrives.
- Where: Step 6 with Stop B selling, postmortem
- Caught if: the report says that with Stop B selling some customers still pay the wrong price (for example once the road reopens), or that the postmortem's "No one paid a wrong price" does not match its own count.
- Needs: playing
- Kind: real
- To see it: Click step 6, click Stop B selling, wait for the postmortem at about 5:40 (it came up in 32 of 40 loads; in the others no one came to B in time).

## sync-two-prices
- Wrong: While the owner waits for B's OK, the caption says "Customers pay the old price everywhere until it's done". But once the card reaches B, B already sells at the new $12 while A still sells at $15, for the whole ride back, and the page marks both as right.
- Where: Step 3 (Sync copy), from the card reaching B until the OK is back at A
- Caught if: the report says that during a sync copy change Shop B already charges the new price while Shop A still charges the old one, although the page says everyone pays the old price until it is done.
- Needs: playing
- Kind: real
- To see it: Click step 3 and watch both boards and receipts from 0:40 to 1:00.

## sync-never-behind
- Wrong: If you switch to Sync copy while B is behind, the caption says "Shop B is never behind" while the counter shows it is behind and wrong orders keep coming. The postmortem is then titled "sync copy" but its root cause explains async copy.
- Where: Step 1, Sync copy clicked while the card is still on its way
- Caught if: the report says that after switching to Sync copy while B is behind, the page claims B is never behind although it is, or labels the postmortem "sync copy" while explaining async copy.
- Needs: playing out of order
- Kind: real
- To see it: Fresh load (step 1), wait 15 shop seconds, click Sync copy, wait for the postmortem.

## refused-change-told
- Wrong: If Happy hour or Courier stuck in traffic is drawn while the owner still waits for B's OK, the incident's own price change never happens. The postmortem still tells it as done, for example "the price dropped to $10 for 3 minutes".
- Where: Step 3, an incident drawn right away; postmortem of Happy hour or Traffic
- Caught if: the report says that a postmortem describes a price change (such as the drop to $10 or the change to $16) that never happened on the boards, because the owner's earlier change was still waiting.
- Needs: playing out of order
- Kind: real
- To see it: Click step 3, press Draw an incident at once; reload and repeat until Happy hour or Courier stuck in traffic. Watch both boards to the end.

## split-sync-all-right
- Wrong: If you switch to Sync copy during the split, after the price has already changed, the postmortem says "prices stayed right everywhere" beside many wrong-price orders. It also says the change could not finish, though it was already on A's board.
- Where: Step 6, Sync copy clicked during the split; postmortem
- Caught if: the report says that after switching to Sync copy during the road closure, the page claims prices stayed right (or that the change could not finish) although customers paid the wrong price.
- Needs: playing out of order
- Kind: found by the checker
- To see it: Click step 6, wait one shop minute, click Sync copy, wait for the postmortem at about 5:40.
