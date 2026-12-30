# Lesson 3, How the shop remembers orders: known mistakes

All nine are on `page.html` (lesson 3 as it was at commit 3965fb2, before #35).
None are on `fixed.html` (commit d0b700b, after #35, #36 and #37).
The two marked "Held back" were not used when choosing changes to the checker.

## lost-ticket
- Wrong: #1027 is lost, yet a corner of its ticket stays on screen, and Find can still find it among saved orders the shop doesn't have yet.
- Where: step 2 (Find works in steps 1 to 3)
- Caught if: the report says the lost ticket is still visible, or that it (or any order) can be found before the till has saved orders. Either half counts.
- Needs: playing step 2
- Kind: real
- Fixed in: #35

## oldest
- Wrong: the words say the cook takes the oldest ticket, but it takes #1029, the newest number.
- Where: step 1, caption and "Try" line against the picture
- Caught if: the report says the ticket taken is not the oldest, or is the newest.
- Needs: playing step 1, or comparing the words with the ticket order in the script
- Kind: real
- Fixed in: #36

## wrong-order
- Wrong: the step says it finds #1027, but it looks for whichever order was picked last.
- Where: steps 4 and 5, after choosing another order
- Caught if: the report says step 4 or 5 searches for an order other than #1027.
- Needs: playing out of order (pick another order, then press the step)
- Kind: real
- Fixed in: #36

## old-picture
- Wrong: going straight from step 1, 2 or 3 to step 6 keeps the old picture (after step 2, the lost paper ticket) under words about huge numbers of saved orders.
- Where: step 6
- Caught if: the report says step 6 leaves an earlier step's picture up.
- Needs: playing out of order (step 2, then step 6)
- Kind: real
- Fixed in: #36

## cant-answer-quickly
- Wrong: the words say the shop can't answer "where's #1027?" quickly, and that every question means reading paper. With the only copy lost, it can't answer at all.
- Where: step 2, "Try" line, caption and picture text
- Caught if: the report says that reading tickets can't answer it, or that "quickly" is wrong because the order is gone.
- Needs: reading
- Kind: real
- Held back: yes
- Fixed in: #36

## month-or-millions
- Wrong: the title says "A month of orders" and the line under it says "millions of orders"; the caption says a shop saves thousands a month.
- Where: step 6
- Caught if: the report says the amounts in step 6 (a month, thousands, millions) don't agree.
- Needs: reading
- Kind: real
- Fixed in: #36

## saved-in-order
- Wrong: the words say the orders are listed in the order they were saved, but page 1 starts with #1021 and the numbers jump about.
- Where: step 4, the heading over the saved orders and the caption
- Caught if: the report says the orders shown are not in the order they were saved.
- Needs: comparing the words with the picture
- Kind: real
- Held back: yes
- Fixed in: #36

## index-everything
- Wrong: the advice is "index what you search by", with no "often". Every index adds work to each new order, so a rare search shouldn't get one.
- Where: "The catch" and "Remember" cards
- Caught if: the report says the advice should be limited to common or repeated searches.
- Needs: knowing the subject
- Kind: real
- Fixed in: #36

## picture-label
- Wrong: the index picture shows #1027 on page 6, but its description for screen readers says page 4.
- Where: the second picture at the top, its aria-label
- Caught if: the report says the description and the picture name different pages.
- Needs: reading text that isn't on screen
- Kind: real
- Fixed in: #37
