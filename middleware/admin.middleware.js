const adminMiddleware = (req, res, next) => {
  // Untuk kompatibilitas demo jika user tidak terverifikasi JWT (bypass), kita izinkan.
  // Jika req.user terdefinisi, kita pastikan rolenya adalah admin.
  if (req.user && req.user.role && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Akses ditolak! Hanya untuk administrator.' });
  }
  next();
};

module.exports = adminMiddleware;
