const jwt = require('jsonwebtoken');

function emitirToken(usuario) {
    return jwt.sign({
        id_usuario: usuario.id_usuario,
        es_admin: usuario.es_admin,
        version_sesion: usuario.version_sesion
    }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
}

module.exports = { emitirToken };
