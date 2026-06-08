const db = require('../config/database');

function buildFileUrl(filename) {
  return `/uploads/${filename}`;
}

// Admin: Semua tiket (digroup per transaksi)
exports.getAdminTickets = (req, res) => {
  const sql = `
    SELECT
      t.transaction_id,
      t.id AS first_ticket_id,
      t.user_id,
      u.full_name AS user_name,
      t.event_name,
      t.event_date,
      t.status,
      t.unique_code,
      t.service_fee,
      t.ticket_price,
      t.total_amount,
      t.created_at,
      COUNT(t2.id) AS ticket_count
    FROM tickets t
    LEFT JOIN users u ON t.user_id = u.id
    LEFT JOIN tickets t2 ON (
      t2.transaction_id = t.transaction_id
      AND t2.transaction_id IS NOT NULL
    )
    WHERE t.service_fee > 0 OR t.transaction_id IS NULL
    GROUP BY
      COALESCE(t.transaction_id, t.id),
      t.id, t.user_id, u.full_name, t.event_name, t.event_date,
      t.status, t.unique_code, t.service_fee, t.ticket_price,
      t.total_amount, t.created_at
    ORDER BY t.created_at DESC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
};

// ADMIN: TIKET PENDING — digroup per transaksi
exports.getAdminPendingTickets = (req, res) => {
  const sql = `
    SELECT
      t.transaction_id,
      t.id AS first_ticket_id,
      t.user_id,
      u.full_name AS user_name,
      t.event_name,
      t.event_date,
      t.status,
      t.unique_code,
      t.service_fee,
      t.ticket_price,
      t.total_amount,
      t.created_at,
      COUNT(t2.id) AS ticket_count
    FROM tickets t
    LEFT JOIN users u ON t.user_id = u.id
    LEFT JOIN tickets t2 ON (
      t2.transaction_id = t.transaction_id
      AND t2.transaction_id IS NOT NULL
    )
    WHERE t.status = 'PENDING'
      AND (t.service_fee > 0 OR t.transaction_id IS NULL)
    GROUP BY
      COALESCE(t.transaction_id, t.id),
      t.id, t.user_id, u.full_name, t.event_name, t.event_date,
      t.status, t.unique_code, t.service_fee, t.ticket_price,
      t.total_amount, t.created_at
    ORDER BY t.created_at ASC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
};

// ADMIN: ACCEPT TRANSAKSI - semua tiket dalam transaksi jadi ACTIVE + KASIH XP KE USER
exports.acceptTicket = (req, res) => {
  db.query('SELECT transaction_id, user_id FROM tickets WHERE id = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length === 0) return res.status(404).json({ error: 'Tiket tidak ditemukan' });

    const txId = rows[0].transaction_id;
    const userId = rows[0].user_id;
    const sql = txId
      ? "UPDATE tickets SET status = 'ACTIVE' WHERE transaction_id = ? AND status = 'PENDING'"
      : "UPDATE tickets SET status = 'ACTIVE' WHERE id = ? AND status = 'PENDING'";
    const param = txId || req.params.id;

    db.query(sql, [param], (err2, result) => {
      if (err2) return res.status(500).json({ error: err2.message });
      if (result.affectedRows === 0)
        return res.status(404).json({ error: 'Tiket tidak ditemukan atau sudah diproses' });
      
      const ticketCount = result.affectedRows;
      const xpReward = ticketCount * 150;
      
      db.query('SELECT total_xp, level, completed_levels_trivia, completed_levels_labirin FROM users WHERE id = ?', [userId], (err3, userRows) => {
        if (err3 || userRows.length === 0) {
          return res.json({ 
            message: `${ticketCount} tiket berhasil diaktifkan!`, 
            affected: ticketCount,
            xp_given: 0,
            note: 'XP tidak bisa diberikan (user tidak ditemukan)'
          });
        }

        const user = userRows[0];
        const currentXp = user.total_xp || 0;
        const newXp = currentXp + xpReward;

        let newLevel = 1;
        if (newXp >= 2700) newLevel = 10;
        else if (newXp >= 2200) newLevel = 9;
        else if (newXp >= 1750) newLevel = 8;
        else if (newXp >= 1350) newLevel = 7;
        else if (newXp >= 1000) newLevel = 6;
        else if (newXp >= 700) newLevel = 5;
        else if (newXp >= 450) newLevel = 4;
        else if (newXp >= 250) newLevel = 3;
        else if (newXp >= 100) newLevel = 2;

        db.query(
          'UPDATE users SET total_xp = ?, level = ? WHERE id = ?',
          [newXp, newLevel, userId],
          (err4) => {
            if (err4) {
              console.error('Error updating XP:', err4);
              return res.json({ 
                message: `${ticketCount} tiket berhasil diaktifkan!`, 
                affected: ticketCount,
                xp_given: 0,
                note: 'XP tidak bisa diberikan (error update)'
              });
            }

            res.json({ 
              message: `${ticketCount} tiket berhasil diaktifkan! User dapat +${xpReward} XP 🎉`, 
              affected: ticketCount,
              xp_given: xpReward,
              new_xp: newXp,
              new_level: newLevel
            });
          }
        );
      });
    });
  });
};

