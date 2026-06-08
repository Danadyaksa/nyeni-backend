const db = require('../config/database');
const bcrypt = require('bcrypt');

function buildFileUrl(filename) {
  return `/uploads/${filename}`;
}

exports.getProfile = (req, res) => {
  db.query('SELECT * FROM users WHERE id = ?', [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    const user = results[0];
    if (user) delete user.password;
    res.json(user);
  });
};

exports.updateName = (req, res) => {
  const { id, full_name } = req.body;
  db.query('UPDATE users SET full_name = ? WHERE id = ?', [full_name, id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ status: 'success', message: 'Nama berhasil diubah!' });
  });
};

exports.updateEmail = (req, res) => {
  const { id, email } = req.body;
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    return res.status(400).json({ error: 'Format email tidak valid!' });
  }
  
  db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length > 0) {
      return res.status(400).json({ error: 'Email sudah digunakan oleh user lain!' });
    }
    
    db.query('UPDATE users SET email = ? WHERE id = ?', [email, id], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({ status: 'success', message: 'Email berhasil diubah!' });
    });
  });
};

exports.updatePassword = async (req, res) => {
  const { id, password } = req.body;
  
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password minimal 6 karakter!' });
  }
  
  const hashedPassword = await bcrypt.hash(password, 10);
  db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ status: 'success', message: 'Password berhasil diubah!' });
  });
};

exports.updateProgress = (req, res) => {
  const { id, total_xp, level, completed_levels_trivia, completed_levels_labirin } = req.body;
  const sql = `UPDATE users SET total_xp = ?, level = ?, completed_levels_trivia = ?, completed_levels_labirin = ? WHERE id = ?`;
  db.query(sql, [total_xp, level, completed_levels_trivia, completed_levels_labirin, id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ status: 'success', message: 'Progress berhasil disimpan!' });
  });
};

exports.uploadAvatar = (req, res) => {
  const userId = req.body.id;
  if (!req.file)
    return res.status(400).json({ error: 'Tidak ada file gambar yang dikirim!' });

  const avatarUrl = buildFileUrl(req.file.filename);
  db.query('UPDATE users SET avatar_url = ? WHERE id = ?', [avatarUrl, userId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ status: 'success', message: 'Avatar berhasil diupdate!', avatar_url: avatarUrl });
  });
};
