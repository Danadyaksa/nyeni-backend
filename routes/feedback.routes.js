const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedback.controller');
const authMiddleware = require('../middleware/auth.middleware');

router.get('/', feedbackController.getFeedbacks);
router.post('/', authMiddleware, feedbackController.createFeedback);

module.exports = router;
