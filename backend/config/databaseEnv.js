function leerConfiguracionDatabase(env) {
    const requeridas = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
    const faltantes = requeridas.filter((clave) => typeof env[clave] !== 'string'
        || (clave !== 'DB_PASSWORD' && !env[clave].trim()));
    if (faltantes.length) {
        throw new Error('Falta configurar la conexión MySQL: ' + faltantes.join(', '));
    }
    const puerto = Number(env.DB_PORT);
    if (!/^\d+$/.test(env.DB_PORT) || !Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
        throw new Error('DB_PORT debe ser un puerto válido');
    }
    if (env.NODE_ENV === 'production' && (env.DB_USER.trim().toLowerCase() === 'root' || !env.DB_PASSWORD)) {
        throw new Error('En producción se requiere un usuario MySQL no root con contraseña');
    }
    return {
        host: env.DB_HOST.trim(), port: puerto, database: env.DB_NAME.trim(),
        username: env.DB_USER.trim(), password: env.DB_PASSWORD
    };
}

module.exports = { leerConfiguracionDatabase };
