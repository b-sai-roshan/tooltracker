import express from 'express';
import { pool, query, withTransaction } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { uploadItemPhoto } from '../middleware/upload.js';
import { generateItemCode } from '../utils/idGenerator.js';
import { HttpError, roundMoney } from '../utils/rentalMath.js';

const router = express.Router();
router.use(requireAdmin);

const VALID_STATUSES = new Set(['AVAILABLE', 'OUT_OF_STOCK', 'MAINTENANCE', 'RETIRED']);

router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const categoryId = req.query.category_id ? Number(req.query.category_id) : null;
    const status = String(req.query.status || '').toUpperCase();

    const conditions = [];
    const params = [];

    if (search) {
      const like = `%${search}%`;
      conditions.push('(i.item_code LIKE ? OR i.name LIKE ? OR i.description LIKE ? OR c.name LIKE ?)');
      params.push(like, like, like, like);
    }
    if (categoryId && Number.isInteger(categoryId)) {
      conditions.push('i.category_id = ?');
      params.push(categoryId);
    }
    if (status && VALID_STATUSES.has(status)) {
      conditions.push('i.status = ?');
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const items = await query(
      `SELECT i.*, c.name AS category_name,
              COALESCE(ri.currently_rented, 0) AS currently_rented_qty
       FROM items i
       INNER JOIN categories c ON c.id = i.category_id
       LEFT JOIN (
         SELECT item_id, SUM(quantity) AS currently_rented
         FROM rental_items
         WHERE return_status = 'NOT SUBMITTED'
         GROUP BY item_id
       ) ri ON ri.item_id = i.id
       ${whereClause}
       ORDER BY i.id DESC`,
      params
    );

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/', uploadItemPhoto, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const categoryId = Number(req.body.category_id);
    const description = String(req.body.description || '').trim() || null;
    const totalQty = Number(req.body.total_quantity);
    const availQtyRaw =
      req.body.available_quantity !== undefined && req.body.available_quantity !== ''
        ? Number(req.body.available_quantity)
        : totalQty;
    const dailyRate = roundMoney(req.body.daily_rate);
    let status = String(req.body.status || 'AVAILABLE').toUpperCase();

    if (!name || name.length < 2) {
      throw new HttpError(400, 'Item name must be at least 2 characters.');
    }
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      throw new HttpError(400, 'Please select a valid equipment category.');
    }
    if (!Number.isInteger(totalQty) || totalQty < 0) {
      throw new HttpError(400, 'Total quantity must be a whole number >= 0.');
    }
    if (!Number.isInteger(availQtyRaw) || availQtyRaw < 0 || availQtyRaw > totalQty) {
      throw new HttpError(400, 'Available quantity must be between 0 and total quantity.');
    }
    if (Number.isNaN(dailyRate) || dailyRate < 0) {
      throw new HttpError(400, 'Daily rental rate must be a non-negative number.');
    }
    if (!VALID_STATUSES.has(status)) {
      throw new HttpError(400, 'Invalid item status.');
    }

    if (availQtyRaw === 0 && status === 'AVAILABLE') {
      status = 'OUT_OF_STOCK';
    }

    const photoUrl = req.file ? `/uploads/items/${req.file.filename}` : '/assets/items/default-tool.svg';

    const created = await withTransaction(async (conn) => {
      const itemCode = await generateItemCode(conn);
      const [result] = await conn.query(
        `INSERT INTO items
          (item_code, category_id, name, description, photo_url, total_quantity, available_quantity, daily_rate, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [itemCode, categoryId, name, description, photoUrl, totalQty, availQtyRaw, dailyRate, status]
      );
      const [rows] = await conn.query(
        `SELECT i.*, c.name AS category_name, 0 AS currently_rented_qty
         FROM items i
         INNER JOIN categories c ON c.id = i.category_id
         WHERE i.id = ?`,
        [result.insertId]
      );
      return rows[0];
    });

    res.status(201).json({ item: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', uploadItemPhoto, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid item ID.');
    }

    const updated = await withTransaction(async (conn) => {
      const [existingRows] = await conn.query('SELECT * FROM items WHERE id = ? FOR UPDATE', [id]);
      if (existingRows.length === 0) {
        throw new HttpError(404, 'Hardware item not found.');
      }
      const existing = existingRows[0];

      const [rentedAgg] = await conn.query(
        `SELECT COALESCE(SUM(quantity), 0) AS unreturned
         FROM rental_items
         WHERE item_id = ? AND return_status = 'NOT SUBMITTED'`,
        [id]
      );
      const unreturnedQty = Number(rentedAgg[0].unreturned);

      const name = String(req.body.name ?? existing.name).trim();
      const categoryId = Number(req.body.category_id ?? existing.category_id);
      const description =
        req.body.description !== undefined
          ? String(req.body.description || '').trim() || null
          : existing.description;
      const totalQty = Number(req.body.total_quantity ?? existing.total_quantity);
      const dailyRate = roundMoney(req.body.daily_rate ?? existing.daily_rate);
      let status = String(req.body.status ?? existing.status).toUpperCase();

      if (!name || name.length < 2) {
        throw new HttpError(400, 'Item name must be at least 2 characters.');
      }
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        throw new HttpError(400, 'Please select a valid category.');
      }
      if (!Number.isInteger(totalQty) || totalQty < unreturnedQty) {
        throw new HttpError(
          400,
          `Total quantity (${totalQty}) cannot be less than currently borrowed units (${unreturnedQty}).`
        );
      }
      if (Number.isNaN(dailyRate) || dailyRate < 0) {
        throw new HttpError(400, 'Daily rental rate must be >= 0.');
      }
      if (!VALID_STATUSES.has(status)) {
        throw new HttpError(400, 'Invalid item status.');
      }

      let availQty;
      if (req.body.available_quantity !== undefined && req.body.available_quantity !== '') {
        availQty = Number(req.body.available_quantity);
        const maxAllowed = totalQty - unreturnedQty;
        if (!Number.isInteger(availQty) || availQty < 0 || availQty > maxAllowed) {
          throw new HttpError(
            400,
            `Available quantity must be between 0 and ${maxAllowed} (since ${unreturnedQty} unit(s) are currently rented out).`
          );
        }
      } else {
        availQty = totalQty - unreturnedQty;
      }

      if (availQty === 0 && status === 'AVAILABLE') {
        status = 'OUT_OF_STOCK';
      } else if (availQty > 0 && status === 'OUT_OF_STOCK') {
        status = 'AVAILABLE';
      }

      const photoUrl = req.file ? `/uploads/items/${req.file.filename}` : existing.photo_url;

      await conn.query(
        `UPDATE items
         SET category_id = ?, name = ?, description = ?, photo_url = ?,
             total_quantity = ?, available_quantity = ?, daily_rate = ?, status = ?
         WHERE id = ?`,
        [categoryId, name, description, photoUrl, totalQty, availQty, dailyRate, status, id]
      );

      const [rows] = await conn.query(
        `SELECT i.*, c.name AS category_name, ? AS currently_rented_qty
         FROM items i
         INNER JOIN categories c ON c.id = i.category_id
         WHERE i.id = ?`,
        [unreturnedQty, id]
      );
      return rows[0];
    });

    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid item ID.');
    }
    const [result] = await pool.query('DELETE FROM items WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Hardware item not found.');
    }
    res.json({ message: 'Hardware item deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
