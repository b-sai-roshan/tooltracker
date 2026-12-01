import express from 'express';
import { query, queryOne } from '../config/db.js';
import { verifyPassword, signToken } from '../utils/crypto.js';
import { HttpError } from '../utils/rentalMath.js';
import { uploadCustomerPhoto } from '../middleware/upload.js';
import { ADMIN_COOKIE_NAME, requireAdmin } from '../middleware/auth.js';
import { getCustomerProfile, registerCustomer } from '../services/customerService.js';

const router = express.Router();

// Public: Shop basic info & available equipment catalog (no admin actions or customer PII)
router.get('/public/catalog', async (_req, res, next) => {
  try {
    const [settings, categories, items] = await Promise.all([
      queryOne(
        'SELECT shop_name, shop_phone, shop_email, shop_address, currency_symbol FROM shop_settings WHERE id = 1'
      ),
      query('SELECT id, name, description FROM categories ORDER BY name ASC'),
      query(
        `SELECT i.id, i.item_code, i.name, i.description, i.photo_url,
                i.total_quantity, i.available_quantity, i.daily_rate, i.status,
                c.id AS category_id, c.name AS category_name
         FROM items i
         INNER JOIN categories c ON c.id = i.category_id
         WHERE i.status != 'RETIRED'
         ORDER BY c.name ASC, i.name ASC`
      ),
    ]);

    res.json({ settings, categories, items });
  } catch (err) {
    next(err);
  }
});

// Public: New Customer Sign Up (generates unique customer_code in SQL DB)
router.post('/public/customers/signup', uploadCustomerPhoto, async (req, res, next) => {
  try {
    const profilePhoto = req.file ? `/uploads/customers/${req.file.filename}` : null;
    const customer = await registerCustomer({
      full_name: req.body.full_name,
      email: req.body.email,
      phone: req.body.phone,
      address: req.body.address,
      profile_photo: profilePhoto,
    });
    res.status(201).json({
      message: 'Registration successful! Keep your unique Customer ID for future visits.',
      customer,
    });
  } catch (err) {
    next(err);
  }
});

// Public: Existing Customer Sign In (by unique customer_code only, no password)
router.post('/public/customers/signin', async (req, res, next) => {
  try {
    const code = String(req.body.customer_code || '').trim();
    if (!code) {
      throw new HttpError(400, 'Please enter your unique Customer ID.');
    }
    const profile = await getCustomerProfile({ customerCode: code });
    if (!profile) {
      throw new HttpError(404, `No customer found with ID "${code}". Please verify your Customer ID or sign up.`);
    }
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

// Public: Customer Portal detail refresh by customer_code
router.get('/public/customers/portal/:customerCode', async (req, res, next) => {
  try {
    const profile = await getCustomerProfile({ customerCode: req.params.customerCode });
    if (!profile) {
      throw new HttpError(404, 'Customer account not found.');
    }
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

// Protected: Administrator Login (separate from customer login)
router.post('/admin/auth/login', async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || '').trim();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      throw new HttpError(400, 'Username/Email and password are required.');
    }

    const admin = await queryOne(
      'SELECT id, full_name, username, email, password_hash FROM admin_users WHERE username = ? OR email = ? LIMIT 1',
      [identifier, identifier.toLowerCase()]
    );

    if (!admin || !verifyPassword(password, admin.password_hash)) {
      throw new HttpError(401, 'Invalid administrator credentials.');
    }

    const token = signToken({
      adminId: admin.id,
      username: admin.username,
      role: 'ADMIN',
    });

    res.cookie(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 7,
    });

    const settings = await queryOne('SELECT * FROM shop_settings WHERE id = 1');

    res.json({
      admin: {
        id: admin.id,
        full_name: admin.full_name,
        username: admin.username,
        email: admin.email,
      },
      settings,
      token,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/auth/logout', (_req, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME);
  res.json({ message: 'Logged out successfully.' });
});

router.get('/admin/auth/me', requireAdmin, async (req, res, next) => {
  try {
    const settings = await queryOne('SELECT * FROM shop_settings WHERE id = 1');
    res.json({
      admin: req.admin,
      settings,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
