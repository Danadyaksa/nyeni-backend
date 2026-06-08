const mysql = require('mysql2');

const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME,
});

db.connect((err) => {
  if (err) {
    console.error('❌ Gagal konek ke MySQL Nyeni:', err.message);
    throw err;
  }
  console.log('✅ Berhasil konek ke MySQL Nyeni (Modular)!');
  
  // Set timezone ke WIB (+07:00) supaya created_at tersimpan dan terbaca dengan benar
  db.query("SET time_zone = '+07:00'", (tzErr) => {
    if (tzErr) console.warn('⚠️ Gagal set timezone:', tzErr.message);
    else console.log('🕐 Timezone diset ke WIB (+07:00)');
  });
});

module.exports = db;
