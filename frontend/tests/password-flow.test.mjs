import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createServer } from 'vite';

test('contratos, validaciones y guards de contraseña con respuestas simuladas', async () => {
  const storage = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key)
  };
  globalThis.window = new EventTarget();
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true }, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'mock-auth-for-guard-tests',
      enforce: 'pre',
      transform(code, id) {
        if (id.replaceAll('\\', '/').endsWith('/components/RouteGuards.jsx')) {
          return code.replace("import { useAuth } from '../context/AuthContext';", 'const useAuth = () => globalThis.testAuth;');
        }
      }
    }]
  });
  try {
    const { default: api, TOKEN_KEY } = await vite.ssrLoadModule('/src/services/api.js');
    const { resetAdminUserPassword } = await vite.ssrLoadModule('/src/services/adminApi.js');
    const { setRequiredPassword, changeProfilePassword } = await vite.ssrLoadModule('/src/services/profileApi.js');
    const { newPasswordSchema, confirmationSchema } = await vite.ssrLoadModule('/src/utils/passwordRules.js');
    const guards = await vite.ssrLoadModule('/src/components/RouteGuards.jsx');
    assert.equal(await newPasswordSchema.isValid('Nueva123!'), true);
    assert.equal(await newPasswordSchema.isValid('A1!' + 'é'.repeat(35)), false);
    assert.equal(await newPasswordSchema.isValid('debil'), false);
    assert.equal(await confirmationSchema.isValid('Otra123!', { parent: { nueva: 'Nueva123!' } }), false);

    const calls = [];
    sessionStorage.setItem(TOKEN_KEY, 'fixture-token');
    api.defaults.adapter = async (config) => {
      calls.push({ url: config.url, method: config.method, data: config.data, auth: config.headers.Authorization });
      const data = config.url.includes('restablecer-password')
        ? { success: true, password_temporal: 'temporal-simulada' } : { success: true, token: 'fixture-new' };
      return { status: 200, statusText: 'OK', headers: {}, config, data };
    };
    assert.equal(await resetAdminUserPassword(2), 'temporal-simulada');
    assert.equal((await setRequiredPassword({ nueva: 'Nueva123!', confirmacion: 'Nueva123!' })).token, 'fixture-new');
    await changeProfilePassword({ actual: 'Actual123!', nueva: 'Nueva123!', confirmacion: 'Nueva123!' });
    assert.deepEqual(calls.map((c) => [c.method, c.url]), [
      ['post', '/usuarios/2/restablecer-password'], ['patch', '/perfil/password'], ['patch', '/perfil/password']
    ]);
    assert.equal(calls[0].auth, 'Bearer fixture-token');
    assert.deepEqual(JSON.parse(calls[1].data), { password_nueva: 'Nueva123!', confirm_password: 'Nueva123!' });
    const events = [];
    for (const name of ['session-invalid', 'admin-denied', 'password-required']) {
      window.addEventListener('entre-creditos:' + name, () => events.push(name));
    }
    for (const [status, data] of [
      [403, { codigo: 'PASSWORD_CHANGE_REQUIRED' }],
      [403, { mensaje: 'Se requieren permisos de administrador' }],
      [500, {}], [0, {}], [401, {}]
    ]) {
      api.defaults.adapter = async (config) => {
        throw { config, ...(status ? { response: { status, data } } : {}) };
      };
      await assert.rejects(api.get('/perfil'));
      assert.equal(sessionStorage.getItem(TOKEN_KEY), 'fixture-token');
    }
    assert.deepEqual(events, ['password-required', 'admin-denied', 'session-invalid']);
    const renderGuard = (Guard, user, isAdmin = false) => {
      globalThis.testAuth = { user, isAdmin, loading: false };
      return renderToStaticMarkup(React.createElement(MemoryRouter, null,
        React.createElement(Routes, null, React.createElement(Route, { element: React.createElement(Guard) },
          React.createElement(Route, { path: '/', element: React.createElement('p', null, 'Contenido protegido') })))));
    };
    const pending = { debe_cambiar_password: true };
    const normal = { debe_cambiar_password: false };
    assert.equal(renderGuard(guards.RequireAuth, pending), '');
    assert.equal(renderGuard(guards.RequireAdmin, pending, true), '');
    assert.match(renderGuard(guards.RequirePasswordChange, pending), /Contenido protegido/);
    assert.equal(renderGuard(guards.RequirePasswordChange, normal), '');
    assert.match(renderGuard(guards.RequireAuth, normal), /Contenido protegido/);
    assert.equal(renderGuard(guards.RequireAuth, null), '');
    assert.equal(renderGuard(guards.PublicOnly, pending), '');
  } finally {
    await vite.close();
    delete globalThis.testAuth;
    delete globalThis.window;
    delete globalThis.sessionStorage;
  }
});
