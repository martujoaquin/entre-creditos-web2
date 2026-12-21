const { createHash } = require('node:crypto');

// Una instancia de Express. Los contadores se reinician al reiniciar el proceso
// y no se comparten entre instancias. El par IP/email evita bloquear una cuenta desde otra IP.
function crearLimiteLogin({ ahora = Date.now, ventana = 60_000, limitePar = 5, limiteIp = 30, maxEntradas = 5000 } = {}) {
    const entradas = new Map();
    let proximaLimpieza = 0;

    function limpiar(tiempo) {
        for (const [clave, entrada] of entradas) {
            if (entrada.vence <= tiempo) entradas.delete(clave);
        }
        proximaLimpieza = tiempo + Math.min(ventana, 10_000);
    }

    return function limiteLogin(req, res, next) {
        const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        // Las solicitudes mal formadas las valida el controlador y no consumen intentos.
        if (!email || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            || typeof req.body?.password !== 'string' || !req.body.password) return next();

        // Usar la conexión directa evita confiar en X-Forwarded-For enviado por el cliente.
        const ip = (req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
        const identificador = createHash('sha256').update(email).digest('hex');
        const claves = ['ip:' + ip, 'par:' + ip + ':' + identificador];
        const limites = [limiteIp, limitePar];
        const tiempo = ahora();
        if (tiempo >= proximaLimpieza) limpiar(tiempo);
        const bloquear = (segundos) => {
            res.set('Retry-After', String(Math.max(1, segundos)));
            return res.status(429).json({ success: false, mensaje: 'Demasiados intentos. Esperá un minuto antes de volver a intentar.' });
        };
        let espera = 0;
        for (let i = 0; i < claves.length; i++) {
            const entrada = entradas.get(claves[i]);
            if (entrada && entrada.vence > tiempo && entrada.fallos + entrada.pendientes >= limites[i]) {
                espera = Math.max(espera, Math.ceil((entrada.vence - tiempo) / 1000));
            }
        }
        if (espera) return bloquear(espera);
        const faltantes = claves.filter((clave) => !entradas.has(clave)).length;
        if (entradas.size + faltantes > maxEntradas) {
            limpiar(tiempo);
            if (entradas.size + claves.filter((clave) => !entradas.has(clave)).length > maxEntradas) {
                return bloquear(Math.ceil(ventana / 1000));
            }
        }
        const reservas = claves.map((clave) => {
            let entrada = entradas.get(clave);
            if (!entrada || entrada.vence <= tiempo) {
                entrada = { fallos: 0, pendientes: 0, vence: tiempo + ventana };
                entradas.set(clave, entrada);
            }
            entrada.pendientes++;
            return entrada;
        });
        let finalizado = false;
        function finalizar(completado) {
            if (finalizado) return;
            finalizado = true;
            reservas.forEach((entrada, i) => {
                entrada.pendientes--;
                if (completado && res.statusCode === 401) entrada.fallos++;
                // Una autenticación válida limpia solo el par, nunca los fallos de otras cuentas de la IP.
                if (completado && res.statusCode === 200 && i === 1) entrada.fallos = 0;
                if (!entrada.fallos && !entrada.pendientes && entradas.get(claves[i]) === entrada) entradas.delete(claves[i]);
            });
        }
        res.once('finish', () => finalizar(true));
        res.once('close', () => finalizar(false));
        next();
    };
}

module.exports = { crearLimiteLogin, limiteLogin: crearLimiteLogin() };
