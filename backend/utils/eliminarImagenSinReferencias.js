const fs = require('fs/promises');
const path = require('path');
const { Pelicula, Usuario } = require('../models');

// Solo se admiten nombres generados por los dos flujos de subida.
const rutaAdministrada = /^uploads\/(peliculas\/pelicula_[a-f0-9]{16}\.(?:jpg|png|webp)|avatars\/avatar_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|png|webp))$/;

async function eliminarImagenSinReferencias(ruta) {
    if (typeof ruta !== 'string' || !rutaAdministrada.test(ruta)) return false;
    const nombre = path.posix.basename(ruta).toLowerCase();

    try {
        const [peliculas, usuarios] = await Promise.all([
            Pelicula.findAll({ attributes: ['imagen'], raw: true }),
            Usuario.findAll({ attributes: ['avatar'], raw: true })
        ]);
        // También se conservan referencias con prefijos de URL o codificación.
        const contieneNombre = (valor) => {
            if (typeof valor !== 'string') return false;
            let texto = valor;
            try { texto = decodeURIComponent(valor); } catch { /* conservar el texto original */ }
            return texto.toLowerCase().includes(nombre);
        };
        if (peliculas.some((pelicula) => contieneNombre(pelicula.imagen))
            || usuarios.some((usuario) => contieneNombre(usuario.avatar))) return false;

        await fs.unlink(path.join(__dirname, '..', ...ruta.split('/')));
        return true;
    } catch {
        // Si no se puede comprobar la referencia o borrar, se conserva el archivo.
        return false;
    }
}

module.exports = { eliminarImagenSinReferencias };
