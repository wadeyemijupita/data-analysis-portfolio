# What should a retail manager look at every Monday?

**Revenue rose 3.0% in the week of 28 November 2011, but returning customers carried it. Only 30 new customers were recorded, down from 37 the week before and 54 in the same week a year earlier.**

[Open the live dashboard](https://datastudio.google.com/reporting/4e681dcf-65e7-46d8-88a7-c30d03fd0772)

![Monday retail review dashboard](dashboard.png)

**Tools:** SQL (BigQuery), Google Sheets, Looker Studio (now called Data Studio)
**Skills shown:** dashboard design, calculated fields, period comparison, interactive filters, window functions

## Findings

| Week of 28 November 2011 | Value | Change on the week before |
|---|---|---|
| Revenue | £308,069 | +3.0% |
| Orders | 659 | +7.3% |
| Average order value | £467 | -4.0% |
| New customers | 30 | -18.9% |

- **Returning customers drove the growth.** Their revenue rose by £7,257, while revenue from new customers fell by £2,311. Sales with no customer recorded added £4,002.
- **The week looks weaker against last year.** Revenue was 2.1% below the same week in 2010.
- **894 valuable customers are slipping.** They have spent £2.06m, and the top 20 account for a fifth of that.

## Recommendation

Call the top 20 slipping customers this week, starting with customer 13093, who has spent £53,201 but last ordered 271 days ago. Separately, find out why fewer new customers are arriving, because returning customers can hide that problem for months.

## How it works

1. [dashboard_tables.sql](dashboard_tables.sql) takes the clean sales from [project 1](../01-retail-customers-sql/) and removes sales that were later cancelled in full.
2. It builds two small tables: one row per order, marked new or returning, and one row per customer with a segment.
3. Both are saved to Google Sheets, which feeds the dashboard. BigQuery's free sandbox deletes tables after 60 days, so reading from it directly would break the live link.

The country filter changes every chart on the page.

## Limits

- The data ends on Friday 9 December 2011, so the dashboard uses the last full week instead.
- About a fifth of that week's revenue has no customer recorded, so the number of new customers may be too low.
- "New" means the first order in this data. Some early customers may have bought before it starts in December 2009.
- Customer segments are fixed at 4 December 2011 and don't move with the date filter.

## Data credit

Chen, D. (2012). [*Online Retail II*](https://archive.ics.uci.edu/dataset/502/online+retail+ii) [Dataset]. UCI Machine Learning Repository. Licensed under CC BY 4.0.
