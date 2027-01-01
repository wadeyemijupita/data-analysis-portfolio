-- Project 1: Which customers keep a UK online retailer growing?
-- Data: Online Retail II, UCI Machine Learning Repository (CC BY 4.0), Chen, D. (2012)
-- Dialect: BigQuery Standard SQL. Dataset name: retail. Raw table: retail.raw_sales

-- 1. PROFILE THE RAW DATA. Always count problems before fixing them.
SELECT
  COUNT(*) AS total_rows,
  COUNTIF(customer_id IS NULL) AS rows_without_customer,
  COUNTIF(STARTS_WITH(invoice, 'C')) AS cancellation_rows,
  COUNTIF(price <= 0) AS zero_or_negative_price,
  MIN(invoice_date) AS first_sale,
  MAX(invoice_date) AS last_sale
FROM retail.raw_sales;

-- 2. BUILD A CLEAN TABLE.
-- Removes exact duplicate rows, cancellations, bad quantities and prices,
-- and codes that are not products (postage, bank charges, manual adjustments).
CREATE OR REPLACE TABLE retail.clean_sales AS
SELECT DISTINCT
  invoice,
  stock_code,
  description,
  quantity,
  invoice_date,
  price,
  customer_id,
  country,
  quantity * price AS revenue
FROM retail.raw_sales
WHERE NOT STARTS_WITH(invoice, 'C')
  AND quantity > 0
  AND price > 0
  AND REGEXP_CONTAINS(stock_code, r'^[0-9]{5}');

-- 3. MONTHLY REVENUE AND GROWTH. Skills: CTE, LAG window function.
WITH monthly AS (
  SELECT
    DATE_TRUNC(DATE(invoice_date), MONTH) AS month,
    SUM(revenue) AS revenue,
    COUNT(DISTINCT invoice) AS orders
  FROM retail.clean_sales
  GROUP BY month
)
SELECT
  month,
  ROUND(revenue, 0) AS revenue,
  orders,
  ROUND(100 * (revenue / LAG(revenue) OVER (ORDER BY month) - 1), 1) AS growth_pct
FROM monthly
ORDER BY month;

-- 4. RFM SEGMENTS. Scores each customer on recency, frequency and money spent.
-- Skills: NTILE, CASE, chained CTEs.
WITH customer AS (
  SELECT
    customer_id,
    DATE_DIFF(DATE '2011-12-10', MAX(DATE(invoice_date)), DAY) AS days_since_order,
    COUNT(DISTINCT invoice) AS orders,
    SUM(revenue) AS revenue
  FROM retail.clean_sales
  WHERE customer_id IS NOT NULL
  GROUP BY customer_id
),
scored AS (
  SELECT
    *,
    NTILE(4) OVER (ORDER BY days_since_order DESC, customer_id) AS r_score,
    NTILE(4) OVER (ORDER BY orders, revenue, customer_id) AS f_score
  FROM customer
),
segmented AS (
  SELECT
    *,
    CASE
      WHEN r_score >= 3 AND f_score >= 3 THEN 'Loyal and active'
      WHEN r_score <= 2 AND f_score >= 3 THEN 'Valuable but slipping'
      WHEN r_score >= 3 AND f_score <= 2 THEN 'New or occasional'
      ELSE 'Lapsed'
    END AS segment
  FROM scored
)
SELECT
  segment,
  COUNT(*) AS customers,
  ROUND(SUM(revenue), 0) AS revenue,
  ROUND(100 * SUM(revenue) / SUM(SUM(revenue)) OVER (), 1) AS revenue_share_pct,
  ROUND(AVG(days_since_order), 0) AS avg_days_since_order
FROM segmented
GROUP BY segment
ORDER BY revenue DESC;

