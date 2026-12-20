const express = require('express');
const multer = require('multer');
const authMiddleware = require('../middleware/authMiddleware');
const { upload } = require('../middleware/peliculaUpload');
const { obtenerPerfil, actualizarPerfil, cambiarPassword } = require('../controllers/perfilController');

const router = express.Router();

router.get('/', authMiddleware, obtenerPerfil);
router.patch('/', authMiddleware, (req, res, next) => {
    upload.single('avatar')(req, res, (error) => {
        if (!error) return next();
        const message = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
            ? 'La imagen supera el máximo de 2 MB.'
            : 'Seleccioná una imagen JPG, PNG o WebP válida.';
        return res.status(400).json({ success: false, mensaje: message });
    });
}, actualizarPerfil);
router.patch('/password', authMiddleware.soloSesion, cambiarPassword);

module.exports = router;
