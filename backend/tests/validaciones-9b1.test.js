const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { Usuario, Pelicula, Genero } = require('../models');
const { registrar, login } = require('../controllers/authController');
const { actualizarUsuario } = require('../controllers/usuarioController');
const { crearPelicula, actualizarPelicula } = require('../controllers/peliculaController');
const { crearGenero, actualizarGenero } = require('../controllers/generoController');

// Los controladores reciben modelos simulados. No se abre una conexión a MySQL.
async function call(handler, body, params = {}) {
    const result = { status: 200 };
    const res = {
        status(code) { result.status = code; return this; },
        json(data) { result.data = data; return this; }
    };
    await handler({ body, params }, res);
    return result;
}

test('límites de validación 9B.1 con modelos simulados', async () => {
    const originals = [];
    const stub = (model, key, fn) => {
        originals.push([model, key, model[key]]);
        model[key] = fn;
    };
    const secret = process.env.JWT_SECRET;
    const expires = process.env.JWT_EXPIRES_IN;
    process.env.JWT_SECRET = 'secreto-exclusivo-de-pruebas';
    process.env.JWT_EXPIRES_IN = '1h';
    try {
        const password = 'A1!' + 'é'.repeat(34) + 'x';
        assert.equal(Buffer.byteLength(password), 72);
        const hash = await bcrypt.hash(password, 4);
        stub(Usuario, 'findOne', async () => ({
            id_usuario: 1, password_hash: hash, activo: 1, es_admin: 0, version_sesion: 0
        }));
        assert.equal((await call(login, { email: 'prueba@example.test', password })).status, 200);
        assert.equal((await call(login, { email: 'prueba@example.test', password: 'incorrecta' })).status, 401);
        // Compatibilidad con contraseñas históricas de más de 72 bytes.
        assert.equal((await call(login, { email: 'prueba@example.test', password: password + 'x' })).status, 200);
        assert.equal((await call(registrar, {
            nombre_completo: 'Nombre Prueba', email: 'prueba@example.test',
            password: password + 'x', confirm_password: password + 'x'
        })).status, 400);
        assert.equal((await call(login, { email: 'a'.repeat(138) + '@example.test', password })).status, 400);

        const email = 'a'.repeat(137) + '@example.test';
        const name = 'A'.repeat(49) + ' ' + 'B'.repeat(50);
        assert.equal(email.length, 150);
        assert.equal(name.length, 100);
        stub(Usuario, 'findOne', async () => null);
        stub(Usuario, 'create', async () => ({}));
        assert.equal((await call(registrar, { nombre_completo: name, email, password, confirm_password: password })).status, 201);
        assert.equal((await call(registrar, { nombre_completo: name + 'B', email, password, confirm_password: password })).status, 400);
        assert.equal((await call(registrar, { nombre_completo: name, email: 'a' + email, password, confirm_password: password })).status, 400);
        assert.equal((await call(actualizarUsuario, { email: 'a' + email }, { id: '1' })).status, 400);
        assert.equal((await call(actualizarUsuario, { nombre_completo: name + 'B' }, { id: '1' })).status, 400);

        stub(Genero, 'findByPk', async () => ({ id_genero: 1, save: async () => {} }));
        stub(Genero, 'findOne', async () => null);
        stub(Genero, 'create', async (data) => data);
        assert.equal((await call(crearGenero, { nombre: 'G'.repeat(80) })).status, 201);
        assert.equal((await call(crearGenero, { nombre: 'G'.repeat(81) })).status, 400);
        assert.equal((await call(actualizarGenero, { nombre: 'G'.repeat(81) }, { id: '1' })).status, 400);
        stub(Genero, 'findOne', async () => ({ id_genero: 2 }));
        assert.equal((await call(crearGenero, { nombre: 'Duplicado' })).status, 409);
        assert.equal((await call(actualizarGenero, { nombre: 'Duplicado' }, { id: '1' })).status, 409);

        const movie = { titulo: 'T'.repeat(150), director: 'D'.repeat(120), anio: 2000, id_genero: 1, sinopsis: 'Sinopsis' };
        stub(Pelicula, 'findOne', async () => null);
        stub(Pelicula, 'create', async (data) => ({ ...data, reload: async () => {} }));
        let changes;
        stub(Pelicula, 'findByPk', async () => ({
            ...movie, activo: 1, update: async (data) => { changes = data; }, reload: async () => {}
        }));
        assert.equal((await call(crearPelicula, movie)).status, 201);
        for (const invalid of [{ titulo: movie.titulo + 'T' }, { director: movie.director + 'D' }, { sinopsis: '' }, { sinopsis: '   ' }]) {
            assert.equal((await call(crearPelicula, { ...movie, ...invalid })).status, 400);
            assert.equal((await call(actualizarPelicula, invalid, { id: '1' })).status, 400);
        }
        assert.equal((await call(actualizarPelicula, { sinopsis: '  Nueva  ' }, { id: '1' })).status, 200);
        assert.deepEqual(changes, { sinopsis: 'Nueva' });
        assert.equal((await call(actualizarPelicula, { activo: 0 }, { id: '1' })).status, 200);
        assert.deepEqual(changes, { activo: 0 });
    } finally {
        for (const [model, key, original] of originals.reverse()) model[key] = original;
        if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret;
        if (expires === undefined) delete process.env.JWT_EXPIRES_IN; else process.env.JWT_EXPIRES_IN = expires;
    }
});
