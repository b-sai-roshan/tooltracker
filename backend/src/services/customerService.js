import { query, queryOne, withTransaction } from '../config/db.js';
import { generateCustomerCode } from '../utils/idGenerator.js';
import { HttpError } from '../utils/rentalMath.js';

export async function registerCustomer({ full_name, email, phone, address, profile_photo }) {
  const cleanName = String(full_name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const cleanAddress = String(address || '').trim();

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
    throw new HttpError(400, 'Complete residential/shop address is required.');
  }

  return withTransaction(async (conn) => {
    const [existing] = await conn.query(
      'SELECT id FROM customers WHERE email = ? LIMIT 1',
      [cleanEmail]
    );
    if (existing.length > 0) {
      throw new HttpError(409, 'A customer with this email address is already registered.');
    }

    const customerCode = await generateCustomerCode(conn);
    const photoPath = profile_photo || '/assets/avatars/avatar-default.svg';

    const [result] = await conn.query(
      `INSERT INTO customers
        (customer_code, full_name, email, phone, address, profile_photo, registration_date)
       VALUES (?, ?, ?, ?, ?, ?, CURDATE())`,
      [customerCode, cleanName, cleanEmail, cleanPhone, cleanAddress, photoPath]
    );

    const [rows] = await conn.query(
      'SELECT * FROM v_customer_summary WHERE id = ?',
      [result.insertId]
    );
    return rows[0];
  });
}

export async function getCustomerProfile({ id = null, customerCode = null }) {
  let customer = null;
  if (id !== null) {
    customer = await queryOne('SELECT * FROM v_customer_summary WHERE id = ?', [id]);
  } else if (customerCode !== null) {
    customer = await queryOne(
      'SELECT * FROM v_customer_summary WHERE UPPER(customer_code) = UPPER(?)',
      [String(customerCode).trim()]
    );
  }

  if (!customer) {
    return null;
  }

  const [currentlyBorrowedItems, previouslyBorrowedItems, rentals, payments] = await Promise.all([
    query(
      `SELECT * FROM v_rental_items_detail
       WHERE customer_id = ? AND return_status = 'NOT SUBMITTED'
       ORDER BY expected_return_date ASC, rental_item_id DESC`,
      [customer.id]
    ),
    query(
      `SELECT * FROM v_rental_items_detail
       WHERE customer_id = ? AND return_status = 'SUBMITTED'
       ORDER BY actual_return_date DESC, rental_item_id DESC`,
      [customer.id]
    ),
    query(
      `SELECT * FROM v_rental_financial_summary
       WHERE customer_id = ?
       ORDER BY borrow_date DESC, rental_id DESC`,
      [customer.id]
    ),
    query(
      `SELECT p.*, r.rental_code
       FROM payments p
       INNER JOIN rentals r ON r.id = p.rental_id
       WHERE r.customer_id = ?
       ORDER BY p.payment_date DESC, p.id DESC`,
      [customer.id]
    ),
  ]);

  return {
    customer,
    currentlyBorrowedItems,
    previouslyBorrowedItems,
    rentals,
    payments,
  };
}
