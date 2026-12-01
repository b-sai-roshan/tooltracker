import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { HttpError } from '../utils/rentalMath.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const ALLOWED_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

function makeUploader(subdir) {
  const targetDir = path.join(UPLOADS_ROOT, subdir);
  fs.mkdirSync(targetDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, targetDir),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME_EXT[file.mimetype] || path.extname(file.originalname) || '.png';
      const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, unique);
    },
  });

  return multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME_EXT[file.mimetype]) {
        cb(new HttpError(400, 'Only JPG, PNG, WEBP, GIF, or SVG image files are allowed.'));
        return;
      }
      cb(null, true);
    },
  });
}

export const uploadCustomerPhoto = makeUploader('customers').single('profile_photo');
export const uploadItemPhoto = makeUploader('items').single('photo');
