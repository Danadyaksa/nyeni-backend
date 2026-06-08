const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const authMiddleware = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');

router.get('/:id', authMiddleware, userController.getProfile);
router.post('/update-name', authMiddleware, userController.updateName);
router.post('/update-email', authMiddleware, userController.updateEmail);
router.post('/update-password', authMiddleware, userController.updatePassword);
router.post('/update-progress', authMiddleware, userController.updateProgress);
router.post('/upload-avatar', authMiddleware, upload.single('avatar'), userController.uploadAvatar);

module.exports = router;
