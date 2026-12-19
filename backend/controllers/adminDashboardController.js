const { Pelicula, Genero, Usuario, Resena } = require('../models');

const obtenerResumen = async (req, res) => {
    try {
        const [peliculas_activas, generos, usuarios, resenas] = await Promise.all([
            Pelicula.count({ where: { activo: 1 } }),
            Genero.count(),
            Usuario.count(),
            Resena.count({
                include: [{
                    model: Pelicula,
                    as: 'pelicula',
                    attributes: [],
                    required: true,
                    where: { activo: 1 }
                }]
            })
        ]);

        return res.json({ peliculas_activas, generos, usuarios, resenas });
    } catch {
        return res.status(500).json({ mensaje: 'No se pudieron cargar las métricas.' });
    }
};

module.exports = { obtenerResumen };
