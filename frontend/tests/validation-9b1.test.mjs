import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('esquemas de login y registro con límites 9B.1', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'expose-form-schemas-for-test',
      enforce: 'pre',
      transform(code, id) {
        if (/\/pages\/(LoginPage|RegisterPage)\.jsx$/.test(id.replaceAll('\\', '/'))) {
          return code.replace('const schema =', 'export const schema =');
        }
      }
    }]
  });
  try {
    const { schema: login } = await vite.ssrLoadModule('/src/pages/LoginPage.jsx');
    const { schema: register } = await vite.ssrLoadModule('/src/pages/RegisterPage.jsx');
    const password = 'A1!' + 'é'.repeat(34) + 'x';
    const email = 'a'.repeat(137) + '@example.test';
    const nombre_completo = 'A'.repeat(49) + ' ' + 'B'.repeat(50);
    const values = { nombre_completo, email, password, confirm_password: password };
    assert.equal(new TextEncoder().encode(password).length, 72);
    assert.equal(await register.isValid(values), true);
    assert.equal(await register.isValid({ ...values, nombre_completo: nombre_completo + 'B' }), false);
    assert.equal(await register.isValid({ ...values, email: 'a' + email }), false);
    assert.equal(await register.isValid({ ...values, password: password + 'x', confirm_password: password + 'x' }), false);
    assert.equal(await register.isValid({ ...values, confirm_password: 'distinta' }), false);
    assert.equal(await login.isValid({ email, password: password + 'x' }), true);
    assert.equal(await login.isValid({ email: 'a' + email, password }), false);
  } finally {
    await vite.close();
  }
});
