import express from 'express';
import { query, queryOne, withTransaction } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { generatePaymentCode, generateRentalCode } from '../utils/idGenerator.js';
import {
  HttpError,
  calculateLineTotal,
  calculateRentalDays,
  isValidDateStr,
  roundMoney,
  todayDateStr,
} from '../utils/rentalMath.js';

const router = express.Router();
router.use(requireAdmin);

const VALID_PAYMENT_METHODS = new Set(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']);

async function getRentalDetailById(rentalId) {
  const rental = await queryOne(
    'SELECT * FROM v_rental_financial_summary WHERE rental_id = ?',
    [rentalId]
  );
  if (!rental) return null;

  const [items, payments] = await Promise.all([
    query(
      'SELECT * FROM v_rental_items_detail WHERE rental_id = ? ORDER BY rental_item_id ASC',
      [rentalId]
    ),
    query(
      'SELECT * FROM payments WHERE rental_id = ? ORDER BY payment_date DESC, id DESC',
      [rentalId]
    ),
  ]);

  return { ...rental, items, payments };
}

router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'ALL').toUpperCase();
    const paymentStatus = String(req.query.payment_status || 'ALL').toUpperCase();

    const conditions = [];
    const params = [];

    if (search) {
      const like = `%${search}%`;
      conditions.push('(v.rental_code LIKE ? OR v.customer_code LIKE ? OR v.customer_name LIKE ? OR v.customer_phone LIKE ?)');
      params.push(like, like, like, like);
    }

    if (status === 'OVERDUE') {
      conditions.push("EXISTS (SELECT 1 FROM rental_items ri WHERE ri.rental_id = v.rental_id AND ri.return_status = 'NOT SUBMITTED') AND v.expected_return_date < CURDATE()");
    } else if (['ACTIVE', 'PARTIAL_RETURN', 'COMPLETED'].includes(status)) {
      conditions.push('v.rental_status = ?');
      params.push(status);
    }

    if (['PAID', 'PARTIALLY PAID', 'UNPAID'].includes(paymentStatus)) {
      conditions.push('v.payment_status = ?');
      params.push(paymentStatus);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rentals = await query(
      `SELECT v.*,
              COALESCE(agg.item_lines, 0) AS item_lines,
              COALESCE(agg.total_units, 0) AS total_units,
              COALESCE(agg.pending_units, 0) AS pending_units,
              CASE
                WHEN COALESCE(agg.pending_units, 0) > 0 AND v.expected_return_date < CURDATE() THEN 1
                ELSE 0
              END AS is_overdue,
              CASE
                WHEN COALESCE(agg.pending_units, 0) > 0 AND v.expected_return_date < CURDATE()
                  THEN DATEDIFF(CURDATE(), v.expected_return_date)
                ELSE 0
              END AS overdue_days
       FROM v_rental_financial_summary v
       LEFT JOIN (
         SELECT rental_id,
                COUNT(*) AS item_lines,
                SUM(quantity) AS total_units,
                SUM(CASE WHEN return_status = 'NOT SUBMITTED' THEN quantity ELSE 0 END) AS pending_units
         FROM rental_items
         GROUP BY rental_id
       ) agg ON agg.rental_id = v.rental_id
       ${whereClause}
       ORDER BY v.rental_id DESC`,
      params
    );

    res.json({ rentals });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid rental ID.');
    }
    const rental = await getRentalDetailById(id);
    if (!rental) {
      throw new HttpError(404, 'Rental transaction not found.');
    }
    res.json({ rental });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const customerId = Number(req.body.customer_id);
    const borrowDate = String(req.body.borrow_date || '').trim();
    const expectedReturnDate = String(req.body.expected_return_date || '').trim();
    const notes = String(req.body.notes || '').trim() || null;
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    const initialPayment = req.body.initial_payment || null;

    if (!Number.isInteger(customerId) || customerId <= 0) {
      throw new HttpError(400, 'Please select a valid registered customer.');
    }
    if (rawItems.length === 0) {
      throw new HttpError(400, 'Please add at least one hardware item to this rental.');
    }

    const rentalDays = calculateRentalDays(borrowDate, expectedReturnDate);

    // Aggregate duplicate item IDs into a single line per item
    const itemQtyMap = new Map();
    for (const entry of rawItems) {
      const itemId = Number(entry?.item_id);
      const qty = Number(entry?.quantity);
      if (!Number.isInteger(itemId) || itemId <= 0) {
        throw new HttpError(400, 'Every rental line item must reference a valid item ID.');
      }
      if (!Number.isInteger(qty) || qty < 1) {
        throw new HttpError(400, 'Item quantity must be a whole number >= 1.');
      }
      itemQtyMap.set(itemId, (itemQtyMap.get(itemId) || 0) + qty);
    }

    const sortedItemIds = Array.from(itemQtyMap.keys()).sort((a, b) => a - b);

    const createdRentalId = await withTransaction(async (conn) => {
      const [custRows] = await conn.query(
        'SELECT id, customer_code, full_name FROM customers WHERE id = ? LIMIT 1',
        [customerId]
      );
      if (custRows.length === 0) {
        throw new HttpError(404, 'Selected customer was not found.');
      }

      let baseAmount = 0;
      const lockedLines = [];

      for (const itemId of sortedItemIds) {
        const requestedQty = itemQtyMap.get(itemId);
        const [itemRows] = await conn.query(
          'SELECT id, item_code, name, available_quantity, daily_rate, status FROM items WHERE id = ? FOR UPDATE',
          [itemId]
        );
        if (itemRows.length === 0) {
          throw new HttpError(404, `Hardware item #${itemId} not found.`);
        }
        const item = itemRows[0];
        if (item.status !== 'AVAILABLE') {
          throw new HttpError(400, `"${item.name}" is currently marked as ${item.status} and cannot be rented.`);
        }
        if (item.available_quantity < requestedQty) {
          throw new HttpError(
            400,
            `Insufficient stock for "${item.name}": requested ${requestedQty}, available ${item.available_quantity}.`
          );
        }

        const rate = roundMoney(item.daily_rate);
        const lineTotal = calculateLineTotal(rate, requestedQty, rentalDays);
        baseAmount = roundMoney(baseAmount + lineTotal);

        lockedLines.push({
          item,
          quantity: requestedQty,
          dailyRate: rate,
          lineTotal,
        });
      }

      let initPayAmount = 0;
      let initPayMethod = 'CASH';
      let initPayDate = todayDateStr();
      let initPayNotes = 'Initial payment recorded at rental checkout';

      if (initialPayment && Number(initialPayment.amount) > 0) {
        initPayAmount = roundMoney(initialPayment.amount);
        if (Number.isNaN(initPayAmount) || initPayAmount <= 0) {
          throw new HttpError(400, 'Initial payment amount must be greater than 0.');
        }
        if (initPayAmount > baseAmount) {
          throw new HttpError(
            400,
            `Initial payment (₹${initPayAmount.toFixed(2)}) cannot exceed total rental amount (₹${baseAmount.toFixed(2)}).`
          );
        }
        initPayMethod = String(initialPayment.payment_method || 'CASH').toUpperCase();
        if (!VALID_PAYMENT_METHODS.has(initPayMethod)) {
          throw new HttpError(400, 'Invalid payment method.');
        }
        if (initialPayment.payment_date) {
          if (!isValidDateStr(initialPayment.payment_date)) {
            throw new HttpError(400, 'Invalid payment date format.');
          }
          initPayDate = initialPayment.payment_date;
        }
        if (initialPayment.notes) {
          initPayNotes = String(initialPayment.notes).trim();
        }
      }

      const rentalCode = await generateRentalCode(conn, borrowDate);

      const [rentalResult] = await conn.query(
        `INSERT INTO rentals
          (rental_code, customer_id, borrow_date, expected_return_date, rental_days,
           base_amount, late_fee_amount, total_amount, rental_status, notes)
         VALUES (?, ?, ?, ?, ?, ?, 0.00, ?, 'ACTIVE', ?)`,
        [rentalCode, customerId, borrowDate, expectedReturnDate, rentalDays, baseAmount, baseAmount, notes]
      );
      const rentalId = rentalResult.insertId;

      for (const line of lockedLines) {
        await conn.query(
          `INSERT INTO rental_items
            (rental_id, item_id, quantity, daily_rate_at_booking, rental_days, line_total, return_status)
           VALUES (?, ?, ?, ?, ?, ?, 'NOT SUBMITTED')`,
          [rentalId, line.item.id, line.quantity, line.dailyRate, rentalDays, line.lineTotal]
        );

        const newAvailable = line.item.available_quantity - line.quantity;
        const newStatus = newAvailable === 0 ? 'OUT_OF_STOCK' : 'AVAILABLE';

        await conn.query(
          'UPDATE items SET available_quantity = ?, status = ? WHERE id = ?',
          [newAvailable, newStatus, line.item.id]
        );
      }

      if (initPayAmount > 0) {
        const paymentCode = await generatePaymentCode(conn, initPayDate);
        await conn.query(
          `INSERT INTO payments (payment_code, rental_id, amount_paid, payment_date, payment_method, notes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [paymentCode, rentalId, initPayAmount, initPayDate, initPayMethod, initPayNotes]
        );
      }

      return rentalId;
    });

    const createdRental = await getRentalDetailById(createdRentalId);
    res.status(201).json({
      message: 'Rental transaction created and inventory updated successfully.',
      rental: createdRental,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
