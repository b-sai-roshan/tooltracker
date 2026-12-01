-- ============================================================================
-- TOOLTRACK: Hardware Rental Management System
-- Normalized Relational Database Schema (MySQL 8.0+)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS tooltrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tooltrack;

-- ----------------------------------------------------------------------------
-- 1. admin_users: Single shop administrator authentication & profile
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(60) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_admin_username UNIQUE (username),
  CONSTRAINT uq_admin_email UNIQUE (email)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. shop_settings: Configurable shop defaults & late-fee rules (single row)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shop_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  shop_name VARCHAR(150) NOT NULL DEFAULT 'TOOLTRACK Hardware Rentals',
  shop_phone VARCHAR(30) NULL,
  shop_email VARCHAR(150) NULL,
  shop_address TEXT NULL,
  currency_symbol VARCHAR(10) NOT NULL DEFAULT '₹',
  late_fee_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  late_fee_mode ENUM('PER_DAY_PER_UNIT', 'PERCENT_OF_DAILY_RATE') NOT NULL DEFAULT 'PER_DAY_PER_UNIT',
  late_fee_rate DECIMAL(10, 2) NOT NULL DEFAULT 25.00,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_shop_settings_single_row CHECK (id = 1),
  CONSTRAINT chk_late_fee_rate_non_neg CHECK (late_fee_rate >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. id_sequences: Atomic sequence generator for human-readable IDs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS id_sequences (
  seq_name VARCHAR(40) NOT NULL PRIMARY KEY,
  next_val BIGINT NOT NULL DEFAULT 1001,
  CONSTRAINT chk_seq_positive CHECK (next_val >= 1)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. customers: Registered hardware rental customers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_code VARCHAR(30) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(25) NOT NULL,
  address TEXT NOT NULL,
  profile_photo VARCHAR(500) NULL,
  registration_date DATE NOT NULL DEFAULT (CURRENT_DATE),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_customers_code UNIQUE (customer_code),
  CONSTRAINT uq_customers_email UNIQUE (email),
  INDEX idx_customers_full_name (full_name),
  INDEX idx_customers_phone (phone),
  INDEX idx_customers_reg_date (registration_date)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. categories: Hardware equipment categories (1-to-Many with items)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_categories_name UNIQUE (name)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. items: Hardware equipment inventory & stock tracking
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_code VARCHAR(30) NOT NULL,
  category_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  photo_url VARCHAR(500) NULL,
  total_quantity INT NOT NULL DEFAULT 0,
  available_quantity INT NOT NULL DEFAULT 0,
  daily_rate DECIMAL(10, 2) NOT NULL,
  status ENUM('AVAILABLE', 'OUT_OF_STOCK', 'MAINTENANCE', 'RETIRED') NOT NULL DEFAULT 'AVAILABLE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_items_code UNIQUE (item_code),
  CONSTRAINT fk_items_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT chk_items_total_qty CHECK (total_quantity >= 0),
  CONSTRAINT chk_items_avail_qty CHECK (available_quantity >= 0 AND available_quantity <= total_quantity),
  CONSTRAINT chk_items_daily_rate CHECK (daily_rate >= 0),
  INDEX idx_items_category (category_id),
  INDEX idx_items_status (status),
  INDEX idx_items_name (name)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. rentals: Rental transaction header (1-to-Many from customers)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rentals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rental_code VARCHAR(30) NOT NULL,
  customer_id INT NOT NULL,
  borrow_date DATE NOT NULL,
  expected_return_date DATE NOT NULL,
  rental_days INT NOT NULL,
  base_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  late_fee_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  rental_status ENUM('ACTIVE', 'PARTIAL_RETURN', 'COMPLETED') NOT NULL DEFAULT 'ACTIVE',
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_rentals_code UNIQUE (rental_code),
  CONSTRAINT fk_rentals_customer
    FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT chk_rentals_dates CHECK (expected_return_date >= borrow_date),
  CONSTRAINT chk_rentals_days CHECK (rental_days >= 1),
  CONSTRAINT chk_rentals_amounts CHECK (base_amount >= 0 AND late_fee_amount >= 0 AND total_amount >= 0),
  INDEX idx_rentals_customer (customer_id),
  INDEX idx_rentals_borrow_date (borrow_date),
  INDEX idx_rentals_expected_return (expected_return_date),
  INDEX idx_rentals_status (rental_status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. rental_items: Line items per rental (preserves daily_rate_at_booking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rental_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rental_id INT NOT NULL,
  item_id INT NOT NULL,
  quantity INT NOT NULL,
  daily_rate_at_booking DECIMAL(10, 2) NOT NULL,
  rental_days INT NOT NULL,
  line_total DECIMAL(12, 2) NOT NULL,
  return_status ENUM('NOT SUBMITTED', 'SUBMITTED') NOT NULL DEFAULT 'NOT SUBMITTED',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_rental_item_pair UNIQUE (rental_id, item_id),
  CONSTRAINT fk_rental_items_rental
    FOREIGN KEY (rental_id) REFERENCES rentals(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_rental_items_item
    FOREIGN KEY (item_id) REFERENCES items(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT chk_ri_quantity CHECK (quantity >= 1),
  CONSTRAINT chk_ri_rate CHECK (daily_rate_at_booking >= 0),
  CONSTRAINT chk_ri_days CHECK (rental_days >= 1),
  CONSTRAINT chk_ri_line_total CHECK (line_total >= 0),
  INDEX idx_ri_rental (rental_id),
  INDEX idx_ri_item (item_id),
  INDEX idx_ri_return_status (return_status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. returns: Return records per rental item (1-to-1 enforced via UNIQUE FK)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS returns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rental_item_id INT NOT NULL,
  actual_return_date DATE NOT NULL,
  return_timing ENUM('EARLY', 'ON_TIME', 'OVERDUE') NOT NULL,
  days_difference INT NOT NULL DEFAULT 0,
  late_fee_charged DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  condition_notes VARCHAR(255) NULL,
  processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_returns_rental_item UNIQUE (rental_item_id),
  CONSTRAINT fk_returns_rental_item
    FOREIGN KEY (rental_item_id) REFERENCES rental_items(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT chk_returns_late_fee CHECK (late_fee_charged >= 0),
  INDEX idx_returns_actual_date (actual_return_date),
  INDEX idx_returns_timing (return_timing)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. payments: Received customer payments per rental (1-to-Many from rentals)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  payment_code VARCHAR(30) NOT NULL,
  rental_id INT NOT NULL,
  amount_paid DECIMAL(12, 2) NOT NULL,
  payment_date DATE NOT NULL,
  payment_method ENUM('CASH', 'UPI', 'CARD', 'BANK_TRANSFER') NOT NULL DEFAULT 'CASH',
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_payments_code UNIQUE (payment_code),
  CONSTRAINT fk_payments_rental
    FOREIGN KEY (rental_id) REFERENCES rentals(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT chk_payments_amount CHECK (amount_paid > 0),
  INDEX idx_payments_rental (rental_id),
  INDEX idx_payments_date (payment_date)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Relational Views for Financial & Operational Summaries
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_rental_financial_summary AS
SELECT
  r.id AS rental_id,
  r.rental_code,
  r.customer_id,
  c.customer_code,
  c.full_name AS customer_name,
  c.phone AS customer_phone,
  r.borrow_date,
  r.expected_return_date,
  r.rental_days,
  r.base_amount,
  r.late_fee_amount,
  r.total_amount,
  r.rental_status,
  COALESCE(p.total_paid, 0.00) AS amount_paid,
  GREATEST(r.total_amount - COALESCE(p.total_paid, 0.00), 0.00) AS outstanding_balance,
  p.last_payment_date,
  CASE
    WHEN COALESCE(p.total_paid, 0.00) <= 0 THEN 'UNPAID'
    WHEN COALESCE(p.total_paid, 0.00) >= r.total_amount THEN 'PAID'
    ELSE 'PARTIALLY PAID'
  END AS payment_status
FROM rentals r
INNER JOIN customers c ON c.id = r.customer_id
LEFT JOIN (
  SELECT
    rental_id,
    SUM(amount_paid) AS total_paid,
    MAX(payment_date) AS last_payment_date
  FROM payments
  GROUP BY rental_id
) p ON p.rental_id = r.id;

-- Customer aggregate summary view (avoids Cartesian fan-out across items & payments)
CREATE OR REPLACE VIEW v_customer_summary AS
SELECT
  c.id,
  c.customer_code,
  c.full_name,
  c.email,
  c.phone,
  c.address,
  c.profile_photo,
  c.registration_date,
  c.created_at,
  COALESCE(item_agg.total_rentals, 0) AS total_rentals,
  COALESCE(item_agg.total_items_borrowed, 0) AS total_items_borrowed,
  COALESCE(item_agg.currently_borrowed_qty, 0) AS currently_borrowed_qty,
  COALESCE(item_agg.previously_borrowed_qty, 0) AS previously_borrowed_qty,
  COALESCE(item_agg.overdue_items_count, 0) AS overdue_items_count,
  COALESCE(fin_agg.total_billed, 0.00) AS total_billed,
  COALESCE(fin_agg.total_paid, 0.00) AS total_paid,
  COALESCE(fin_agg.pending_payments, 0.00) AS pending_payments
FROM customers c
LEFT JOIN (
  SELECT
    r.customer_id,
    COUNT(DISTINCT r.id) AS total_rentals,
    COALESCE(SUM(ri.quantity), 0) AS total_items_borrowed,
    COALESCE(SUM(CASE WHEN ri.return_status = 'NOT SUBMITTED' THEN ri.quantity ELSE 0 END), 0) AS currently_borrowed_qty,
    COALESCE(SUM(CASE WHEN ri.return_status = 'SUBMITTED' THEN ri.quantity ELSE 0 END), 0) AS previously_borrowed_qty,
    COUNT(DISTINCT CASE WHEN ri.return_status = 'NOT SUBMITTED' AND r.expected_return_date < CURDATE() THEN ri.id END) AS overdue_items_count
  FROM rentals r
  INNER JOIN rental_items ri ON ri.rental_id = r.id
  GROUP BY r.customer_id
) item_agg ON item_agg.customer_id = c.id
LEFT JOIN (
  SELECT
    customer_id,
    SUM(total_amount) AS total_billed,
    SUM(amount_paid) AS total_paid,
    SUM(outstanding_balance) AS pending_payments
  FROM v_rental_financial_summary
  GROUP BY customer_id
) fin_agg ON fin_agg.customer_id = c.id;

-- Detailed rental item view joining rentals, customers, items, categories, and returns
CREATE OR REPLACE VIEW v_rental_items_detail AS
SELECT
  ri.id AS rental_item_id,
  ri.rental_id,
  r.rental_code,
  r.customer_id,
  c.customer_code,
  c.full_name AS customer_name,
  c.phone AS customer_phone,
  ri.item_id,
  i.item_code,
  i.name AS item_name,
  cat.name AS category_name,
  i.photo_url AS item_photo,
  ri.quantity,
  ri.daily_rate_at_booking,
  ri.rental_days,
  ri.line_total,
  r.borrow_date,
  r.expected_return_date,
  ri.return_status,
  ret.actual_return_date,
  ret.return_timing,
  ret.days_difference,
  COALESCE(ret.late_fee_charged, 0.00) AS late_fee_charged,
  ret.condition_notes,
  CASE
    WHEN ri.return_status = 'NOT SUBMITTED' AND r.expected_return_date < CURDATE() THEN 1
    ELSE 0
  END AS is_overdue,
  CASE
    WHEN ri.return_status = 'NOT SUBMITTED' AND r.expected_return_date < CURDATE()
      THEN DATEDIFF(CURDATE(), r.expected_return_date)
    ELSE 0
  END AS current_overdue_days
FROM rental_items ri
INNER JOIN rentals r ON r.id = ri.rental_id
INNER JOIN customers c ON c.id = r.customer_id
INNER JOIN items i ON i.id = ri.item_id
INNER JOIN categories cat ON cat.id = i.category_id
LEFT JOIN returns ret ON ret.rental_item_id = ri.id;

