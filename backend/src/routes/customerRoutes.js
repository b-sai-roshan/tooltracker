import express from 'express';
import { query, queryOne } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { uploadCustomerPhoto } from '../middleware/upload.js';
import { HttpError } from '../utils/rentalMath.js';
import { getCustomerProfile, registerCustomer } from '../services/customerService.js';

const router = express.Router();
router.use(requireAdmin);

// List/search customers with aggregated borrowing & payment status
router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'all').toLowerCase();

    const conditions = [];
    const params = [];

    if (search) {
      const like = `%${search}%`;
      conditions.push('(customer_code LIKE ? OR full_name LIKE ? OR email LIKE ? OR phone LIKE ?)');
      params.push(like, like, like, like);
    }

    if (status === 'active') {
      conditions.push('currently_borrowed_qty > 0');
    } else if (status === 'overdue') {
      conditions.push('overdue_items_count > 0');
    } else if (status === 'clear') {
      conditions.push('currently_borrowed_qty = 0');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `SELECT * FROM v_customer_summary ${whereClause} ORDER BY id DESC`,
      params
    );

    res.json({ customers: rows });
  } catch (err) {
    next(err);
  }
});

// Single customer detailed profile + currently borrowed, history, and payments
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid customer ID.');
    }
    const profile = await getCustomerProfile({ id });
    if (!profile) {
      throw new HttpError(404, 'Customer not found.');
    }
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

// Admin walk-in customer registration
router.post('/', uploadCustomerPhoto, async (req, res, next) => {
  try {
    const profilePhoto = req.file ? `/uploads/customers/${req.file.filename}` : null;
    const customer = await registerCustomer({
      full_name: req.body.full_name,
      email: req.body.email,
      phone: req.body.phone,
      address: req.body.address,
      profile_photo: profilePhoto,
    });
    res.status(201).json({ customer });
  } catch (err) {
    next(err);
  }
});

// Update customer profile details
router.put('/:id', uploadCustomerPhoto, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid customer ID.');
    }

    const existing = await queryOne('SELECT * FROM customers WHERE id = ?', [id]);
    if (!existing) {
      throw new HttpError(404, 'Customer not found.');
    }

    const cleanName = String(req.body.full_name || '').trim();
    const cleanEmail = String(req.body.email || '').trim().toLowerCase();
    const cleanPhone = String(req.body.phone || '').trim();
    const cleanAddress = String(req.body.address || '').trim();

    if (!cleanName || cleanName.length < 2) {
      throw new HttpError(400, 'Full name is required (at least 2 characters).');
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new HttpError(400, 'A valid email address is required.');
    }
    if (!cleanPhone || cleanPhone.length < 7) {
      throw new HttpError(400, 'A valid phone number is required.');
    }
    if (!cleanAddress || cleanAddress.length < 4) {
      throw new HttpError(400, 'Address is required.');
    }

    const photoPath = req.file
      ? `/uploads/customers/${req.file.filename}`
      : existing.profile_photo;

    await query(
      `UPDATE customers
       SET full_name = ?, email = ?, phone = ?, address = ?, profile_photo = ?
       WHERE id = ?`,
      [cleanName, cleanEmail, cleanPhone, cleanAddress, photoPath, id]
    );

    const updated = await getCustomerProfile({ id });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Delete customer (blocked by FK RESTRICT if customer has rental records)
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid customer ID.');
    }
    const [result] = await (await import('../config/db.js')).pool.query(
      'DELETE FROM customers WHERE id = ?',
      [id]
    );
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Customer not found.');
    }
    res.json({ message: 'Customer deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
