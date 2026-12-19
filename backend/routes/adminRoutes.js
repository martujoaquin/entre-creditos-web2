const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const { obtenerResumen } = require('../controllers/adminDashboardController');

const router = express.Router();

router.get('/dashboard', authMiddleware, adminMiddleware, obtenerResumen);

module.exports = router;
