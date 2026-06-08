const db = require('../config/database');

exports.getEvents = (req, res) => {
  const sql = `
    SELECT * FROM events 
    WHERE is_active = 1 
      AND (
        (event_start_date IS NOT NULL AND event_start_date >= CURDATE())
        OR 
        (event_end_date IS NOT NULL AND event_end_date >= CURDATE())
        OR
        (event_start_date IS NULL AND event_end_date IS NULL)
      )
    ORDER BY id DESC
  `;
  
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
};

exports.getEventDetail = (req, res) => {
  db.query('SELECT * FROM events WHERE id = ?', [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0)
      return res.status(404).json({ message: 'Acara tidak ditemukan' });

    let event = results[0];
    const now = new Date();
    
    const eventStartDate = event.event_start_date ? new Date(event.event_start_date) : null;
    const eventEndDate = event.event_end_date ? new Date(event.event_end_date) : eventStartDate;
    
    let isEventPassed = false;
    if (eventEndDate) {
      isEventPassed = now > eventEndDate;
    } else if (eventStartDate) {
      isEventPassed = now > eventStartDate;
    }
    
    if (isEventPassed && event.is_active === 1) {
      return res.status(410).json({ 
        message: 'Event sudah berakhir',
        event_name: event.title,
        event_date: event.event_date 
      });
    }
    
    const deadline = event.early_bird_deadline
      ? new Date(event.early_bird_deadline)
      : new Date(0);
    const normalPrice = event.price;
    const earlyPrice = normalPrice * 0.7;
    const isEarlyActive = now <= deadline;

    event.ticket_options = [
      {
        type: 'Early Bird',
        price: earlyPrice,
        status: isEarlyActive ? 'AVAILABLE' : 'SOLD OUT',
        desc: 'Diskon 30% (Sisa waktu terbatas)',
      },
      {
        type: 'Reguler',
        price: normalPrice,
        status: isEarlyActive ? 'LOCKED' : 'AVAILABLE',
        desc: 'Harga reguler acara',
      },
    ];

    if (isEventPassed) {
      event.ticket_options.forEach((opt) => (opt.status = 'EXPIRED'));
    }

    res.json(event);
  });
};

exports.getRecommendations = (req, res) => {
  const userId = req.params.userId;
  console.log(`📊 Fetching recommendations for user ${userId}`);

  const categoryQuery = `
    SELECT e.category, COUNT(*) as count
    FROM tickets t
    JOIN events e ON (
      t.event_name LIKE CONCAT(e.title, '%')
      OR e.title LIKE CONCAT(SUBSTRING_INDEX(t.event_name, ' - ', 1), '%')
    )
    WHERE t.user_id = ? AND t.status IN ('ACTIVE', 'USED')
    GROUP BY e.category
    ORDER BY count DESC
    LIMIT 1
  `;

  db.query(categoryQuery, [userId], (err, categoryResults) => {
    if (err) {
      console.error('❌ Category query error:', err.message);
      return res.status(500).json({ error: err.message });
    }

    if (categoryResults.length > 0 && categoryResults[0].category) {
      const favoriteCategory = categoryResults[0].category;
      
      const recommendQuery = `
        SELECT * FROM events
        WHERE category = ? AND is_active = 1
        ORDER BY created_at DESC
        LIMIT 5
      `;

      db.query(recommendQuery, [favoriteCategory], (err2, events) => {
        if (err2) {
          console.error('❌ Recommend query error:', err2.message);
          return res.status(500).json({ error: err2.message });
        }

        return res.json({
          hasHistory: true,
          category: favoriteCategory,
          message: `Berdasarkan riwayat pembelian kamu, BAGAS merekomendasikan event kategori ${favoriteCategory}`,
          events: events,
        });
      });
    } else {
      getFallbackRecommendations(res);
    }
  });
};

function getFallbackRecommendations(res) {
  const fallbackQuery = `
    SELECT * FROM events
    WHERE is_active = 1
    ORDER BY created_at DESC
    LIMIT 5
  `;

  db.query(fallbackQuery, (err, events) => {
    if (err) {
      console.error('❌ Fallback query error:', err.message);
      return res.status(500).json({ error: err.message });
    }

    return res.json({
      hasHistory: false,
      category: null,
      message: 'BAGAS merekomendasikan event terbaru minggu ini:',
      events: events,
    });
  });
}
