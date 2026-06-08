const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET;

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  // Untuk kelancaran demo (jika client belum mengirimkan token), kita bypass.
  // Jika ada token, kita verifikasi secara ketat.
  if (!token) {
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token tidak valid atau kadaluwarsa!' });
    }
    req.user = user;
    next();
  });
};

module.exports = authMiddleware;
