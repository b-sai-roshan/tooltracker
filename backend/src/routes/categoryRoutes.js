import express from 'express';
import { pool, query } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../utils/rentalMath.js';

const router = express.Router();
router.use(requireAdmin);

router.get('/', async (_req, res, next) => {
  try {
    const categories = await query(
      `SELECT c.id, c.name, c.description, c.created_at,
              COUNT(i.id) AS item_count
       FROM categories c
       LEFT JOIN items i ON i.category_id = c.id
       GROUP BY c.id, c.name, c.description, c.created_at
       ORDER BY c.name ASC`
    );
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim() || null;
    if (!name || name.length < 2) {
      throw new HttpError(400, 'Category name must be at least 2 characters.');
    }
    const [result] = await pool.query(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [name, description]
    );
    const rows = await query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({ category: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim() || null;
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid category ID.');
    }
    if (!name || name.length < 2) {
      throw new HttpError(400, 'Category name must be at least 2 characters.');
    }
    const [result] = await pool.query(
      'UPDATE categories SET name = ?, description = ? WHERE id = ?',
      [name, description, id]
    );
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Category not found.');
    }
    const rows = await query('SELECT * FROM categories WHERE id = ?', [id]);
    res.json({ category: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid category ID.');
    }
    const [result] = await pool.query('DELETE FROM categories WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Category not found.');
    }
    res.json({ message: 'Category deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
