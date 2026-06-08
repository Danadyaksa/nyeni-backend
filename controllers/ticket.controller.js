const db = require('../config/database');
const crypto = require('crypto');

exports.checkoutBulk = async (req, res) => {
  const { user_id, event_name, event_date, count, unique_code, service_fee, ticket_price, total_amount } = req.body;
  const qty = parseInt(count) || 1;
  const transactionId = crypto.randomUUID();
  const values = [];
  const ticketIds = [];

  for (let i = 0; i < qty; i++) {
    const ticketId = crypto.randomUUID();
    ticketIds.push(ticketId);
    values.push([
      ticketId,
      transactionId,
      user_id,
      event_name,
      event_date,
      'PENDING',
      unique_code || 0,
      i === 0 ? (service_fee || 2500) : 0,
      ticket_price || 0,
      i === 0 ? (total_amount || 0) : 0,
    ]);
  }

  const sql = `
    INSERT INTO tickets (id, transaction_id, user_id, event_name, event_date, status, unique_code, service_fee, ticket_price, total_amount)
    VALUES ?
  `;

  db.query(sql, [values], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({
      success: true,
      message: `${qty} tiket berhasil dibuat, menunggu verifikasi admin!`,
      transaction_id: transactionId,
      ticket_ids: ticketIds,
      count: qty,
    });
  });
};

exports.checkoutSingle = (req, res) => {
  const { user_id, event_name, event_date, unique_code, service_fee, ticket_price, total_amount } = req.body;
  const ticketId = crypto.randomUUID();
  const sql = `
    INSERT INTO tickets (id, user_id, event_name, event_date, status, unique_code, service_fee, ticket_price, total_amount)
    VALUES (?, ?, ?, ?, 'PENDING', ?, ?, ?, ?)
  `;
  db.query(sql, [ticketId, user_id, event_name, event_date, unique_code || 0, service_fee || 2500, ticket_price || 0, total_amount || 0], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Pesanan masuk bos, nunggu di-acc admin dlu!', ticket_id: ticketId });
  });
};

exports.getMyTickets = (req, res) => {
  const sql = `
    SELECT tickets.*, events.image_url, events.event_date
    FROM tickets
    LEFT JOIN events ON (
      SUBSTRING_INDEX(tickets.event_name, ' - ', 1) = events.title
    )
    WHERE tickets.user_id = ?
    ORDER BY tickets.created_at DESC
  `;
  db.query(sql, [req.params.user_id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    
    const now = new Date();
    const ticketsToExpire = [];
    
    results.forEach(ticket => {
      if (ticket.status === 'ACTIVE' && ticket.event_date) {
        const eventDate = new Date(ticket.event_date);
        if (now > eventDate) {
          ticketsToExpire.push(ticket.id);
          ticket.status = 'EXPIRED';
        }
      }
    });
    
    if (ticketsToExpire.length > 0) {
      const updateSql = `UPDATE tickets SET status = 'EXPIRED' WHERE id IN (?)`;
      db.query(updateSql, [ticketsToExpire], (updateErr) => {
        if (updateErr) console.error('Error auto-expiring tickets:', updateErr);
      });
    }
    
    res.json(results);
  });
};

exports.scanTicket = (req, res) => {
  const { ticket_id } = req.body;
  db.query('SELECT * FROM tickets WHERE id = ?', [ticket_id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0)
      return res.status(404).json({ error: 'Tiket bodong kaga nemu bos!' });

    const ticket = results[0];
    if (ticket.status === 'PENDING')
      return res.status(400).json({
        error: 'Tiket belom lunas atau belom di-acc admin bos, kaga bisa masuk!',
        event_info: ticket.event_name,
      });
    if (ticket.status === 'USED')
      return res.status(400).json({
        error: 'Waduh, tiket udah pernah di-scan!',
        event_info: ticket.event_name,
      });

    db.query("UPDATE tickets SET status = 'USED' WHERE id = ?", [ticket_id], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({
        status: 'success',
        message: 'Scan berhasil, silakan masuk!',
        event_info: { name: ticket.event_name, date: ticket.event_date },
      });
    });
  });
};
