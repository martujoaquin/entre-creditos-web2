const { test } = require('node:test');
const assert = require('node:assert/strict');
const sequelize = require('../config/database');
const { Resena, Pelicula, Usuario, ResenaCompartida } = require('../models');
const reviews = require('../controllers/resenaController');
const shared = require('../controllers/resenaCompartidaController');

async function call(handler, user, params = {}, body = {}) {
    const result = { status: 200 };
    const res = {
        status(code) { result.status = code; return this; },
        json(data) { result.data = data; return this; }
    };
    await handler({ user, params, body }, res);
    return result;
}

test('archivo derivado de la película y reactivación con modelos simulados', async () => {
    const originals = [];
    const stub = (object, key, fn) => {
        originals.push([object, key, object[key]]);
        object[key] = fn;
    };
    const movie = { id_pelicula: 7, titulo: 'Película de prueba', activo: 1 };
    const author = { id_usuario: 1, es_admin: 0 };
    const member = { id_usuario: 2, es_admin: 0 };
    const admin = { id_usuario: 3, es_admin: 1 };
    let edits = 0;
    let deletes = 0;
    const review = {
        id_resena: 9, id_usuario: 1, id_pelicula: 7, pelicula: movie,
        contenido: 'Contenido de prueba', puntuacion: 4,
        async update(values) { edits++; Object.assign(this, values); },
        async reload() {},
        async destroy() { deletes++; }
    };
    const shares = [{ id_compartida: 11, id_resena: 9, id_usuario_remitente: 1, id_usuario_destino: 2 }];
    try {
        stub(Pelicula, 'findByPk', async () => movie);
        stub(Resena, 'findByPk', async () => review);
        stub(Resena, 'findOne', async () => review);
        stub(Resena, 'findAll', async (options) => {
            if (options.where?.id_usuario) {
                assert.ok(options.include[0].attributes.includes('activo'));
                return options.where.id_usuario === 1 ? [review] : [];
            }
            const include = options.include.find((item) => item.as === 'pelicula');
            if (!include.where) return [review];
            assert.equal(include.where.activo, 1);
            return movie.activo === 1 ? [review] : [];
        });
        stub(Usuario, 'findAll', async () => [{ id_usuario: 2 }]);
        stub(ResenaCompartida, 'findAll', async (options) => {
            if (options.where.id_resena) return shares;
            const reviewInclude = options.include.find((item) => item.as === 'resena');
            assert.equal(reviewInclude.required, true);
            const movieInclude = reviewInclude.include.find((item) => item.as === 'pelicula');
            assert.equal(movieInclude.required, true);
            assert.equal(movieInclude.where.activo, 1);
            return movie.activo === 1 ? shares.map((item) => ({ ...item, resena: review })) : [];
        });
        stub(sequelize, 'transaction', async () => ({ commit: async () => {}, rollback: async () => {} }));
        stub(ResenaCompartida, 'bulkCreate', async () => { throw new Error('No debe duplicarse'); });

        assert.equal((await call(reviews.obtenerResenasPorPelicula, member, { id: '7' })).data.resenas.length, 1);
        assert.equal((await call(reviews.obtenerResenasLanding)).data.resenas.length, 1);
        assert.equal((await call(reviews.obtenerResena, author, { id: '9' })).status, 200);
        assert.equal((await call(reviews.obtenerResena, member, { id: '9' })).status, 403);
        assert.equal((await call(shared.obtenerCompartidas, member)).data.compartidas.length, 1);
        const shareBody = { id_resena: 9, destinatarios: [2, 2] };
        assert.deepEqual((await call(shared.compartirResena, author, {}, shareBody)).data.compartidos, []);

        movie.activo = 0;
        assert.equal((await call(reviews.obtenerResenasPorPelicula, member, { id: '7' })).status, 404);
        assert.equal((await call(reviews.obtenerResenasLanding)).data.resenas.length, 0);
        assert.equal((await call(reviews.obtenerMisResenas, author)).data.resenas[0].pelicula.activo, 0);
        assert.equal((await call(reviews.obtenerResena, author, { id: '9' })).status, 200);
        assert.equal((await call(reviews.obtenerResena, admin, { id: '9' })).status, 200);
        assert.equal((await call(reviews.obtenerResena, member, { id: '9' })).status, 404);
        assert.equal((await call(reviews.crearResena, author, {}, { id_pelicula: 7, contenido: 'Texto', puntuacion: 4 })).status, 400);
        assert.equal((await call(reviews.actualizarResena, author, { id: '9' }, { contenido: 'Cambio' })).status, 409);
        assert.equal((await call(shared.compartirResena, author, {}, shareBody)).status, 404);
        assert.equal((await call(shared.obtenerCompartidas, member)).data.compartidas.length, 0);
        assert.equal((await call(reviews.obtenerResenasAdmin, admin)).data.resenas.length, 1);
        assert.equal(edits, 0);
        assert.equal(deletes, 0);
        assert.equal(shares.length, 1);

        movie.activo = 1;
        assert.equal((await call(shared.obtenerCompartidas, member)).data.compartidas.length, 1);
        assert.equal((await call(reviews.obtenerResenasPorPelicula, member, { id: '7' })).data.resenas.length, 1);
        assert.equal((await call(reviews.crearResena, author, {}, { id_pelicula: 7, contenido: 'Texto', puntuacion: 4 })).status, 409);
        assert.deepEqual((await call(shared.compartirResena, author, {}, shareBody)).data.compartidos, []);
        assert.equal((await call(reviews.actualizarResena, member, { id: '9' }, { contenido: 'Cambio' })).status, 403);
        assert.equal((await call(reviews.actualizarResena, author, { id: '9' }, { contenido: 'Cambio' })).status, 200);
        assert.equal(edits, 1);
        assert.equal(shares.length, 1);
        movie.activo = 0;
        assert.equal((await call(reviews.eliminarResena, member, { id: '9' })).status, 403);
        assert.equal((await call(reviews.eliminarResena, author, { id: '9' })).status, 200);
        assert.equal(deletes, 1);
    } finally {
        for (const [object, key, original] of originals.reverse()) object[key] = original;
    }
});
