const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

async function verificarSesion(req, res, next, permitirCambio) {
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
        if (!decoded || !Number.isSafeInteger(decoded.id_usuario) || decoded.id_usuario < 1) {
            return res.status(401).json({ success: false, mensaje: 'Token inválido o expirado' });
        }
        const versionToken = decoded.version_sesion === undefined ? 0 : decoded.version_sesion;
        if (!Number.isSafeInteger(versionToken) || versionToken < 0) {
            return res.status(401).json({ success: false, mensaje: 'Token inválido o expirado' });
        }
        const usuario = await Usuario.findByPk(decoded.id_usuario, {
            attributes: [
                'id_usuario',
                'nombre_completo',
                'email',
                'es_admin',
                'avatar',
                'activo',
                'debe_cambiar_password',
                'version_sesion',
                'fecha_registro'
            ]
        });

        if (!usuario || usuario.activo !== 1 || usuario.version_sesion !== versionToken) {
            return res.status(401).json({
                success: false,
                mensaje: 'Usuario no autorizado'
            });
        }

        if (usuario.debe_cambiar_password && !permitirCambio) {
            return res.status(403).json({
                success: false,
                codigo: 'PASSWORD_CHANGE_REQUIRED',
                mensaje: 'Debés cambiar tu contraseña para continuar.'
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

function authMiddleware(req, res, next) {
    return verificarSesion(req, res, next, false);
}

// Usar únicamente en /auth/me y PATCH /perfil/password.
authMiddleware.soloSesion = (req, res, next) => verificarSesion(req, res, next, true);

module.exports = authMiddleware;
