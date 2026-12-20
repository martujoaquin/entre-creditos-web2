const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

async function authMiddleware(req, res, next) {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            mensaje: 'Se requiere autenticación'
        });
    }

    let decoded;
    try {
        decoded = jwt.verify(authorization.split(' ')[1], process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({
            success: false,
            mensaje: 'Token inválido o expirado'
        });
    }

    try {
        const usuario = await Usuario.findByPk(decoded.id_usuario, {
            attributes: [
                'id_usuario',
                'nombre_completo',
                'email',
                'es_admin',
                'avatar',
                'activo',
                'fecha_registro'
            ]
        });

        if (!usuario || usuario.activo !== 1) {
            return res.status(401).json({
                success: false,
                mensaje: 'Usuario no autorizado'
            });
        }

        req.user = usuario;
    } catch {
        return res.status(500).json({
            success: false,
            mensaje: 'No se pudo verificar la sesión'
        });
    }

    next();
}

module.exports = authMiddleware;
