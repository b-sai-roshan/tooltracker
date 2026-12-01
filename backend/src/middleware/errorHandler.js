import multer from 'multer';
import { HttpError } from '../utils/rentalMath.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      details: err.details || undefined,
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the 5 MB size limit.'
        : err.message;
    return res.status(400).json({ error: message });
  }

  // Relational SQL constraint translations
  if (err?.code === 'ER_DUP_ENTRY') {
    const msg = err.sqlMessage || '';
    if (msg.includes('uq_customers_email')) {
      return res.status(409).json({ error: 'A customer with this email address is already registered.' });
    }
    if (msg.includes('uq_categories_name')) {
      return res.status(409).json({ error: 'A category with this name already exists.' });
    }
    if (msg.includes('uq_returns_rental_item')) {
      return res.status(409).json({ error: 'This rented item has already been returned and cannot be returned twice.' });
    }
    return res.status(409).json({ error: 'Duplicate record violates a unique database constraint.' });
  }

  if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
    return res.status(409).json({
      error: 'Cannot delete this record because other rental, item, or payment records depend on it (Foreign Key constraint).',
    });
  }

  if (err?.code === 'ER_NO_REFERENCED_ROW_2' || err?.errno === 1452) {
    return res.status(400).json({
      error: 'Referenced parent record does not exist (Foreign Key constraint).',
    });
  }

  if (err?.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err?.errno === 3819) {
    return res.status(400).json({
      error: 'Input violates a database CHECK constraint (invalid quantity, price, or date range).',
    });
  }

  console.error('[TOOLTRACK API Error]', err);
  res.status(500).json({
    error: 'Internal server error occurred while processing the request.',
  });
}
