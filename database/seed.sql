-- ============================================================================
-- TOOLTRACK: Seed Data Script (Idempotent / Clean Reset for Academic Demo)
-- ============================================================================

USE tooltrack;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE payments;
TRUNCATE TABLE returns;
TRUNCATE TABLE rental_items;
TRUNCATE TABLE rentals;
TRUNCATE TABLE items;
TRUNCATE TABLE categories;
TRUNCATE TABLE customers;
TRUNCATE TABLE id_sequences;
TRUNCATE TABLE shop_settings;
TRUNCATE TABLE admin_users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Single Shop Administrator (default demo password: 'admin123')
INSERT INTO admin_users (full_name, username, email, password_hash) VALUES
(
  'Roshan Deshmukh',
  'admin',
  'admin@tooltrack.local',
  'scrypt$855ac7a093c67fcf372cbd56c9560802$de94805c3a1ddf7af3561ba7a22654d451d947e9c7544f24179b9c24c462dc84954f1baffc47eacd00b9d8b3d004d1f953327d622016c5b9e2ce0f510edff2be'
);

-- 2. Shop Settings (single row id = 1)
INSERT INTO shop_settings (
  id, shop_name, shop_phone, shop_email, shop_address,
  currency_symbol, late_fee_enabled, late_fee_mode, late_fee_rate
) VALUES (
  1,
  'TOOLTRACK Hardware Rentals',
  '+91 98204 55120',
  'support@tooltrack.local',
  'Plot 14, Industrial Estate Road, Pune, Maharashtra 411026',
  '₹',
  TRUE,
  'PER_DAY_PER_UNIT',
  25.00
);

-- 3. Sequence Counters
INSERT INTO id_sequences (seq_name, next_val) VALUES
('customer', 1006),
('item', 1009),
('rental', 1006),
('payment', 1005);

-- 4. Equipment Categories
INSERT INTO categories (id, name, description) VALUES
(1, 'Drilling & Boring', 'Rotary drills, hammer drills, and demolition breakers'),
(2, 'Cutting & Sawing', 'Marble cutters, chop saws, and diamond cutting blades'),
(3, 'Motors & Power', 'Single-phase and three-phase industrial electric motors'),
(4, 'Hand Tools', 'Heavy-duty sledge hammers, wrenches, and manual tools'),
(5, 'Grinding & Finishing', 'Angle grinders, surface polishers, and bench grinders'),
(6, 'Welding Equipment', 'Inverter arc welders and portable welding units');

-- 5. Hardware Inventory Items
INSERT INTO items (
  id, item_code, category_id, name, description, photo_url,
  total_quantity, available_quantity, daily_rate, status
) VALUES
(1, 'ITM-1001', 1, 'Drilling Machine', 'Heavy-duty 750W variable speed hammer drilling machine with keyed chuck.', '/assets/items/drill.svg', 10, 8, 100.00, 'AVAILABLE'),
(2, 'ITM-1002', 2, 'Cutting Machine', '1400W tile and masonry cutting machine with water feed attachment.', '/assets/items/cutter.svg', 6, 5, 150.00, 'AVAILABLE'),
(3, 'ITM-1003', 3, 'Electric Motor', '2 HP high-torque copper-wound induction electric motor for site machinery.', '/assets/items/motor.svg', 5, 5, 200.00, 'AVAILABLE'),
(4, 'ITM-1004', 4, 'Hammer', 'Forged carbon-steel 5 lb industrial sledge hammer with fiberglass grip.', '/assets/items/hammer.svg', 15, 12, 30.00, 'AVAILABLE'),
(5, 'ITM-1005', 5, 'Grinder', '850W 4-inch compact angle grinder with safety guard and side handle.', '/assets/items/grinder.svg', 8, 6, 80.00, 'AVAILABLE'),
(6, 'ITM-1006', 6, 'Welding Machine', '250A IGBT inverter arc welding machine with electrode holder & earth clamp.', '/assets/items/welder.svg', 4, 3, 250.00, 'AVAILABLE'),
(7, 'ITM-1007', 2, 'Diamond Cutting Blade', '110mm segmented diamond saw blade for concrete, granite, and brick.', '/assets/items/blade.svg', 20, 17, 40.00, 'AVAILABLE'),
(8, 'ITM-1008', 1, 'Rotary Demolition Hammer', '1500W SDS-Max concrete breaker with flat and pointed chisels.', '/assets/items/rotary.svg', 4, 4, 180.00, 'AVAILABLE');

