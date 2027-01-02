# Which late loans should a small team call first?

**Calling the 200 customers with the biggest late balances reaches 64% of the late money. Calling the 200 longest overdue reaches only 26%.**

![Summary page](summary.png)

**Tools:** Power BI, DAX
**Skills shown:** data modelling, DAX measures, what-if parameters, decomposition tree, data quality checks

## Findings

- **One loan in three is late, and late loans are bigger.** 961 of 2,705 loans (36%) are more than 30 days late, but they hold 55% of the ₦67.5 million still owed.
- **Exposure is concentrated.** Lagos has the largest balance at ₦12.4 million, and ₦7.5 million of it is late.
- **Nothing in the customer profile explains it.** Late rates are similar across loan types, and income and past defaults show almost no link to days late.

## Recommendation

Rank the daily call list by balance, not by days late. For the same 200 calls, it reaches about ₦14 million more.

## A problem I found in the data

The credit score looks like a perfect predictor: no loan scoring above 600 is more than 30 days late, and every loan below 500 is. Real scores aren't that clean. This one was probably worked out after customers fell behind, so I don't use it to explain or predict late payment.

## Pages

| Page | What it answers |
|---|---|
| Summary | How big is the book, and how healthy is it? |
| Portfolio profiling | Where does the exposure sit, by state, sector and customer type? |
| Call planner | With this many calls, how much late money can we reach? |

![Portfolio profiling page](profiling.png)

![Call planner page](planner.png)

## Files

- `loan_dashboard.pbix`: the dashboard. Open it in Power BI Desktop, which is free on Windows.
- [measures.dax](measures.dax): every measure, with the call planner logic.
- [loan_book_sample.csv](loan_book_sample.csv): the data, one row per loan.

## Limits

- This is sample data. The findings show the method, not a real lender's results.
- The book has no fully repaid loans, so the late share is higher than it would be for everyone who borrowed.
- The planner assumes every call is equal. It doesn't know who is likely to answer or pay.
