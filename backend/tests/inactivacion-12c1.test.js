const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Usuario } = require('../models');
const { actualizarUsuario } = require('../controllers/usuarioController');

async function inactivar(id = '2', admin = 1) {
    let status = 200;
    let data;
    const res = {
        status(value) { status = value; return this; },
        json(value) { data = value; return this; }
    };
    await actualizarUsuario({ params: { id }, body: { activo: 0 }, user: { id_usuario: admin, es_admin: 1 } }, res);
    return { status, data };
}

test('12C.1 inactivación idempotente y concurrente sin revocar dos veces', async () => {
    const original = { findByPk: Usuario.findByPk, update: Usuario.update };
    const row = { id_usuario: 2, activo: 1, version_sesion: 7 };
    let writes = 0;
    Usuario.findByPk = async (id) => Number(id) === 2 ? { ...row } : null;
    Usuario.update = async (values, { where }) => {
        if (Object.entries(where).some(([key, value]) => row[key] !== value)) return [0];
        Object.assign(row, values);
        writes++;
        return [1];
    };
    try {
        const respuestas = await Promise.all([inactivar(), inactivar()]);
        assert.deepEqual(respuestas.map((r) => r.status), [200, 200]);
        assert.deepEqual(row, { id_usuario: 2, activo: 0, version_sesion: 8 });
        assert.equal(writes, 1);
        assert.equal((await inactivar()).status, 200);
        assert.equal(writes, 1);
        assert.equal((await inactivar('99')).status, 404);
        assert.equal((await inactivar('2', 2)).status, 400);
    } finally { Object.assign(Usuario, original); }
});

test('12C.1 conserva el conflicto si la cuenta sigue activa tras un cambio concurrente', async () => {
    const original = { findByPk: Usuario.findByPk, update: Usuario.update };
    const row = { id_usuario: 2, activo: 1, version_sesion: 3 };
    Usuario.findByPk = async () => ({ ...row });
    Usuario.update = async () => { row.version_sesion++; return [0]; };
    try {
        assert.equal((await inactivar()).status, 409);
        assert.deepEqual(row, { id_usuario: 2, activo: 1, version_sesion: 4 });
        Usuario.update = async () => { throw new Error('fallo simulado'); };
        assert.equal((await inactivar()).status, 500);
    } finally { Object.assign(Usuario, original); }
});