-- 5. COHORT RETENTION. Of the customers first seen in each month, how many
-- bought again 1, 3 and 6 months later? Skills: self-built cohorts, joins, DATE_DIFF.
WITH first_order AS (
  SELECT customer_id, DATE_TRUNC(MIN(DATE(invoice_date)), MONTH) AS cohort_month
  FROM retail.clean_sales
  WHERE customer_id IS NOT NULL
  GROUP BY customer_id
),
activity AS (
  SELECT DISTINCT
    s.customer_id,
    f.cohort_month,
    DATE_DIFF(DATE_TRUNC(DATE(s.invoice_date), MONTH), f.cohort_month, MONTH) AS month_no
  FROM retail.clean_sales AS s
  JOIN first_order AS f ON s.customer_id = f.customer_id
)
SELECT
  cohort_month,
  COUNT(DISTINCT customer_id) AS customers,
  ROUND(100 * COUNT(DISTINCT IF(month_no = 1, customer_id, NULL)) / COUNT(DISTINCT customer_id), 1) AS month_1_pct,
  ROUND(100 * COUNT(DISTINCT IF(month_no = 3, customer_id, NULL)) / COUNT(DISTINCT customer_id), 1) AS month_3_pct,
  ROUND(100 * COUNT(DISTINCT IF(month_no = 6, customer_id, NULL)) / COUNT(DISTINCT customer_id), 1) AS month_6_pct
FROM activity
WHERE cohort_month <= DATE '2011-05-01'
GROUP BY cohort_month
ORDER BY cohort_month;

-- 6. TOP FIVE PRODUCTS BY REVENUE.
SELECT
  stock_code,
  MAX(description) AS product,
  ROUND(SUM(revenue), 0) AS revenue
FROM retail.clean_sales
GROUP BY stock_code
ORDER BY revenue DESC
LIMIT 5;

-- 7. REVENUE SHARE OF THE TOP 10% OF CUSTOMERS.
WITH customer AS (
  SELECT customer_id, SUM(revenue) AS revenue
  FROM retail.clean_sales
  WHERE customer_id IS NOT NULL
  GROUP BY customer_id
),
ranked AS (
  SELECT revenue, NTILE(10) OVER (ORDER BY revenue DESC) AS decile
  FROM customer
)
SELECT ROUND(100 * SUM(IF(decile = 1, revenue, 0)) / SUM(revenue), 1) AS top_10_pct_share
FROM ranked;

-- 8. SHARE OF INVOICES THAT ARE CANCELLATIONS.
SELECT
  ROUND(100 * COUNT(DISTINCT IF(STARTS_WITH(invoice, 'C'), invoice, NULL))
    / COUNT(DISTINCT invoice), 1) AS cancelled_invoice_pct
FROM retail.raw_sales;

-- 9. DATA CHECK: HOW MUCH "REVENUE" WAS LATER CANCELLED IN FULL?
-- Query 2 removes cancellation rows but keeps the original sales. This finds sales
-- with a later cancellation for the same customer, product, price and quantity.
-- One cancellation can match several identical sales, so treat it as an upper estimate.
WITH cancelled AS (
  SELECT customer_id, stock_code, price, -quantity AS cancelled_qty, MAX(invoice_date) AS cancelled_at
  FROM retail.raw_sales
  WHERE STARTS_WITH(invoice, 'C') AND customer_id IS NOT NULL
  GROUP BY customer_id, stock_code, price, cancelled_qty
)
SELECT
  COUNT(*) AS cancelled_sales,
  ROUND(SUM(s.revenue), 0) AS cancelled_revenue,
  ROUND(100 * SUM(s.revenue) / (SELECT SUM(revenue) FROM retail.clean_sales), 1) AS pct_of_revenue,
  ROUND(MAX(s.revenue), 0) AS largest_cancelled_sale
FROM retail.clean_sales AS s
JOIN cancelled AS c
  ON s.customer_id = c.customer_id
  AND s.stock_code = c.stock_code
  AND s.price = c.price
  AND s.quantity = c.cancelled_qty
  AND s.invoice_date <= c.cancelled_at;
