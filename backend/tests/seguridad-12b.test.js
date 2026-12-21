const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcryptjs');
const { Usuario } = require('../models');
const authRoutes = require('../routes/authRoutes');
const usuarioRoutes = require('../routes/usuarioRoutes');
const { login } = require('../controllers/authController');
const { crearLimiteLogin } = require('../middleware/loginRateLimit');
const { leerConfiguracionDatabase } = require('../config/databaseEnv');

async function servir(app, ejecutar) {
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const request = async (path, body, token, method = 'POST', headers = {}) => {
        const response = await fetch(base + path, {
            method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers },
            ...(body ? { body: JSON.stringify(body) } : {})
        });
        return { status: response.status, data: await response.json(), retry: response.headers.get('retry-after') };
    };
    try { await ejecutar(request); }
    finally {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    }
}

test('12B revoca sesiones solo al pasar de activa a inactiva', async () => {
    process.env.JWT_SECRET = 'secreto-aislado-12b';
    process.env.JWT_EXPIRES_IN = '1h';
    const hash = await bcrypt.hash('Prueba123!', 4);
    const rows = new Map([1, 2].map((id) => [id, {
        id_usuario: id, email: 'u' + id + '@example.test', nombre_completo: 'Usuario Prueba',
        password_hash: hash, activo: 1, es_admin: id === 1 ? 1 : 0,
        version_sesion: 0, debe_cambiar_password: 0
    }]));
    const original = { findByPk: Usuario.findByPk, findOne: Usuario.findOne, update: Usuario.update };
    Usuario.findByPk = async (id) => {
        const row = rows.get(Number(id));
        return row ? { ...row, update: async (values) => Object.assign(row, values), get: () => ({ ...row }) } : null;
    };
    Usuario.findOne = async ({ where }) => [...rows.values()].find((row) => row.email === where.email) || null;
    Usuario.update = async (values, { where }) => {
        const row = rows.get(where.id_usuario);
        if (!row || Object.entries(where).some(([key, value]) => row[key] !== value)) return [0];
        Object.assign(row, values);
        return [1];
    };
    const app = express();
    app.use(express.json());
    app.use('/auth', authRoutes);
    app.use('/usuarios', usuarioRoutes);
    try {
        await servir(app, async (request) => {
            const iniciar = (id) => request('/auth/login', { email: 'u' + id + '@example.test', password: 'Prueba123!' });
            const admin = (await iniciar(1)).data.token;
            const anterior = (await iniciar(2)).data.token;
            const me = (token) => request('/auth/me', null, token, 'GET');
            const activar = (activo) => request('/usuarios/2', { activo }, admin, 'PATCH');
            assert.equal((await me(anterior)).status, 200);
            assert.equal((await activar(0)).status, 200);
            assert.equal(rows.get(2).version_sesion, 1);
            assert.equal(rows.get(2).password_hash, hash);
            assert.equal((await me(anterior)).status, 401);
            assert.equal((await activar(0)).status, 200);
            assert.equal(rows.get(2).version_sesion, 1);
            assert.equal((await activar(1)).status, 200);
            assert.equal(rows.get(2).version_sesion, 1);
            assert.equal((await me(anterior)).status, 401);
            const nuevo = await iniciar(2);
            assert.equal(nuevo.status, 200);
            assert.equal((await me(nuevo.data.token)).status, 200);
            assert.equal((await request('/usuarios/1', { activo: 0 }, admin, 'PATCH')).status, 400);
        });
    } finally { Object.assign(Usuario, original); }
});

test('12B limita fallos de login y recupera la ventana sin contar errores internos', async () => {
    process.env.JWT_SECRET = 'secreto-aislado-12b';
    process.env.JWT_EXPIRES_IN = '1h';
    const hash = await bcrypt.hash('Temporal123!', 4);
    let tiempo = 1000;
    let error = false;
    const original = Usuario.findOne;
    Usuario.findOne = async ({ where }) => {
        if (error) throw new Error('fallo simulado');
        return where.email === 'persona@example.test'
            ? { id_usuario: 2, password_hash: hash, activo: 1, es_admin: 0, version_sesion: 1, debe_cambiar_password: 1 }
            : null;
    };
    const app = express();
    app.use(express.json());
    app.post('/login', crearLimiteLogin({ ahora: () => tiempo }), login);
    try {
        await servir(app, async (request) => {
            const intentar = (email, password, headers) => request('/login', { email, password }, null, 'POST', headers);
            assert.equal((await intentar(' Persona@Example.Test ', 'Temporal123!')).status, 200);
            const incorrecto = await intentar('persona@example.test', 'incorrecta');
            const inexistente = await intentar('otro@example.test', 'incorrecta');
            assert.equal(incorrecto.status, 401);
            assert.deepEqual(incorrecto.data, inexistente.data);
            error = true;
            for (let i = 0; i < 6; i++) assert.equal((await intentar('persona@example.test', 'incorrecta')).status, 500);
            error = false;
            for (let i = 0; i < 4; i++) assert.equal((await intentar('PERSONA@example.test', 'incorrecta', { 'X-Forwarded-For': '192.0.2.' + i })).status, 401);
            const bloqueado = await intentar('persona@example.test', 'Temporal123!');
            assert.equal(bloqueado.status, 429);
            assert.equal(bloqueado.retry, '60');
            tiempo += 60_001;
            const recuperado = await intentar('persona@example.test', 'Temporal123!');
            assert.equal(recuperado.status, 200);
            assert.equal(recuperado.data.usuario.debe_cambiar_password, true);
        });
    } finally { Usuario.findOne = original; }
});

test('12B valida configuración MySQL sin conectarse', () => {
    const env = { DB_HOST: '127.0.0.1', DB_PORT: '3307', DB_NAME: 'prueba', DB_USER: 'local', DB_PASSWORD: '' };
    assert.equal(leerConfiguracionDatabase(env).port, 3307);
    assert.throws(() => leerConfiguracionDatabase({ ...env, DB_PORT: '0' }));
    assert.throws(() => leerConfiguracionDatabase({ ...env, DB_PASSWORD: undefined }));
    assert.throws(() => leerConfiguracionDatabase({ ...env, NODE_ENV: 'production' }));
    assert.throws(() => leerConfiguracionDatabase({ ...env, DB_USER: 'root', DB_PASSWORD: 'prueba', NODE_ENV: 'production' }));
    assert.equal(leerConfiguracionDatabase({ ...env, DB_PASSWORD: 'prueba', NODE_ENV: 'production' }).username, 'local');
});

test('12B limita también cambios de email desde la misma conexión', async () => {
    let tiempo = 1000;
    const app = express();
    app.use(express.json());
    app.post('/login', crearLimiteLogin({ ahora: () => tiempo, limiteIp: 3 }), (req, res) => {
        res.status(401).json({ mensaje: 'Email o contraseña incorrectos' });
    });
    await servir(app, async (request) => {
        for (let i = 0; i < 3; i++) {
            assert.equal((await request('/login', { email: 'u' + i + '@example.test', password: 'incorrecta' })).status, 401);
        }
        assert.equal((await request('/login', { email: 'otro@example.test', password: 'incorrecta' })).status, 429);
        tiempo += 60_001;
        assert.equal((await request('/login', { email: 'otro@example.test', password: 'incorrecta' })).status, 401);
    });
});