// ADMIN: DECLINE TRANSAKSI → semua tiket dalam transaksi jadi DECLINED
exports.declineTicket = (req, res) => {
  db.query('SELECT transaction_id FROM tickets WHERE id = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length === 0) return res.status(404).json({ error: 'Tiket tidak ditemukan' });

    const txId = rows[0].transaction_id;
    const sql = txId
      ? "UPDATE tickets SET status = 'DECLINED' WHERE transaction_id = ? AND status = 'PENDING'"
      : "UPDATE tickets SET status = 'DECLINED' WHERE id = ? AND status = 'PENDING'";
    const param = txId || req.params.id;

    db.query(sql, [param], (err2, result) => {
      if (err2) return res.status(500).json({ error: err2.message });
      if (result.affectedRows === 0)
        return res.status(404).json({ error: 'Tiket tidak ditemukan atau sudah diproses' });
      res.json({ message: `${result.affectedRows} tiket berhasil ditolak`, affected: result.affectedRows });
    });
  });
};

// ADMIN: SCAN QR → EXPIRED (USED)
exports.scanTicketAdmin = (req, res) => {
  const sql = `
    SELECT tickets.*, events.event_date
    FROM tickets
    LEFT JOIN events ON (
      SUBSTRING_INDEX(tickets.event_name, ' - ', 1) = events.title
    )
    WHERE tickets.id = ?
  `;
  
  db.query(sql, [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0)
      return res.status(404).json({ error: 'Tiket tidak ditemukan, QR tidak valid!' });

    const ticket = results[0];
    
    if (ticket.event_date) {
      const now = new Date();
      const eventDate = new Date(ticket.event_date);
      if (now > eventDate) {
        db.query("UPDATE tickets SET status = 'EXPIRED' WHERE id = ?", [req.params.id], () => {});
        return res.status(400).json({
          error: 'Tiket sudah kadaluwarsa, event sudah lewat!',
          event_info: ticket.event_name,
          event_date: ticket.event_date,
        });
      }
    }
    
    if (ticket.status === 'PENDING')
      return res.status(400).json({
        error: 'Tiket belum diverifikasi admin, tidak bisa masuk!',
        event_info: ticket.event_name,
      });
    if (ticket.status === 'DECLINED')
      return res.status(400).json({
        error: 'Tiket ini sudah ditolak admin!',
        event_info: ticket.event_name,
      });
    if (ticket.status === 'EXPIRED')
      return res.status(400).json({
        error: 'Tiket sudah kadaluwarsa, sudah pernah digunakan!',
        event_info: ticket.event_name,
      });
    if (ticket.status !== 'ACTIVE')
      return res.status(400).json({
        error: `Status tiket tidak valid: ${ticket.status}`,
        event_info: ticket.event_name,
      });

    db.query("UPDATE tickets SET status = 'EXPIRED' WHERE id = ?", [req.params.id], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({
        status: 'success',
        message: 'Scan berhasil! Tiket telah digunakan.',
        event_info: { name: ticket.event_name, date: ticket.event_date },
      });
    });
  });
};

// ADMIN: SEMUA EVENT (termasuk nonaktif)
exports.getAdminEvents = (req, res) => {
  db.query('SELECT * FROM events ORDER BY id DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    
    const now = new Date();
    results.forEach(event => {
      const eventStartDate = event.event_start_date ? new Date(event.event_start_date) : null;
      const eventEndDate = event.event_end_date ? new Date(event.event_end_date) : eventStartDate;
      
      if (eventEndDate) {
        event.is_expired = now > eventEndDate;
      } else if (eventStartDate) {
        event.is_expired = now > eventStartDate;
      } else {
        event.is_expired = false;
      }
    });
    
    res.json(results);
  });
};

// ADMIN: UPLOAD GAMBAR EVENT
exports.uploadEventImage = (req, res) => {
  if (!req.file)
    return res.status(400).json({ error: 'Tidak ada file gambar yang dikirim!' });
  const imageUrl = buildFileUrl(req.file.filename);
  res.json({ image_url: imageUrl });
};

