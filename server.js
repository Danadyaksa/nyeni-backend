require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

app.use(express.json());
app.use(cors());

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// IMPOR DAN REGISTRASI RUTE MODULAR
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/user', require('./routes/user.routes'));
app.use('/api/events', require('./routes/event.routes'));
app.use('/api/tickets', require('./routes/ticket.routes'));
app.use('/api/feedbacks', require('./routes/feedback.routes'));
app.use('/api/admin', require('./routes/admin.routes'));

const eventController = require('./controllers/event.controller');
app.get('/api/recommendations/:userId', eventController.getRecommendations);

app.use((err, req, res, next) => {
  console.error('❌ Terjadi error pada server:', err.stack || err.message);
  res.status(500).json({ error: 'Terjadi kesalahan internal pada server!' });
});

// JALANKAN SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server modular berjalan di http://localhost:${PORT}`);
});
