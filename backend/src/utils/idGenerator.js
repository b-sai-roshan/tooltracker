/**
 * Atomically generates sequential human-readable business identifiers
 * inside an active MySQL transaction using row-level locking.
 */
export async function nextSequenceNumber(conn, seqName) {
  const [rows] = await conn.query(
    'SELECT next_val FROM id_sequences WHERE seq_name = ? FOR UPDATE',
    [seqName]
  );
  if (rows.length === 0) {
    await conn.query(
      'INSERT INTO id_sequences (seq_name, next_val) VALUES (?, 1002)',
      [seqName]
    );
    return 1001;
  }
  const current = Number(rows[0].next_val);
  await conn.query(
    'UPDATE id_sequences SET next_val = ? WHERE seq_name = ?',
    [current + 1, seqName]
  );
  return current;
}

export async function generateCustomerCode(conn) {
  const num = await nextSequenceNumber(conn, 'customer');
  return `TT-C${num}`;
}

export async function generateItemCode(conn) {
  const num = await nextSequenceNumber(conn, 'item');
  return `ITM-${num}`;
}

export async function generateRentalCode(conn, borrowDateStr) {
  const num = await nextSequenceNumber(conn, 'rental');
  const year = String(borrowDateStr || new Date().toISOString().slice(0, 10)).slice(0, 4);
  return `RNT-${year}-${num}`;
}

export async function generatePaymentCode(conn, paymentDateStr) {
  const num = await nextSequenceNumber(conn, 'payment');
  const year = String(paymentDateStr || new Date().toISOString().slice(0, 10)).slice(0, 4);
  return `PAY-${year}-${num}`;
}
