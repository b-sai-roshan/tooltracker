import express from 'express';
import { query, queryOne } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAdmin);

router.get('/', async (_req, res, next) => {
  try {
    const [
      customerCountRow,
      borrowedRow,
      pendingReturnsRow,
      todaysProfitRow,
      todaysRentals,
      todaysReturns,
      todaysPayments,
      recentCustomers,
      upcomingReturns,
      overdueItems,
      recentTransactions,
    ] = await Promise.all([
      queryOne('SELECT COUNT(*) AS total_customers FROM customers'),
      queryOne(
        `SELECT COALESCE(SUM(quantity), 0) AS items_currently_borrowed,
                COUNT(DISTINCT rental_id) AS active_rentals_count
         FROM rental_items
         WHERE return_status = 'NOT SUBMITTED'`
      ),
      queryOne(
        `SELECT COUNT(*) AS pending_return_records,
                COALESCE(SUM(ri.quantity), 0) AS pending_return_units,
                COUNT(CASE WHEN r.expected_return_date < CURDATE() THEN 1 END) AS overdue_count
         FROM rental_items ri
         INNER JOIN rentals r ON r.id = ri.rental_id
         WHERE ri.return_status = 'NOT SUBMITTED'`
      ),
      queryOne(
        `SELECT COALESCE(SUM(amount_paid), 0.00) AS todays_profit,
                COUNT(*) AS todays_payment_count
         FROM payments
         WHERE payment_date = CURDATE()`
      ),
      query(
        `SELECT r.id, r.rental_code, r.borrow_date, r.total_amount, r.rental_status,
                c.customer_code, c.full_name AS customer_name,
                r.created_at AS activity_time
         FROM rentals r
         INNER JOIN customers c ON c.id = r.customer_id
         WHERE r.borrow_date = CURDATE() OR DATE(r.created_at) = CURDATE()
         ORDER BY r.created_at DESC
         LIMIT 10`
      ),
      query(
        `SELECT ret.id, ret.actual_return_date, ret.return_timing, ret.late_fee_charged,
                ret.processed_at AS activity_time,
                r.rental_code, c.customer_code, c.full_name AS customer_name,
                i.name AS item_name, ri.quantity
         FROM returns ret
         INNER JOIN rental_items ri ON ri.id = ret.rental_item_id
         INNER JOIN rentals r ON r.id = ri.rental_id
         INNER JOIN customers c ON c.id = r.customer_id
         INNER JOIN items i ON i.id = ri.item_id
         WHERE ret.actual_return_date = CURDATE() OR DATE(ret.processed_at) = CURDATE()
         ORDER BY ret.processed_at DESC
         LIMIT 10`
      ),
      query(
        `SELECT p.id, p.payment_code, p.amount_paid, p.payment_date, p.payment_method,
                p.created_at AS activity_time,
                r.rental_code, c.customer_code, c.full_name AS customer_name
         FROM payments p
         INNER JOIN rentals r ON r.id = p.rental_id
         INNER JOIN customers c ON c.id = r.customer_id
         WHERE p.payment_date = CURDATE() OR DATE(p.created_at) = CURDATE()
         ORDER BY p.created_at DESC
         LIMIT 10`
      ),
      query(
        `SELECT id, customer_code, full_name, phone, email, profile_photo, registration_date,
                total_rentals, currently_borrowed_qty
         FROM v_customer_summary
         ORDER BY registration_date DESC, id DESC
         LIMIT 6`
      ),
      query(
        `SELECT rental_item_id, rental_id, rental_code, customer_id, customer_code, customer_name,
                customer_phone, item_name, quantity, expected_return_date,
                DATEDIFF(expected_return_date, CURDATE()) AS days_remaining,
                line_total
         FROM v_rental_items_detail
         WHERE return_status = 'NOT SUBMITTED'
           AND expected_return_date >= CURDATE()
         ORDER BY expected_return_date ASC, rental_item_id ASC
         LIMIT 8`
      ),
      query(
        `SELECT rental_item_id, rental_id, rental_code, customer_id, customer_code, customer_name,
                customer_phone, item_name, quantity, borrow_date, expected_return_date,
                current_overdue_days, line_total
         FROM v_rental_items_detail
         WHERE return_status = 'NOT SUBMITTED'
           AND expected_return_date < CURDATE()
         ORDER BY expected_return_date ASC, rental_item_id ASC
         LIMIT 10`
      ),
      query(
        `SELECT rental_id, rental_code, customer_id, customer_code, customer_name,
                borrow_date, expected_return_date, total_amount, amount_paid,
                outstanding_balance, payment_status, rental_status
         FROM v_rental_financial_summary
         ORDER BY rental_id DESC
         LIMIT 8`
      ),
    ]);

    const todaysActivities = [
      ...todaysRentals.map((r) => ({
        type: 'RENTAL_CREATED',
        id: `rent-${r.id}`,
        title: `New rental ${r.rental_code}`,
        subtitle: `${r.customer_name} (${r.customer_code})`,
        amount: r.total_amount,
        status: r.rental_status,
        activity_time: r.activity_time,
        rental_id: r.id,
      })),
      ...todaysReturns.map((ret) => ({
        type: 'ITEM_RETURNED',
        id: `ret-${ret.id}`,
        title: `Returned ${ret.quantity}× ${ret.item_name}`,
        subtitle: `${ret.customer_name} • ${ret.rental_code}`,
        amount: ret.late_fee_charged,
        status: ret.return_timing,
        activity_time: ret.activity_time,
      })),
      ...todaysPayments.map((p) => ({
        type: 'PAYMENT_RECEIVED',
        id: `pay-${p.id}`,
        title: `Payment ${p.payment_code} (${p.payment_method})`,
        subtitle: `${p.customer_name} • ${p.rental_code}`,
        amount: p.amount_paid,
        status: 'PAID',
        activity_time: p.activity_time,
      })),
    ].sort((a, b) => String(b.activity_time).localeCompare(String(a.activity_time)));

    res.json({
      summary: {
        total_customers: customerCountRow.total_customers,
        items_currently_borrowed: borrowedRow.items_currently_borrowed,
        active_rentals_count: borrowedRow.active_rentals_count,
        pending_returns: pendingReturnsRow.pending_return_units,
        pending_return_records: pendingReturnsRow.pending_return_records,
        overdue_items_count: pendingReturnsRow.overdue_count,
        todays_profit: todaysProfitRow.todays_profit,
        todays_payment_count: todaysProfitRow.todays_payment_count,
      },
      todays_activities: todaysActivities.slice(0, 12),
      recent_customers: recentCustomers,
      upcoming_returns: upcomingReturns,
      overdue_items: overdueItems,
      recent_transactions: recentTransactions,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