-- 6. Registered Customers
INSERT INTO customers (
  id, customer_code, full_name, email, phone, address, profile_photo, registration_date
) VALUES
(1, 'TT-C1001', 'Arjun Mehta', 'arjun.mehta@example.com', '+91 98111 22334', '204 Shivaji Nagar, Pune 411005', '/assets/avatars/avatar-1.svg', DATE_SUB(CURDATE(), INTERVAL 25 DAY)),
(2, 'TT-C1002', 'Priya Sharma', 'priya.sharma@example.com', '+91 98222 33445', '18 Kothrud Depot Road, Pune 411038', '/assets/avatars/avatar-2.svg', DATE_SUB(CURDATE(), INTERVAL 18 DAY)),
(3, 'TT-C1003', 'Vikram Patel', 'vikram.patel@example.com', '+91 98333 44556', '77 Wakad Industrial Lane, Pimpri-Chinchwad 411057', '/assets/avatars/avatar-3.svg', DATE_SUB(CURDATE(), INTERVAL 12 DAY)),
(4, 'TT-C1004', 'Sneha Nair', 'sneha.nair@example.com', '+91 98444 55667', '42 Viman Nagar Sector 3, Pune 411014', '/assets/avatars/avatar-4.svg', DATE_SUB(CURDATE(), INTERVAL 5 DAY)),
(5, 'TT-C1005', 'Rohan Verma', 'rohan.verma@example.com', '+91 98555 66778', '9 Baner High Street, Pune 411045', '/assets/avatars/avatar-5.svg', CURDATE());

-- 7. Rental Transactions
-- R1: Completed & Paid (historical)
-- R2: Overdue active rental (Partially Paid)
-- R3: Partial return with 1 overdue return + 1 still out (Partially Paid)
-- R4: Active upcoming rental (Unpaid)
-- R5: Today's rental (Paid today -> populates Today's Profit & Today's Activities)
INSERT INTO rentals (
  id, rental_code, customer_id, borrow_date, expected_return_date,
  rental_days, base_amount, late_fee_amount, total_amount, rental_status, notes
) VALUES
(1, 'RNT-2026-1001', 1, DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 5 DAY), 5, 1600.00, 0.00, 1600.00, 'COMPLETED', 'Interior renovation site tools'),
(2, 'RNT-2026-1002', 2, DATE_SUB(CURDATE(), INTERVAL 8 DAY), DATE_SUB(CURDATE(), INTERVAL 3 DAY), 5, 1350.00, 0.00, 1350.00, 'ACTIVE', 'Kitchen granite cutting work'),
(3, 'RNT-2026-1003', 3, DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_SUB(CURDATE(), INTERVAL 2 DAY), 4, 1440.00, 25.00, 1465.00, 'PARTIAL_RETURN', 'Workshop fabrication unit'),
(4, 'RNT-2026-1004', 4, DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 3 DAY), 5, 1250.00, 0.00, 1250.00, 'ACTIVE', 'Gate fabrication welding'),
(5, 'RNT-2026-1005', 5, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 3 DAY), 3, 870.00, 0.00, 870.00, 'ACTIVE', 'Electrical conduit installation');

-- 8. Rental Line Items
INSERT INTO rental_items (
  id, rental_id, item_id, quantity, daily_rate_at_booking, rental_days, line_total, return_status
) VALUES
(1, 1, 1, 2, 100.00, 5, 1000.00, 'SUBMITTED'),
(2, 1, 4, 4, 30.00, 5, 600.00, 'SUBMITTED'),
(3, 2, 2, 1, 150.00, 5, 750.00, 'NOT SUBMITTED'),
(4, 2, 7, 3, 40.00, 5, 600.00, 'NOT SUBMITTED'),
(5, 3, 3, 1, 200.00, 4, 800.00, 'SUBMITTED'),
(6, 3, 5, 2, 80.00, 4, 640.00, 'NOT SUBMITTED'),
(7, 4, 6, 1, 250.00, 5, 1250.00, 'NOT SUBMITTED'),
(8, 5, 1, 2, 100.00, 3, 600.00, 'NOT SUBMITTED'),
(9, 5, 4, 3, 30.00, 3, 270.00, 'NOT SUBMITTED');

-- 9. Return Records (for submitted rental_items 1, 2, 5)
INSERT INTO returns (
  id, rental_item_id, actual_return_date, return_timing, days_difference, late_fee_charged, condition_notes
) VALUES
(1, 1, DATE_SUB(CURDATE(), INTERVAL 5 DAY), 'ON_TIME', 0, 0.00, 'Returned clean and tested'),
(2, 2, DATE_SUB(CURDATE(), INTERVAL 6 DAY), 'EARLY', -1, 0.00, 'Returned 1 day early in good condition'),
(3, 5, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'OVERDUE', 1, 25.00, 'Motor returned 1 day late; ₹25 late fee applied');

-- 10. Payment Records (received revenue only)
INSERT INTO payments (
  id, payment_code, rental_id, amount_paid, payment_date, payment_method, notes
) VALUES
(1, 'PAY-2026-1001', 1, 1600.00, DATE_SUB(CURDATE(), INTERVAL 5 DAY), 'CASH', 'Full settlement on return'),
(2, 'PAY-2026-1002', 2, 500.00, DATE_SUB(CURDATE(), INTERVAL 8 DAY), 'UPI', 'Initial booking advance'),
(3, 'PAY-2026-1003', 3, 800.00, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'CARD', 'Partial payment upon motor return'),
(4, 'PAY-2026-1004', 5, 870.00, CURDATE(), 'UPI', 'Paid in full at rental checkout');
