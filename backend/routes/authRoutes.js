const express = require('express');
const { registrar, login, me } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const { limiteLogin } = require('../middleware/loginRateLimit');

const router = express.Router();

router.post('/register', registrar);
router.post('/login', limiteLogin, login);
router.get('/me', authMiddleware.soloSesion, me);

module.exports = router;
