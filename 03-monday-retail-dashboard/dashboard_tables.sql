-- Project 3: What should a retail manager look at every Monday?
-- Builds two small tables for the dashboard from the project 1 tables.
-- Dialect: BigQuery Standard SQL. Needs retail.raw_sales and retail.clean_sales.

-- 1. NET SALES. Takes out sales the customer later cancelled in full,
--    the problem found in project 1 (one cancelled order was worth 168,470 pounds).
CREATE OR REPLACE TABLE retail.net_sales AS
SELECT s.*
FROM retail.clean_sales AS s
WHERE NOT EXISTS (
  SELECT 1
  FROM retail.raw_sales AS c
  WHERE STARTS_WITH(c.invoice, 'C')
    AND c.customer_id = s.customer_id
    AND c.stock_code = s.stock_code
    AND c.price = s.price
    AND -c.quantity = s.quantity
    AND c.invoice_date >= s.invoice_date
);

-- 2. ORDERS. One row per order, marked as a new or returning customer.
--    Save this result to Google Sheets as: retail_orders
WITH orders AS (
  SELECT
    invoice,
    MIN(DATE(invoice_date)) AS order_date,
    MIN(invoice_date) AS order_time,
    MIN(country) AS country,
    MIN(customer_id) AS customer_id,
    SUM(quantity) AS items,
    ROUND(SUM(revenue), 2) AS revenue
  FROM retail.net_sales
  GROUP BY invoice
)
SELECT
  invoice,
  order_date,
  DATE_TRUNC(order_date, ISOWEEK) AS week_start,
  country,
  CASE
    WHEN customer_id IS NULL THEN 'Not recorded'
    WHEN ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_time, invoice) = 1 THEN 'New'
    ELSE 'Returning'
  END AS customer_type,
  items,
  revenue
FROM orders
ORDER BY order_date, invoice;

-- 3. CUSTOMERS. One row per known customer, with the project 1 segments.
--    Measured at the end of Sunday 4 December 2011, the last full week in the data.
--    Save this result to Google Sheets as: retail_customers
WITH customer AS (
  SELECT
    customer_id,
    MIN(country) AS country,
    MAX(DATE(invoice_date)) AS last_order,
    DATE_DIFF(DATE '2011-12-05', MAX(DATE(invoice_date)), DAY) AS days_since_order,
    COUNT(DISTINCT invoice) AS orders,
    ROUND(SUM(revenue), 2) AS revenue
  FROM retail.net_sales
  WHERE customer_id IS NOT NULL
    AND DATE(invoice_date) <= DATE '2011-12-04'
  GROUP BY customer_id
),
scored AS (
  SELECT
    *,
    NTILE(4) OVER (ORDER BY days_since_order DESC, customer_id) AS r_score,
    NTILE(4) OVER (ORDER BY orders, revenue, customer_id) AS f_score
  FROM customer
)
SELECT
  customer_id,
  country,
  last_order,
  days_since_order,
  orders,
  revenue,
  CASE
    WHEN r_score >= 3 AND f_score >= 3 THEN 'Loyal and active'
    WHEN r_score <= 2 AND f_score >= 3 THEN 'Valuable but slipping'
    WHEN r_score >= 3 AND f_score <= 2 THEN 'New or occasional'
    ELSE 'Lapsed'
  END AS segment
FROM scored
ORDER BY revenue DESC;
