const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const authMiddleware = require('../middleware/auth.middleware');
const adminMiddleware = require('../middleware/admin.middleware');
const upload = require('../middleware/upload.middleware');

// Amankan seluruh rute admin
router.use(authMiddleware);
router.use(adminMiddleware);

router.get('/tickets', adminController.getAdminTickets);
router.get('/tickets/pending', adminController.getAdminPendingTickets);
router.put('/tickets/:id/accept', adminController.acceptTicket);
router.put('/tickets/:id/decline', adminController.declineTicket);
router.put('/tickets/:id/scan', adminController.scanTicketAdmin);
router.get('/events', adminController.getAdminEvents);
router.post('/events/upload-image', upload.single('image'), adminController.uploadEventImage);
router.post('/events', adminController.addEvent);
router.put('/events/:id', adminController.updateEvent);
router.delete('/events/:id', adminController.deleteEvent);
router.get('/revenue', adminController.getRevenueSummary);

module.exports = router;
