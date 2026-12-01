import express from 'express';
import { query, queryOne, withTransaction } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { generatePaymentCode } from '../utils/idGenerator.js';
import { HttpError, isValidDateStr, roundMoney, todayDateStr } from '../utils/rentalMath.js';

const router = express.Router();
router.use(requireAdmin);

const VALID_METHODS = new Set(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']);

router.get('/', async (req, res, next) => {
  try {
    const status = String(req.query.status || 'ALL').toUpperCase();
    const search = String(req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (['PAID', 'PARTIALLY PAID', 'UNPAID'].includes(status)) {
      conditions.push('payment_status = ?');
      params.push(status);
    }
    if (search) {
      const like = `%${search}%`;
      conditions.push('(rental_code LIKE ? OR customer_code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)');
      params.push(like, like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rentals, ledger, totals] = await Promise.all([
      query(
        `SELECT * FROM v_rental_financial_summary
         ${whereClause}
         ORDER BY
           CASE payment_status
             WHEN 'UNPAID' THEN 0
             WHEN 'PARTIALLY PAID' THEN 1
             ELSE 2
           END ASC,
           rental_id DESC`,
        params
      ),
      query(
        `SELECT p.*, r.rental_code, c.customer_code, c.full_name AS customer_name
         FROM payments p
         INNER JOIN rentals r ON r.id = p.rental_id
         INNER JOIN customers c ON c.id = r.customer_id
         ORDER BY p.payment_date DESC, p.id DESC
         LIMIT 50`
      ),
      queryOne(
        `SELECT
           COALESCE(SUM(total_amount), 0.00) AS total_billed,
           COALESCE(SUM(amount_paid), 0.00) AS total_received,
           COALESCE(SUM(outstanding_balance), 0.00) AS total_outstanding
         FROM v_rental_financial_summary`
      ),
    ]);

    res.json({ rentals, ledger, totals });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const rentalId = Number(req.body.rental_id);
    const amountPaid = roundMoney(req.body.amount_paid);
    const paymentDate = String(req.body.payment_date || todayDateStr()).trim();
    const paymentMethod = String(req.body.payment_method || 'CASH').toUpperCase();
    const notes = String(req.body.notes || '').trim() || null;

    if (!Number.isInteger(rentalId) || rentalId <= 0) {
      throw new HttpError(400, 'Please select a valid rental transaction.');
    }
    if (Number.isNaN(amountPaid) || amountPaid <= 0) {
      throw new HttpError(400, 'Payment amount must be greater than 0.');
    }
    if (!isValidDateStr(paymentDate)) {
      throw new HttpError(400, 'Invalid payment date format (expected YYYY-MM-DD).');
    }
    if (!VALID_METHODS.has(paymentMethod)) {
      throw new HttpError(400, 'Invalid payment method.');
    }

    const result = await withTransaction(async (conn) => {
      const [rentalRows] = await conn.query(
        'SELECT id, rental_code, total_amount FROM rentals WHERE id = ? FOR UPDATE',
        [rentalId]
      );
      if (rentalRows.length === 0) {
        throw new HttpError(404, 'Rental transaction not found.');
      }
      const rental = rentalRows[0];

      const [paidRows] = await conn.query(
        'SELECT COALESCE(SUM(amount_paid), 0.00) AS paid_so_far FROM payments WHERE rental_id = ?',
        [rentalId]
      );
      const paidSoFar = roundMoney(paidRows[0].paid_so_far);
      const outstanding = roundMoney(Number(rental.total_amount) - paidSoFar);

      if (outstanding <= 0) {
        throw new HttpError(400, `Rental ${rental.rental_code} is already fully PAID.`);
      }
      if (amountPaid > outstanding) {
        throw new HttpError(
          400,
          `Payment amount (₹${amountPaid.toFixed(2)}) exceeds remaining balance (₹${outstanding.toFixed(2)}).`
        );
      }

      const paymentCode = await generatePaymentCode(conn, paymentDate);
      const [insertRes] = await conn.query(
        `INSERT INTO payments (payment_code, rental_id, amount_paid, payment_date, payment_method, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [paymentCode, rentalId, amountPaid, paymentDate, paymentMethod, notes]
      );

      const [paymentRows] = await conn.query('SELECT * FROM payments WHERE id = ?', [insertRes.insertId]);
      const [summaryRows] = await conn.query(
        'SELECT * FROM v_rental_financial_summary WHERE rental_id = ?',
        [rentalId]
      );

      return {
        payment: paymentRows[0],
        rental_summary: summaryRows[0],
      };
    });

    res.status(201).json({
      message: `Payment ${result.payment.payment_code} recorded successfully.`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