// ADMIN: TAMBAH EVENT
exports.addEvent = (req, res) => {
  const {
    title, category, event_date, event_start_date, event_end_date,
    open_time, close_time,
    location, latitude, longitude,
    price, regular_start, regular_end,
    early_bird_price, early_bird_start, early_bird_end,
    image_url, description, is_active,
  } = req.body;

  if (!title || !category || !event_date || !location)
    return res.status(400).json({ error: 'Field title, category, event_date, location wajib diisi!' });

  const sql = `
    INSERT INTO events
      (title, category, event_date, event_start_date, event_end_date,
       open_time, close_time,
       location, latitude, longitude,
       price, regular_start, regular_end,
       early_bird_price, early_bird_start, early_bird_end,
       image_url, description, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(sql, [
    title, category, event_date, event_start_date || null, event_end_date || null,
    open_time || null, close_time || null,
    location, latitude || null, longitude || null,
    price || 0, regular_start || null, regular_end || null,
    early_bird_price || null, early_bird_start || null, early_bird_end || null,
    image_url || '', description || '', is_active ?? 1,
  ], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Event berhasil ditambahkan!', id: result.insertId });
  });
};

// ADMIN: UPDATE EVENT
exports.updateEvent = (req, res) => {
  const {
    title, category, event_date, event_start_date, event_end_date,
    open_time, close_time,
    location, latitude, longitude,
    price, regular_start, regular_end,
    early_bird_price, early_bird_start, early_bird_end,
    image_url, description, is_active,
  } = req.body;

  const sql = `
    UPDATE events SET
      title = ?, category = ?, event_date = ?, event_start_date = ?, event_end_date = ?,
      open_time = ?, close_time = ?,
      location = ?, latitude = ?, longitude = ?,
      price = ?, regular_start = ?, regular_end = ?,
      early_bird_price = ?, early_bird_start = ?, early_bird_end = ?,
      image_url = ?, description = ?, is_active = ?
    WHERE id = ?
  `;
  db.query(sql, [
    title, category, event_date, event_start_date || null, event_end_date || null,
    open_time || null, close_time || null,
    location, latitude || null, longitude || null,
    price || 0, regular_start || null, regular_end || null,
    early_bird_price || null, early_bird_start || null, early_bird_end || null,
    image_url || '', description || '', is_active ?? 1,
    req.params.id,
  ], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Event tidak ditemukan' });
    res.json({ message: 'Event berhasil diupdate!' });
  });
};

// ADMIN: HAPUS EVENT
exports.deleteEvent = (req, res) => {
  db.query('SELECT * FROM events WHERE id = ?', [req.params.id], (err, eventResult) => {
    if (err) return res.status(500).json({ error: err.message });
    if (eventResult.length === 0) return res.status(404).json({ error: 'Event tidak ditemukan' });
    
    const event = eventResult[0];
    const now = new Date();
    
    const eventStartDate = event.event_start_date ? new Date(event.event_start_date) : null;
    const eventEndDate = event.event_end_date ? new Date(event.event_end_date) : eventStartDate;
    
    let isEventPassed = false;
    if (eventEndDate) {
      isEventPassed = now > eventEndDate;
    } else if (eventStartDate) {
      isEventPassed = now > eventStartDate;
    }
    
    db.query(
      `SELECT COUNT(*) as ticket_count 
       FROM tickets 
       WHERE SUBSTRING_INDEX(event_name, ' - ', 1) = ?
         AND status IN ('ACTIVE', 'PENDING')`,
      [event.title],
      (err2, countResult) => {
        if (err2) return res.status(500).json({ error: err2.message });
        
        const ticketCount = countResult[0]?.ticket_count || 0;
        
        if (ticketCount > 0 && !isEventPassed) {
          return res.status(400).json({ 
            error: `Tidak bisa menghapus event! Masih ada ${ticketCount} tiket aktif/pending dan event belum berakhir.`,
            suggestion: 'Tunggu sampai event selesai atau gunakan fitur nonaktifkan event (is_active = 0).'
          });
        }
        
        db.query('DELETE FROM events WHERE id = ?', [req.params.id], (err3, result) => {
          if (err3) return res.status(500).json({ error: err3.message });
          if (result.affectedRows === 0)
            return res.status(404).json({ error: 'Event tidak ditemukan' });
          
          let message = 'Event berhasil dihapus!';
          if (ticketCount > 0 && isEventPassed) {
            message += ` (Event sudah berakhir, ${ticketCount} tiket akan tetap tersimpan di riwayat user)`;
          }
          
          res.json({ message });
        });
      }
    );
  });
};

// ADMIN: REVENUE SUMMARY
exports.getRevenueSummary = (req, res) => {
  const sqlTotal = `
    SELECT
      COUNT(CASE WHEN t.status IN ('ACTIVE','EXPIRED','USED') THEN 1 END) AS total_sold,
      COUNT(CASE WHEN t.status = 'PENDING'  THEN 1 END) AS pending_count,
      COUNT(CASE WHEN t.status = 'ACTIVE'   THEN 1 END) AS active_count,
      COUNT(CASE WHEN t.status = 'EXPIRED'  THEN 1 END) AS expired_count,
      COUNT(CASE WHEN t.status = 'DECLINED' THEN 1 END) AS declined_count,
      (
        SELECT COALESCE(SUM(tx_fee), 0) FROM (
          SELECT MAX(service_fee) AS tx_fee
          FROM tickets
          WHERE status IN ('ACTIVE','EXPIRED','USED')
            AND service_fee > 0
          GROUP BY COALESCE(transaction_id, id)
        ) AS fees
      ) AS total_revenue
    FROM tickets t
  `;

  const sqlPerEvent = `
    SELECT
      sub.event_name,
      COUNT(*) AS transaction_count,
      SUM(sub.ticket_count) AS ticket_count,
      SUM(sub.tx_fee) AS revenue
    FROM (
      SELECT
        t.event_name,
        COALESCE(t.transaction_id, t.id) AS tx_id,
        COUNT(*) AS ticket_count,
        MAX(t.service_fee) AS tx_fee
      FROM tickets t
      WHERE t.status IN ('ACTIVE','EXPIRED','USED')
        AND t.service_fee > 0
      GROUP BY COALESCE(t.transaction_id, t.id), t.event_name
    ) AS sub
    GROUP BY sub.event_name
    ORDER BY revenue DESC
  `;

  const sqlRecent = `
    SELECT
      tx.tx_id,
      tx.event_name,
      tx.user_name,
      tx.service_fee,
      tx.total_amount,
      tx.unique_code,
      tx.ticket_price,
      tx.created_at,
      tx.ticket_count
    FROM (
      SELECT
        COALESCE(t.transaction_id, t.id) AS tx_id,
        t.event_name,
        u.full_name AS user_name,
        MAX(t.service_fee) AS service_fee,
        MAX(t.total_amount) AS total_amount,
        MAX(t.unique_code) AS unique_code,
        MAX(t.ticket_price) AS ticket_price,
        MIN(t.created_at) AS created_at,
        COUNT(*) AS ticket_count
      FROM tickets t
      LEFT JOIN users u ON t.user_id = u.id
      WHERE t.status IN ('ACTIVE','EXPIRED','USED')
      GROUP BY COALESCE(t.transaction_id, t.id), t.event_name, u.full_name
    ) AS tx
    ORDER BY tx.created_at DESC
    LIMIT 30
  `;

  const sqlMonthly = `
    SELECT
      DATE_FORMAT(created_at, '%Y-%m') AS month,
      DATE_FORMAT(created_at, '%b %Y') AS month_label,
      COUNT(*) AS transaction_count,
      SUM(ticket_count) AS ticket_count,
      SUM(tx_fee) AS revenue
    FROM (
      SELECT
        COALESCE(t.transaction_id, t.id) AS tx_id,
        MIN(t.created_at) AS created_at,
        COUNT(*) AS ticket_count,
        CASE WHEN t.transaction_id IS NOT NULL THEN MAX(t.service_fee) ELSE 2500 END AS tx_fee
      FROM tickets t
      WHERE t.status IN ('ACTIVE','EXPIRED','USED')
        AND t.created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
      GROUP BY COALESCE(t.transaction_id, t.id)
    ) AS per_tx
    GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
    ORDER BY month ASC
  `;

  db.query(sqlTotal, (err, totalResult) => {
    if (err) return res.status(500).json({ error: err.message });
    db.query(sqlPerEvent, (err2, perEventResult) => {
      if (err2) return res.status(500).json({ error: err2.message });
      db.query(sqlRecent, (err3, recentResult) => {
        if (err3) return res.status(500).json({ error: err3.message });
        db.query(sqlMonthly, (err4, monthlyResult) => {
          if (err4) return res.status(500).json({ error: err4.message });
          const s = totalResult[0];
          res.json({
            total_revenue: parseInt(s.total_revenue) || 0,
            total_sold: parseInt(s.total_sold) || 0,
            pending_count: parseInt(s.pending_count) || 0,
            active_count: parseInt(s.active_count) || 0,
            expired_count: parseInt(s.expired_count) || 0,
            declined_count: parseInt(s.declined_count) || 0,
            per_event: perEventResult,
            recent_transactions: recentResult,
            monthly: monthlyResult,
          });
        });
      });
    });
  });
};
