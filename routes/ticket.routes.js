const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticket.controller');
const authMiddleware = require('../middleware/auth.middleware');

router.post('/checkout-bulk', authMiddleware, ticketController.checkoutBulk);
router.post('/checkout', authMiddleware, ticketController.checkoutSingle);
router.get('/my-tickets/:user_id', authMiddleware, ticketController.getMyTickets);
router.post('/scan', ticketController.scanTicket);

module.exports = router;
