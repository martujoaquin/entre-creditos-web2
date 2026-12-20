const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Usuario } = require('../models');
const authRoutes = require('../routes/authRoutes');
const usuarioRoutes = require('../routes/usuarioRoutes');
const perfilRoutes = require('../routes/perfilRoutes');
const adminRoutes = require('../routes/adminRoutes');
const generoRoutes = require('../routes/generoRoutes');

test('restablecimiento y sesiones con modelo simulado', async () => {
    process.env.JWT_SECRET = 'solo-pruebas-aisladas';
    process.env.JWT_EXPIRES_IN = '1h';
    const hash = await bcrypt.hash('Inicial1!', 4);
    const users = new Map([1, 2, 3, 4, 5, 6].map((id) => [id, {
        id_usuario: id, nombre_completo: 'Usuario Prueba', email: 'prueba' + id + '@example.test',
        password_hash: hash, es_admin: id === 1 ? 1 : 0, activo: id === 5 ? 0 : 1,
        avatar: 'avatar-prueba', debe_cambiar_password: 0, version_sesion: 0
    }]));
    const original = { findByPk: Usuario.findByPk, findOne: Usuario.findOne, update: Usuario.update };
    let fallo = false;
    Usuario.findByPk = async (id, options = {}) => {
        if (fallo) throw new Error('fallo simulado');
        const row = users.get(Number(id));
        if (!row) return null;
        const copy = options.attributes
            ? Object.fromEntries(options.attributes.map((key) => [key, row[key]]))
            : { ...row };
        return { ...copy, get: () => copy };
    };
    Usuario.findOne = async ({ where }) => {
        const row = [...users.values()].find((u) => u.email === where.email);
        return row ? { ...row } : null;
    };
    Usuario.update = async (changes, { where }) => {
        if (fallo) throw new Error('fallo simulado');
        const row = users.get(where.id_usuario);
        if (!row || Object.entries(where).some(([key, value]) => row[key] !== value)) return [0];
        Object.assign(row, changes);
        return [1];
    };
    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/usuarios', usuarioRoutes);
    app.use('/api/perfil', perfilRoutes);
    app.use('/api/admin', adminRoutes);
    app.use('/api/generos', generoRoutes);
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const request = async (path, token, body, method = 'POST') => {
        const response = await fetch(base + '/api' + path, {
            method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
            ...(body ? { body: JSON.stringify(body) } : {})
        });
        return { status: response.status, headers: response.headers, data: await response.json() };
    };
    const login = (id, password) => request('/auth/login', null, { email: 'prueba' + id + '@example.test', password });
    const get = (path, token) => request(path, token, null, 'GET');
    const reset = (id, token) => request('/usuarios/' + id + '/restablecer-password', token);
    const change = (token, body) => request('/perfil/password', token, body, 'PATCH');
    try {
        const admin = (await login(1, 'Inicial1!')).data.token;
        const normal = (await login(2, 'Inicial1!')).data.token;
        assert.equal(jwt.decode(normal).version_sesion, 0);
        const legacy = jwt.sign({ id_usuario: 2, es_admin: 0 }, process.env.JWT_SECRET, { expiresIn: '1h' });
        assert.equal((await get('/auth/me', legacy)).status, 200);
        assert.equal((await reset(3, normal)).status, 403);
        assert.equal((await reset(1, admin)).status, 400);
        assert.equal((await reset(999, admin)).status, 404);
        const results = await Promise.all([reset(2, admin), reset(2, admin)]);
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 429]);
        const success = results.find((r) => r.status === 200);
        const temporal = success.data.password_temporal;
        assert.equal(success.headers.get('cache-control'), 'no-store');
        assert.match(temporal, /[A-Z]/);
        assert.match(temporal, /[0-9]/);
        assert.match(temporal, /[^A-Za-z0-9]/);
        assert.ok(temporal.length >= 8 && Buffer.byteLength(temporal) <= 72);
        assert.ok(await bcrypt.compare(temporal, users.get(2).password_hash));
        assert.deepEqual([users.get(2).activo, users.get(2).es_admin, users.get(2).avatar], [1, 0, 'avatar-prueba']);
        assert.deepEqual(Object.keys(success.data).sort(), ['password_temporal', 'success']);
        assert.equal((await reset(2, admin)).status, 429);
        assert.equal((await get('/auth/me', normal)).status, 401);
        assert.equal((await get('/auth/me', legacy)).status, 401);
        const pending = await login(2, temporal);
        const pendingToken = pending.data.token;
        assert.equal(pending.data.usuario.debe_cambiar_password, true);
        assert.equal(jwt.decode(pendingToken).version_sesion, 1);
        const me = await get('/auth/me', pendingToken);
        assert.equal(me.status, 200);
        assert.ok(!('password_hash' in me.data.usuario) && !('password_temporal' in me.data.usuario));
        for (const path of ['/generos', '/usuarios', '/admin/dashboard', '/perfil']) {
            assert.equal((await get(path, pendingToken)).status, 403);
        }
        assert.equal((await request('/perfil', pendingToken, { nombre_completo: 'Otro Nombre' }, 'PATCH')).status, 403);
        assert.equal((await change(pendingToken, { password_nueva: temporal, confirm_password: temporal })).status, 400);
        assert.equal((await change(pendingToken, { password_nueva: 'Nueva123!', confirm_password: 'distinta' })).status, 400);
        const larga = 'A1!' + 'é'.repeat(35);
        assert.equal((await change(pendingToken, { password_nueva: larga, confirm_password: larga })).status, 400);
        const changed = await change(pendingToken, { password_nueva: 'Nueva123!', confirm_password: 'Nueva123!' });
        assert.equal(changed.status, 200);
        assert.equal(users.get(2).debe_cambiar_password, 0);
        assert.equal(jwt.decode(changed.data.token).version_sesion, 2);
        assert.equal((await get('/auth/me', pendingToken)).status, 401);
        assert.equal((await get('/auth/me', changed.data.token)).status, 200);
        assert.equal((await change(changed.data.token, { password_actual: 'incorrecta', password_nueva: 'Otra123!' })).status, 400);
        const voluntary = await change(changed.data.token, { password_actual: 'Nueva123!', password_nueva: 'Otra123!' });
        assert.equal(voluntary.status, 200);
        assert.equal((await get('/auth/me', voluntary.data.token)).status, 200);
        assert.equal((await get('/auth/me', changed.data.token)).status, 401);
        assert.equal((await login(5, 'Inicial1!')).status, 403);
        const inactive = jwt.sign({ id_usuario: 5, version_sesion: 0 }, process.env.JWT_SECRET);
        assert.equal((await get('/auth/me', inactive)).status, 401);
        assert.equal((await reset(5, admin)).status, 200);
        assert.equal(users.get(5).activo, 0);
        assert.equal(users.get(5).debe_cambiar_password, 1);
        assert.equal((await get('/auth/me', inactive)).status, 401);
        const before = { ...users.get(3) };
        const update = Usuario.update;
        Usuario.update = async () => { throw new Error('fallo simulado'); };
        assert.equal((await reset(3, admin)).status, 500);
        assert.deepEqual(users.get(3), before);
        Usuario.update = update;
        Usuario.update = async () => [0];
        assert.equal((await reset(4, admin)).status, 409);
        assert.equal(users.get(4).version_sesion, 0);
        Usuario.update = update;
        fallo = true;
        assert.equal((await get('/auth/me', admin)).status, 500);
        fallo = false;
        assert.equal((await get('/auth/me', 'invalido')).status, 401);
    } finally {
        Object.assign(Usuario, original);
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    }
});
