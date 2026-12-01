import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { createApp } from '../app.js';
import { pool } from '../config/db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_DIR = path.resolve(__dirname, '../../../database');

async function resetDatabase() {
  const schemaSql = fs.readFileSync(path.join(DB_DIR, 'schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(DB_DIR, 'seed.sql'), 'utf8');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    multipleStatements: true,
  });
  try {
    await conn.query(schemaSql);
    await conn.query(seedSql);
  } finally {
    await conn.end();
  }
}

async function reqJson(baseUrl, pathname, { method = 'GET', body = null, token = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function todayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function run() {
  await resetDatabase();
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    console.log('1. Health & Public Catalog check...');
    const health = await reqJson(baseUrl, '/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.database, 'connected');

    const catalog = await reqJson(baseUrl, '/public/catalog');
    assert.equal(catalog.status, 200);
    assert.equal(catalog.data.items.length, 8);

    console.log('2. Customer Sign Up & Sign In...');
    const signup = await reqJson(baseUrl, '/public/customers/signup', {
      method: 'POST',
      body: {
        full_name: 'Kiran Deshpande',
        email: 'kiran.test@example.com',
        phone: '+91 99001 11223',
        address: '12 MIDC Chinchwad, Pune',
      },
    });
    assert.equal(signup.status, 201);
    const customerCode = signup.data.customer.customer_code;
    const customerId = signup.data.customer.id;
    assert.match(customerCode, /^TT-C\d+$/);

    const signin = await reqJson(baseUrl, '/public/customers/signin', {
      method: 'POST',
      body: { customer_code: customerCode },
    });
    assert.equal(signin.status, 200);
    assert.equal(signin.data.customer.full_name, 'Kiran Deshpande');

    console.log('3. Verify Admin Route Protection...');
    const unauthDash = await reqJson(baseUrl, '/admin/dashboard');
    assert.equal(unauthDash.status, 401);

    console.log('4. Admin Login & Dashboard Dynamic Metrics...');
    const adminLogin = await reqJson(baseUrl, '/admin/auth/login', {
      method: 'POST',
      body: { identifier: 'admin', password: 'admin123' },
    });
    assert.equal(adminLogin.status, 200);
    const token = adminLogin.data.token;
    assert.ok(token);

    const dashBefore = await reqJson(baseUrl, '/admin/dashboard', { token });
    assert.equal(dashBefore.status, 200);
    assert.equal(dashBefore.data.summary.total_customers, 6);
    assert.equal(dashBefore.data.summary.todays_profit, 870);

    console.log('5. Multi-Item Rental Creation & Automatic Calculation...');
    const today = todayStr();
    const expectedRet = addDays(today, 5); // 5 days
    // Drilling Machine (id=1, rate=100, avail=8) qty 2 -> 100*2*5 = 1000
    // Hammer (id=4, rate=30, avail=12) qty 3 -> 30*3*5 = 450
    // Total = 1450
    const rentalRes = await reqJson(baseUrl, '/admin/rentals', {
      method: 'POST',
      token,
      body: {
        customer_id: customerId,
        borrow_date: today,
        expected_return_date: expectedRet,
        items: [
          { item_id: 1, quantity: 2 },
          { item_id: 4, quantity: 3 },
        ],
        initial_payment: {
          amount: 500,
          payment_method: 'UPI',
        },
      },
    });
    assert.equal(rentalRes.status, 201);
    const rental = rentalRes.data.rental;
    assert.equal(rental.rental_days, 5);
    assert.equal(rental.base_amount, 1450);
    assert.equal(rental.total_amount, 1450);
    assert.equal(rental.amount_paid, 500);
    assert.equal(rental.outstanding_balance, 950);
    assert.equal(rental.payment_status, 'PARTIALLY PAID');

    console.log('6. Verify Inventory Decremented & Historical Rate Snapshot Immutability...');
    const invAfterRent = await reqJson(baseUrl, '/admin/items', { token });
    const drill = invAfterRent.data.items.find((i) => i.id === 1);
    const hammer = invAfterRent.data.items.find((i) => i.id === 4);
    assert.equal(drill.available_quantity, 6);
    assert.equal(hammer.available_quantity, 9);

    // Update Drilling Machine daily_rate from 100 -> 150
    const updateItem = await reqJson(baseUrl, '/admin/items/1', {
      method: 'PUT',
      token,
      body: {
        name: drill.name,
        category_id: drill.category_id,
        total_quantity: drill.total_quantity,
        daily_rate: 150,
        status: 'AVAILABLE',
      },
    });
    assert.equal(updateItem.status, 200);
    assert.equal(updateItem.data.item.available_quantity, 6);

    // Verify existing rental's historical rate stayed 100 and total stayed 1450
    const rentalCheck = await reqJson(baseUrl, `/admin/rentals/${rental.rental_id}`, { token });
    const drillLine = rentalCheck.data.rental.items.find((i) => i.item_id === 1);
    assert.equal(drillLine.daily_rate_at_booking, 100);
    assert.equal(rentalCheck.data.rental.base_amount, 1450);

    console.log('7. Verify Profit Excludes Unpaid Charges...');
    const dashAfterRent = await reqJson(baseUrl, '/admin/dashboard', { token });
    assert.equal(dashAfterRent.data.summary.todays_profit, 870 + 500); // Only paid ₹500 added, not ₹1450!

    console.log('8. Return Management (Early + Overdue Late Fee + Double-Return Guard)...');
    const drillRentalItem = rental.items.find((i) => i.item_id === 1);
    const hammerRentalItem = rental.items.find((i) => i.item_id === 4);

    // Return drill 1 day early
    const earlyDate = addDays(expectedRet, -1);
    const ret1 = await reqJson(baseUrl, `/admin/returns/${drillRentalItem.rental_item_id}/submit`, {
      method: 'POST',
      token,
      body: { actual_return_date: earlyDate, condition_notes: 'Clean' },
    });
    assert.equal(ret1.status, 200);
    assert.equal(ret1.data.rental_item.return_status, 'SUBMITTED');
    assert.equal(ret1.data.rental_item.return_timing, 'EARLY');
    assert.equal(ret1.data.rental_item.late_fee_charged, 0);

    // Double-return must fail with 409
    const dupRet = await reqJson(baseUrl, `/admin/returns/${drillRentalItem.rental_item_id}/submit`, {
      method: 'POST',
      token,
      body: { actual_return_date: earlyDate },
    });
    assert.equal(dupRet.status, 409);

    // Return hammers 2 days late -> late fee = 2 * 3 * 25 = ₹150
    const lateDate = addDays(expectedRet, 2);
    const ret2 = await reqJson(baseUrl, `/admin/returns/${hammerRentalItem.rental_item_id}/submit`, {
      method: 'POST',
      token,
      body: { actual_return_date: lateDate, condition_notes: '2 days overdue' },
    });
    assert.equal(ret2.status, 200);
    assert.equal(ret2.data.rental_item.return_timing, 'OVERDUE');
    assert.equal(ret2.data.rental_item.late_fee_charged, 150);

    // Verify stock restored & rental COMPLETED with updated total (1450 + 150 = 1600)
    const invAfterReturn = await reqJson(baseUrl, '/admin/items', { token });
    assert.equal(invAfterReturn.data.items.find((i) => i.id === 1).available_quantity, 8);
    assert.equal(invAfterReturn.data.items.find((i) => i.id === 4).available_quantity, 12);

    const rentalAfterReturn = await reqJson(baseUrl, `/admin/rentals/${rental.rental_id}`, { token });
    assert.equal(rentalAfterReturn.data.rental.rental_status, 'COMPLETED');
    assert.equal(rentalAfterReturn.data.rental.late_fee_amount, 150);
    assert.equal(rentalAfterReturn.data.rental.total_amount, 1600);
    assert.equal(rentalAfterReturn.data.rental.outstanding_balance, 1100);

    console.log('9. Settle Remaining Balance & Verify Foreign Key Constraint...');
    const payRes = await reqJson(baseUrl, '/admin/payments', {
      method: 'POST',
      token,
      body: {
        rental_id: rental.rental_id,
        amount_paid: 1100,
        payment_date: today,
        payment_method: 'CASH',
      },
    });
    assert.equal(payRes.status, 201);
    assert.equal(payRes.data.rental_summary.payment_status, 'PAID');
    assert.equal(payRes.data.rental_summary.outstanding_balance, 0);

    const delCust = await reqJson(baseUrl, `/admin/customers/${customerId}`, {
      method: 'DELETE',
      token,
    });
    assert.equal(delCust.status, 409); // Protected by FK constraint

    console.log('ALL BACKEND & MYSQL WORKFLOW ASSERTIONS PASSED!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await resetDatabase();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Workflow test failed:', err);
  process.exit(1);
});
