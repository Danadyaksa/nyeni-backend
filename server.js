require('dotenv').config(); // Wajib paling atas untuk membaca file .env
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
const multer = require('multer');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(cors());

// Buat folder uploads bisa diakses publik (mirip public bucket Supabase)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rahasia untuk token login (Sekarang aman, tersembunyi di file .env)
const JWT_SECRET = process.env.JWT_SECRET; 

// Koneksi Database (Sekarang aman, tersembunyi di file .env)
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS || '', 
    database: process.env.DB_NAME
});

db.connect((err) => {
    if (err) throw err;
    console.log('✅ Berhasil konek ke MySQL Nyeni!');
});

// ==========================================
// 1. API REGISTER
// ==========================================
app.post('/api/auth/register', async (req, res) => {
    const { email, password, full_name } = req.body;
    
    // Hash password biar aman
    const hashedPassword = await bcrypt.hash(password, 10);
    // Bikin UUID/ID unik untuk user
    const userId = crypto.randomUUID();

    const sql = "INSERT INTO users (id, email, password, full_name) VALUES (?, ?, ?, ?)";
    db.query(sql, [userId, email, hashedPassword, full_name], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: "Email sudah terdaftar!" });
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: "Registrasi berhasil!", user_id: userId });
    });
});

// ==========================================
// 2. API LOGIN
// ==========================================
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;

    const sql = "SELECT * FROM users WHERE email = ?";
    db.query(sql, [email], async (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length === 0) return res.status(401).json({ error: "Email tidak ditemukan!" });

        const user = results[0];
        
        // Cek kecocokan password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(401).json({ error: "Password salah!" });

        // Bikin token sesi login (berlaku 7 hari)
        const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

        // Jangan kirim password kembali ke frontend
        delete user.password; 
        
        res.json({ message: "Login berhasil!", token: token, user: user });
    });
});

// ==========================================
// API UNTUK UPDATE PROGRESS GAME & XP
// ==========================================
app.post('/api/user/update-progress', (req, res) => {
    const { id, total_xp, level, completed_levels_trivia, completed_levels_labirin } = req.body;

    const sql = `
        UPDATE users 
        SET total_xp = ?, level = ?, completed_levels_trivia = ?, completed_levels_labirin = ? 
        WHERE id = ?
    `;

    db.query(sql, [total_xp, level, completed_levels_trivia, completed_levels_labirin, id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ status: "success", message: "Progress berhasil disimpan!" });
    });
});

// ==========================================
// API UNTUK AMBIL DATA PROFILE
// ==========================================
app.get('/api/user/:id', (req, res) => {
    const sql = "SELECT * FROM users WHERE id = ?";
    db.query(sql, [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results[0]);
    });
});

// ==========================================
// API UNTUK UPDATE NAMA
// ==========================================
app.post('/api/user/update-name', (req, res) => {
    const { id, full_name } = req.body;

    const sql = "UPDATE users SET full_name = ? WHERE id = ?";
    db.query(sql, [full_name, id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ status: "success", message: "Nama berhasil diubah!" });
    });
});

// ==========================================
// API UNTUK SIMPAN REKOR LABIRIN
// ==========================================
app.post('/api/game/save-score', (req, res) => {
    const { user_id, username, game_name, level, best_time } = req.body;

    // Cek apakah user udah punya rekor di level ini
    const sqlCheck = "SELECT * FROM game_scores WHERE user_id = ? AND game_name = ? AND level = ?";
    db.query(sqlCheck, [user_id, game_name, level], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });

        if (results.length === 0) {
            // Kalau belum pernah main, INSERT rekor baru
            const sqlInsert = "INSERT INTO game_scores (user_id, username, game_name, level, best_time) VALUES (?, ?, ?, ?, ?)";
            db.query(sqlInsert, [user_id, username, game_name, level, best_time], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: "Rekor pertama disimpan!" });
            });
        } else {
            // Kalau udah pernah main, cek apakah lebih cepat?
            if (best_time < results[0].best_time) {
                const sqlUpdate = "UPDATE game_scores SET best_time = ? WHERE id = ?";
                db.query(sqlUpdate, [best_time, results[0].id], (err) => {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ message: "Rekor lama terpecahkan!" });
                });
            } else {
                res.json({ message: "Waktu tidak memecahkan rekor." });
            }
        }
    });
});

// ==========================================
// KONFIGURASI MULTER & FOLDER UPLOAD
// ==========================================
if (!fs.existsSync('./uploads')) {
    fs.mkdirSync('./uploads');
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        cb(null, 'avatar-' + Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// ==========================================
// API UNTUK UPLOAD AVATAR (FOTO PROFIL)
// ==========================================
app.post('/api/user/upload-avatar', upload.single('avatar'), (req, res) => {
    const userId = req.body.id;
    
    if (!req.file) {
        return res.status(400).json({ error: "Tidak ada file gambar yang dikirim!" });
    }

    // Bikin URL lokal untuk gambar yang barusan diupload
    const PORT = process.env.PORT || 3000;
    const avatarUrl = `http://localhost:${PORT}/uploads/${req.file.filename}`;

    // Simpan link gambarnya ke MySQL
    const sql = "UPDATE users SET avatar_url = ? WHERE id = ?";
    db.query(sql, [avatarUrl, userId], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ status: "success", message: "Avatar berhasil diupdate!", avatar_url: avatarUrl });
    });
});

// ==========================================
// JALANKAN SERVER
// ==========================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
});