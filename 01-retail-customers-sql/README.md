# Which customers keep a UK online retailer growing?

**900 valuable customers are slipping away. They spent £2.34m, and on average their last order was 273 days before the data ends.**

![Revenue by customer segment](revenue-by-segment.png)

**Tools:** SQL (BigQuery)
**Skills shown:** data cleaning, CTEs, window functions, RFM segmentation, cohort retention, data quality checks

## Findings

- **Revenue is concentrated.** The top 10% of known customers bring in 63.9% of known-customer revenue.
- **Loyal and active customers matter most.** They number 2,026 out of 5,852 and account for 77.1% of known-customer revenue.
- **Sales peak before Christmas.** November was the highest month in both 2010 (£1.43m) and 2011 (£1.45m).
- **Most new customers don't return the next month.** From January 2010 to May 2011, only 9% to 26% of each month's new customers bought again a month later.

## Recommendation

Contact the 900 valuable but slipping customers first, before spending on new ones. Offer half of them a reason to return, leave the other half as a comparison group, and measure repeat orders after 60 days.

## A problem I found in the data

One product, a paper craft bird, ranked fourth by revenue because of a single £168,470 order. The customer cancelled it 12 minutes later. My cleaning step removed the cancellation but kept the original sale.

Query 9 checks how common this is. It finds up to £644,330 of sales that were later cancelled in full, or 3.3% of clean revenue. With those sales removed, the loyal segment's share moves from 77.1% to 78.3% and the slipping segment's from 13.7% to 12.8%, so the main conclusion holds. The figures and chart on this page include those sales.

## How the data was cleaned

The raw file has 1,067,371 rows. The clean table has 1,003,214, after removing:

- exact duplicate rows
- cancellations, plus rows with a zero or negative quantity or price
- codes that aren't products, such as postage and bank charges

## Limits

- The data ends on 9 December 2011, so that month is incomplete.
- 243,007 raw rows have no customer ID, so they can't be used for segments or retention.
- Customers first seen in December 2009 may have bought before the data starts.

## Run it yourself

1. Download [Online Retail II](https://archive.ics.uci.edu/dataset/502/online+retail+ii) and combine its yearly sheets into one CSV.
2. Load it into BigQuery as `retail.raw_sales`, with the columns `invoice`, `stock_code`, `description`, `quantity`, `invoice_date`, `price`, `customer_id` and `country`.
3. Run [retail_queries.sql](retail_queries.sql) from top to bottom.

## Data credit

Chen, D. (2012). *Online Retail II* [Dataset]. UCI Machine Learning Repository. Licensed under CC BY 4.0.
