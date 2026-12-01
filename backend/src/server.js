import dotenv from 'dotenv';
import { createApp } from './app.js';
import { pool } from './config/db.js';

dotenv.config();

const PORT = Number(process.env.PORT || 5000);
const app = createApp();

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log(`[TOOLTRACK] Connected to MySQL (${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME || 'tooltrack'})`);
    app.listen(PORT, () => {
      console.log(`[TOOLTRACK] Backend API listening at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[TOOLTRACK] Failed to connect to MySQL:', err.message);
    process.exit(1);
  }
}

start();
