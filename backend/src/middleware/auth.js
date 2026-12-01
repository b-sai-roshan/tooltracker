import { verifyToken } from '../utils/crypto.js';
import { queryOne } from '../config/db.js';
import { HttpError } from '../utils/rentalMath.js';

export const ADMIN_COOKIE_NAME = 'tooltrack_admin_token';

export function extractAdminToken(req) {
  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function requireAdmin(req, res, next) {
  try {
    const token = extractAdminToken(req);
    if (!token) {
      throw new HttpError(401, 'Administrator authentication required.');
    }
    const payload = verifyToken(token);
    if (!payload || payload.role !== 'ADMIN' || !payload.adminId) {
      throw new HttpError(401, 'Invalid or expired administrator session.');
    }

    const admin = await queryOne(
      'SELECT id, full_name, username, email, created_at FROM admin_users WHERE id = ?',
      [payload.adminId]
    );
    if (!admin) {
      throw new HttpError(401, 'Administrator account no longer exists.');
    }

    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}
