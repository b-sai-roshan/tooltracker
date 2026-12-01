import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_DIR = path.resolve(__dirname, '../../../database');

async function initDatabase() {
  const schemaSql = fs.readFileSync(path.join(DB_DIR, 'schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(DB_DIR, 'seed.sql'), 'utf8');

  const useSsl = String(process.env.DB_SSL || '').toLowerCase() === 'true';

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    ssl: useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    multipleStatements: true,
  });

  try {
    console.log('[db:init] Executing schema.sql...');
    await conn.query(schemaSql);
    console.log('[db:init] Executing seed.sql...');
    await conn.query(seedSql);
    console.log('[db:init] Database initialized and seeded successfully.');
  } finally {
    await conn.end();
  }
}

initDatabase().catch((err) => {
  console.error('[db:init] Failed:', err.message);
  process.exit(1);
});
