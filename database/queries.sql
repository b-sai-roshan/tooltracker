-- ============================================================================
-- TOOLTRACK: Sample SQL Queries Demonstrating DBMS Concepts
-- Covers: JOIN, GROUP BY, ORDER BY, Aggregates, Subqueries, Views, Date Filters,
--         and ACID Transactions
-- ============================================================================

USE tooltrack;

-- 1. INNER JOIN & Multi-Table Lookup: Retrieve active unreturned items with customer details
SELECT
  r.rental_code,
  c.customer_code,
  c.full_name AS customer_name,
  i.item_code,
  i.name AS item_name,
  ri.quantity,
  ri.daily_rate_at_booking,
  ri.line_total,
  r.borrow_date,
  r.expected_return_date,
  DATEDIFF(CURDATE(), r.expected_return_date) AS days_overdue
FROM rental_items ri
INNER JOIN rentals r ON r.id = ri.rental_id
INNER JOIN customers c ON c.id = r.customer_id
INNER JOIN items i ON i.id = ri.item_id
WHERE ri.return_status = 'NOT SUBMITTED'
ORDER BY r.expected_return_date ASC;

-- 2. Aggregate Functions & Date Filtering: Today's received profit (excludes unpaid rentals)
SELECT
  CURDATE() AS report_date,
  COUNT(*) AS payment_count,
  COALESCE(SUM(amount_paid), 0.00) AS todays_received_profit
FROM payments
WHERE payment_date = CURDATE();

-- 3. Monthly & Yearly Revenue Summary using DATE functions & GROUP BY
SELECT
  DATE_FORMAT(payment_date, '%Y-%m') AS billing_month,
  COUNT(*) AS total_payments,
  SUM(amount_paid) AS total_revenue
FROM payments
WHERE YEAR(payment_date) = YEAR(CURDATE())
GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
ORDER BY billing_month ASC;

-- 4. Most Frequently Rented & Most Profitable Equipment (GROUP BY + JOIN + ORDER BY)
SELECT
  i.item_code,
  i.name AS item_name,
  cat.name AS category_name,
  COUNT(DISTINCT ri.rental_id) AS rental_transactions,
  COALESCE(SUM(ri.quantity), 0) AS total_units_rented,
  COALESCE(SUM(ri.line_total), 0.00) AS gross_billed_revenue
FROM items i
INNER JOIN categories cat ON cat.id = i.category_id
LEFT JOIN rental_items ri ON ri.item_id = i.id
GROUP BY i.id, i.item_code, i.name, cat.name
ORDER BY total_units_rented DESC, gross_billed_revenue DESC;

-- 5. Subquery + HAVING: Customers with outstanding unpaid balances
SELECT
  c.customer_code,
  c.full_name,
  c.phone,
  SUM(v.total_amount) AS total_billed,
  SUM(v.amount_paid) AS total_paid,
  SUM(v.outstanding_balance) AS outstanding_balance
FROM customers c
INNER JOIN v_rental_financial_summary v ON v.customer_id = c.id
GROUP BY c.id, c.customer_code, c.full_name, c.phone
HAVING SUM(v.outstanding_balance) > 0
ORDER BY outstanding_balance DESC;

-- 6. Correlated Subquery: Items currently rented at above-average daily rate
SELECT
  i.item_code,
  i.name,
  i.daily_rate,
  i.available_quantity,
  i.total_quantity
FROM items i
WHERE i.daily_rate > (SELECT AVG(daily_rate) FROM items)
ORDER BY i.daily_rate DESC;

-- 7. Overdue Rental Items Detection (Date comparison + JOIN)
SELECT
  r.rental_code,
  c.customer_code,
  c.full_name AS customer_name,
  c.phone,
  i.name AS item_name,
  ri.quantity,
  r.expected_return_date,
  DATEDIFF(CURDATE(), r.expected_return_date) AS overdue_days
FROM rental_items ri
INNER JOIN rentals r ON r.id = ri.rental_id
INNER JOIN customers c ON c.id = r.customer_id
INNER JOIN items i ON i.id = ri.item_id
WHERE ri.return_status = 'NOT SUBMITTED'
  AND r.expected_return_date < CURDATE()
ORDER BY overdue_days DESC;

-- 8. Return Timing Distribution (EARLY vs ON_TIME vs OVERDUE)
SELECT
  return_timing,
  COUNT(*) AS return_count,
  COALESCE(SUM(late_fee_charged), 0.00) AS total_late_fees
FROM returns
GROUP BY return_timing
ORDER BY return_count DESC;

-- 9. Inspect Referential Integrity Constraints from INFORMATION_SCHEMA
SELECT
  TABLE_NAME,
  CONSTRAINT_NAME,
  REFERENCED_TABLE_NAME,
  REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'tooltrack'
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;
