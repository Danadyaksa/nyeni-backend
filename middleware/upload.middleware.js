const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Pastikan folder uploads ada
if (!fs.existsSync('./uploads')) {
  fs.mkdirSync('./uploads');
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    // Berikan nama file unik dengan prefix sesuai jenis upload
    const prefix = file.fieldname === 'avatar' ? 'avatar-' : 'event-';
    cb(null, prefix + Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

module.exports = upload;
