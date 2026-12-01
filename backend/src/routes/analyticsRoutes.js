import express from 'express';
import { query, queryOne } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAdmin);

router.get('/', async (_req, res, next) => {
  try {
    const [
      revenueStats,
      rentalsToday,
      pendingStats,
      overdueStats,
      dailyRevenue,
      monthlyRevenue,
      mostRentedEquipment,
      mostProfitableEquipment,
      categoryBreakdown,
      paymentStatusBreakdown,
      returnTimingBreakdown,
    ] = await Promise.all([
      queryOne(
        `SELECT
           COALESCE(SUM(CASE WHEN payment_date = CURDATE() THEN amount_paid ELSE 0 END), 0.00) AS todays_revenue,
           COALESCE(SUM(CASE WHEN YEAR(payment_date) = YEAR(CURDATE()) AND MONTH(payment_date) = MONTH(CURDATE()) THEN amount_paid ELSE 0 END), 0.00) AS month_revenue,
           COALESCE(SUM(CASE WHEN YEAR(payment_date) = YEAR(CURDATE()) THEN amount_paid ELSE 0 END), 0.00) AS year_revenue,
           COALESCE(SUM(amount_paid), 0.00) AS all_time_revenue
         FROM payments`
      ),
      queryOne(
        `SELECT COUNT(*) AS rentals_today
         FROM rentals
         WHERE borrow_date = CURDATE()`
      ),
      queryOne(
        `SELECT
           COALESCE(SUM(outstanding_balance), 0.00) AS pending_payments,
           COUNT(CASE WHEN outstanding_balance > 0 THEN 1 END) AS unpaid_rental_count
         FROM v_rental_financial_summary`
      ),
      queryOne(
        `SELECT
           COUNT(DISTINCT ri.rental_id) AS overdue_rentals_count,
           COUNT(*) AS overdue_item_lines,
           COALESCE(SUM(ri.quantity), 0) AS overdue_units
         FROM rental_items ri
         INNER JOIN rentals r ON r.id = ri.rental_id
         WHERE ri.return_status = 'NOT SUBMITTED'
           AND r.expected_return_date < CURDATE()`
      ),
      query(
        `SELECT
           payment_date AS date,
           SUM(amount_paid) AS revenue,
           COUNT(*) AS payment_count
         FROM payments
         WHERE payment_date >= DATE_SUB(CURDATE(), INTERVAL 29 DAY)
         GROUP BY payment_date
         ORDER BY payment_date ASC`
      ),
      query(
        `SELECT
           DATE_FORMAT(payment_date, '%Y-%m') AS month_key,
           DATE_FORMAT(payment_date, '%b %Y') AS month_label,
           SUM(amount_paid) AS revenue,
           COUNT(*) AS payment_count
         FROM payments
         WHERE YEAR(payment_date) = YEAR(CURDATE())
         GROUP BY DATE_FORMAT(payment_date, '%Y-%m'), DATE_FORMAT(payment_date, '%b %Y')
         ORDER BY month_key ASC`
      ),
      query(
        `SELECT
           i.id, i.item_code, i.name, c.name AS category_name,
           COUNT(DISTINCT ri.rental_id) AS rental_count,
           COALESCE(SUM(ri.quantity), 0) AS total_units_rented,
           COALESCE(SUM(ri.line_total), 0.00) AS gross_billed_revenue
         FROM items i
         INNER JOIN categories c ON c.id = i.category_id
         LEFT JOIN rental_items ri ON ri.item_id = i.id
         GROUP BY i.id, i.item_code, i.name, c.name
         ORDER BY total_units_rented DESC, rental_count DESC
         LIMIT 8`
      ),
      query(
        `SELECT
           i.id, i.item_code, i.name, c.name AS category_name,
           COALESCE(SUM(ri.line_total), 0.00) AS gross_billed_revenue,
           COALESCE(SUM(
             CASE
               WHEN v.total_amount > 0 THEN ri.line_total * (v.amount_paid / v.total_amount)
               ELSE 0
             END
           ), 0.00) AS realized_revenue,
           COALESCE(SUM(ri.quantity), 0) AS total_units_rented
         FROM items i
         INNER JOIN categories c ON c.id = i.category_id
         LEFT JOIN rental_items ri ON ri.item_id = i.id
         LEFT JOIN v_rental_financial_summary v ON v.rental_id = ri.rental_id
         GROUP BY i.id, i.item_code, i.name, c.name
         ORDER BY gross_billed_revenue DESC, total_units_rented DESC
         LIMIT 8`
      ),
      query(
        `SELECT
           c.id, c.name AS category_name,
           COALESCE(SUM(ri.quantity), 0) AS units_rented,
           COALESCE(SUM(ri.line_total), 0.00) AS gross_revenue
         FROM categories c
         LEFT JOIN items i ON i.category_id = c.id
         LEFT JOIN rental_items ri ON ri.item_id = i.id
         GROUP BY c.id, c.name
         ORDER BY gross_revenue DESC`
      ),
      query(
        `SELECT
           payment_status,
           COUNT(*) AS rental_count,
           COALESCE(SUM(total_amount), 0.00) AS total_amount,
           COALESCE(SUM(amount_paid), 0.00) AS amount_paid,
           COALESCE(SUM(outstanding_balance), 0.00) AS outstanding_balance
         FROM v_rental_financial_summary
         GROUP BY payment_status`
      ),
      query(
        `SELECT
           return_timing,
           COUNT(*) AS return_count,
           COALESCE(SUM(late_fee_charged), 0.00) AS total_late_fees
         FROM returns
         GROUP BY return_timing`
      ),
    ]);

    res.json({
      kpis: {
        todays_revenue: revenueStats.todays_revenue,
        month_revenue: revenueStats.month_revenue,
        year_revenue: revenueStats.year_revenue,
        all_time_revenue: revenueStats.all_time_revenue,
        rentals_today: rentalsToday.rentals_today,
        pending_payments: pendingStats.pending_payments,
        unpaid_rental_count: pendingStats.unpaid_rental_count,
        overdue_rentals_count: overdueStats.overdue_rentals_count,
        overdue_item_lines: overdueStats.overdue_item_lines,
        overdue_units: overdueStats.overdue_units,
      },
      daily_revenue: dailyRevenue,
      monthly_revenue: monthlyRevenue,
      most_rented_equipment: mostRentedEquipment,
      most_profitable_equipment: mostProfitableEquipment,
      category_breakdown: categoryBreakdown,
      payment_status_breakdown: paymentStatusBreakdown,
      return_timing_breakdown: returnTimingBreakdown,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
