const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const multer = require('multer');
const { upload } = require('../middleware/peliculaUpload');
const { obtenerUsuarios, actualizarUsuario, restablecerPassword } = require('../controllers/usuarioController');

const router = express.Router();

router.get('/', authMiddleware, adminMiddleware, obtenerUsuarios);
router.post('/:id/restablecer-password', authMiddleware, adminMiddleware, restablecerPassword);
router.patch('/:id', authMiddleware, adminMiddleware, (req, res, next) => {
    upload.single('avatar')(req, res, (error) => {
        if (!error) return next();
        const mensaje = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
            ? 'La imagen supera el máximo de 2 MB.'
            : 'Seleccioná una imagen JPG, PNG o WebP válida.';
        return res.status(400).json({ success: false, mensaje });
    });
}, actualizarUsuario);

module.exports = router;
