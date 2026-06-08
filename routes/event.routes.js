const express = require('express');
const router = express.Router();
const eventController = require('../controllers/event.controller');

router.get('/', eventController.getEvents);
router.get('/:id', eventController.getEventDetail);

module.exports = router;
