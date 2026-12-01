import express from 'express';
import { query, queryOne, withTransaction } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  HttpError,
  calculateReturnMetrics,
  diffDaysUTC,
  isValidDateStr,
  roundMoney,
  todayDateStr,
} from '../utils/rentalMath.js';

const router = express.Router();
router.use(requireAdmin);

router.get('/', async (req, res, next) => {
  try {
    const status = String(req.query.status || 'ALL').toUpperCase();
    const search = String(req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (status === 'NOT SUBMITTED' || status === 'PENDING') {
      conditions.push("return_status = 'NOT SUBMITTED'");
    } else if (status === 'SUBMITTED') {
      conditions.push("return_status = 'SUBMITTED'");
    } else if (status === 'OVERDUE') {
      conditions.push("return_status = 'NOT SUBMITTED' AND expected_return_date < CURDATE()");
    }

    if (search) {
      const like = `%${search}%`;
      conditions.push('(rental_code LIKE ? OR customer_code LIKE ? OR customer_name LIKE ? OR item_name LIKE ?)');
      params.push(like, like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [items, settings] = await Promise.all([
      query(
        `SELECT * FROM v_rental_items_detail
         ${whereClause}
         ORDER BY
           CASE WHEN return_status = 'NOT SUBMITTED' THEN 0 ELSE 1 END ASC,
           is_overdue DESC,
           expected_return_date ASC,
           rental_item_id DESC`,
        params
      ),
      queryOne('SELECT late_fee_enabled, late_fee_mode, late_fee_rate, currency_symbol FROM shop_settings WHERE id = 1'),
    ]);

    const today = todayDateStr();
    const enriched = items.map((row) => {
      if (row.return_status === 'NOT SUBMITTED') {
        const preview = calculateReturnMetrics({
          expectedReturnDate: row.expected_return_date,
          actualReturnDate: today,
          dailyRateAtBooking: row.daily_rate_at_booking,
          quantity: row.quantity,
          settings,
        });
        return { ...row, estimated_today_late_fee: preview.lateFeeCharged };
      }
      return { ...row, estimated_today_late_fee: row.late_fee_charged };
    });

    res.json({ rental_items: enriched, settings });
  } catch (err) {
    next(err);
  }
});

router.get('/:rentalItemId/preview', async (req, res, next) => {
  try {
    const rentalItemId = Number(req.params.rentalItemId);
    const actualReturnDate = String(req.query.actual_return_date || todayDateStr());
    if (!Number.isInteger(rentalItemId) || rentalItemId <= 0) {
      throw new HttpError(400, 'Invalid rental item ID.');
    }
    const row = await queryOne(
      'SELECT * FROM v_rental_items_detail WHERE rental_item_id = ?',
      [rentalItemId]
    );
    if (!row) {
      throw new HttpError(404, 'Rented item record not found.');
    }
    if (!isValidDateStr(actualReturnDate)) {
      throw new HttpError(400, 'Invalid return date format.');
    }
    if (diffDaysUTC(row.borrow_date, actualReturnDate) < 0) {
      throw new HttpError(400, 'Actual return date cannot be earlier than borrowing date.');
    }
    const settings = await queryOne('SELECT * FROM shop_settings WHERE id = 1');
    const preview = calculateReturnMetrics({
      expectedReturnDate: row.expected_return_date,
      actualReturnDate,
      dailyRateAtBooking: row.daily_rate_at_booking,
      quantity: row.quantity,
      settings,
    });
    res.json({ item: row, preview, settings });
  } catch (err) {
    next(err);
  }
});

router.post('/:rentalItemId/submit', async (req, res, next) => {
  try {
    const rentalItemId = Number(req.params.rentalItemId);
    const actualReturnDate = String(req.body.actual_return_date || todayDateStr()).trim();
    const conditionNotes = String(req.body.condition_notes || '').trim() || null;

    if (!Number.isInteger(rentalItemId) || rentalItemId <= 0) {
      throw new HttpError(400, 'Invalid rental item ID.');
    }
    if (!isValidDateStr(actualReturnDate)) {
      throw new HttpError(400, 'Invalid actual return date (expected YYYY-MM-DD).');
    }

    const result = await withTransaction(async (conn) => {
      const [riRows] = await conn.query(
        `SELECT ri.*, r.borrow_date, r.expected_return_date, r.base_amount
         FROM rental_items ri
         INNER JOIN rentals r ON r.id = ri.rental_id
         WHERE ri.id = ?
         FOR UPDATE`,
        [rentalItemId]
      );
      if (riRows.length === 0) {
        throw new HttpError(404, 'Rented item record not found.');
      }
      const ri = riRows[0];

      if (ri.return_status === 'SUBMITTED') {
        throw new HttpError(409, 'This item has already been marked as SUBMITTED and cannot be returned twice.');
      }

      if (diffDaysUTC(ri.borrow_date, actualReturnDate) < 0) {
        throw new HttpError(
          400,
          `Actual return date (${actualReturnDate}) cannot be earlier than borrowing date (${ri.borrow_date}).`
        );
      }

      const [settingsRows] = await conn.query('SELECT * FROM shop_settings WHERE id = 1');
      const settings = settingsRows[0];

      const { daysDifference, returnTiming, lateFeeCharged } = calculateReturnMetrics({
        expectedReturnDate: ri.expected_return_date,
        actualReturnDate,
        dailyRateAtBooking: ri.daily_rate_at_booking,
        quantity: ri.quantity,
        settings,
      });

      await conn.query(
        `INSERT INTO returns
          (rental_item_id, actual_return_date, return_timing, days_difference, late_fee_charged, condition_notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [rentalItemId, actualReturnDate, returnTiming, daysDifference, lateFeeCharged, conditionNotes]
      );

      await conn.query(
        "UPDATE rental_items SET return_status = 'SUBMITTED' WHERE id = ?",
        [rentalItemId]
      );

      // Restore available inventory safely
      const [itemRows] = await conn.query(
        'SELECT id, total_quantity, available_quantity, status FROM items WHERE id = ? FOR UPDATE',
        [ri.item_id]
      );
      const item = itemRows[0];
      const restoredAvail = Math.min(item.total_quantity, item.available_quantity + ri.quantity);
      const restoredStatus =
        item.status === 'OUT_OF_STOCK' && restoredAvail > 0 ? 'AVAILABLE' : item.status;

      await conn.query(
        'UPDATE items SET available_quantity = ?, status = ? WHERE id = ?',
        [restoredAvail, restoredStatus, item.id]
      );

      // Recompute parent rental totals and status
      const [lateAgg] = await conn.query(
        `SELECT COALESCE(SUM(ret.late_fee_charged), 0.00) AS total_late_fee
         FROM rental_items ri2
         LEFT JOIN returns ret ON ret.rental_item_id = ri2.id
         WHERE ri2.rental_id = ?`,
        [ri.rental_id]
      );
      const [pendingAgg] = await conn.query(
        `SELECT COUNT(*) AS remaining
         FROM rental_items
         WHERE rental_id = ? AND return_status = 'NOT SUBMITTED'`,
        [ri.rental_id]
      );

      const newLateFeeTotal = roundMoney(lateAgg[0].total_late_fee);
      const newGrandTotal = roundMoney(Number(ri.base_amount) + newLateFeeTotal);
      const newRentalStatus = Number(pendingAgg[0].remaining) === 0 ? 'COMPLETED' : 'PARTIAL_RETURN';

      await conn.query(
        `UPDATE rentals
         SET late_fee_amount = ?, total_amount = ?, rental_status = ?
         WHERE id = ?`,
        [newLateFeeTotal, newGrandTotal, newRentalStatus, ri.rental_id]
      );

      const [updatedRows] = await conn.query(
        'SELECT * FROM v_rental_items_detail WHERE rental_item_id = ?',
        [rentalItemId]
      );
      return updatedRows[0];
    });

    res.json({
      message: `Item marked as SUBMITTED (${result.return_timing}). Inventory stock restored.`,
      rental_item: result,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
