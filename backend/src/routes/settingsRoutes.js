import express from 'express';
import { query, queryOne } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';
import { HttpError, roundMoney } from '../utils/rentalMath.js';

const router = express.Router();
router.use(requireAdmin);

const VALID_LATE_MODES = new Set(['PER_DAY_PER_UNIT', 'PERCENT_OF_DAILY_RATE']);

router.get('/', async (req, res, next) => {
  try {
    const [settings, versionRow, tableStats, foreignKeys] = await Promise.all([
      queryOne('SELECT * FROM shop_settings WHERE id = 1'),
      queryOne('SELECT VERSION() AS mysql_version, DATABASE() AS database_name'),
      query(
        `SELECT table_name AS table_name, table_rows AS table_rows
         FROM information_schema.tables
         WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
         ORDER BY table_name ASC`
      ),
      query(
        `SELECT table_name AS table_name,
                constraint_name AS constraint_name,
                column_name AS column_name,
                referenced_table_name AS referenced_table_name,
                referenced_column_name AS referenced_column_name
         FROM information_schema.key_column_usage
         WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL
         ORDER BY table_name ASC, constraint_name ASC`
      ),
    ]);

    res.json({
      settings,
      admin: req.admin,
      database_info: {
        ...versionRow,
        tables: tableStats,
        foreign_keys: foreignKeys,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const shopName = String(req.body.shop_name || '').trim();
    const shopPhone = String(req.body.shop_phone || '').trim() || null;
    const shopEmail = String(req.body.shop_email || '').trim() || null;
    const shopAddress = String(req.body.shop_address || '').trim() || null;
    const currencySymbol = String(req.body.currency_symbol || '₹').trim().slice(0, 10) || '₹';
    const lateFeeEnabled = Boolean(req.body.late_fee_enabled);
    const lateFeeMode = String(req.body.late_fee_mode || 'PER_DAY_PER_UNIT').toUpperCase();
    const lateFeeRate = roundMoney(req.body.late_fee_rate ?? 0);

    if (!shopName || shopName.length < 2) {
      throw new HttpError(400, 'Shop name must be at least 2 characters.');
    }
    if (!VALID_LATE_MODES.has(lateFeeMode)) {
      throw new HttpError(400, 'Invalid late-fee calculation mode.');
    }
    if (Number.isNaN(lateFeeRate) || lateFeeRate < 0) {
      throw new HttpError(400, 'Late fee rate must be >= 0.');
    }

    await query(
      `UPDATE shop_settings
       SET shop_name = ?, shop_phone = ?, shop_email = ?, shop_address = ?,
           currency_symbol = ?, late_fee_enabled = ?, late_fee_mode = ?, late_fee_rate = ?
       WHERE id = 1`,
      [shopName, shopPhone, shopEmail, shopAddress, currencySymbol, lateFeeEnabled ? 1 : 0, lateFeeMode, lateFeeRate]
    );

    const updated = await queryOne('SELECT * FROM shop_settings WHERE id = 1');
    res.json({ message: 'Shop settings updated successfully.', settings: updated });
  } catch (err) {
    next(err);
  }
});

router.put('/password', async (req, res, next) => {
  try {
    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');

    if (!currentPassword || !newPassword) {
      throw new HttpError(400, 'Current password and new password are required.');
    }
    if (newPassword.length < 6) {
      throw new HttpError(400, 'New password must be at least 6 characters.');
    }

    const admin = await queryOne('SELECT id, password_hash FROM admin_users WHERE id = ?', [req.admin.id]);
    if (!admin || !verifyPassword(currentPassword, admin.password_hash)) {
      throw new HttpError(401, 'Current password is incorrect.');
    }

    const newHash = hashPassword(newPassword);
    await query('UPDATE admin_users SET password_hash = ? WHERE id = ?', [newHash, req.admin.id]);

    res.json({ message: 'Administrator password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
