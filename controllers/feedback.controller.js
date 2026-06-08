const db = require('../config/database');

exports.getFeedbacks = (req, res) => {
  db.query('SELECT * FROM tpm_feedbacks ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
};

exports.createFeedback = (req, res) => {
  const { user_id, username, feedback, rating } = req.body;
  if (!feedback || feedback.trim() === '')
    return res.status(400).json({ error: 'Feedback tidak boleh kosong!' });

  const sql =
    'INSERT INTO tpm_feedbacks (user_id, username, feedback, rating) VALUES (?, ?, ?, ?)';
  db.query(sql, [user_id, username, feedback, rating || 5.0], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ status: 'success', message: 'Kritik & Saran berhasil dikirim!' });
  });
};
