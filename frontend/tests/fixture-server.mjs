// Servidor exclusivo de pruebas. No se conecta al backend ni a MySQL.
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const members = {
  admin: { id_usuario: 1, nombre_completo: 'Administración de prueba', email: 'admin@example.test', es_admin: 1, debe_cambiar_password: false },
  member: { id_usuario: 2, nombre_completo: 'Miembro de prueba', email: 'member@example.test', es_admin: 0, debe_cambiar_password: false },
  pending: { id_usuario: 3, nombre_completo: 'Miembro pendiente', email: 'pending@example.test', es_admin: 0, debe_cambiar_password: true }
};
const sessions = new Map();
const passwords = new Map(Object.keys(members).map((key) => [key, 'Prueba123!']));
let sequence = 0;
const resetAt = new Map();
function issue(key) {
  const token = 'fixture-' + key + '-' + ++sequence;
  sessions.set(token, key);
  return token;
}
for (const key of Object.keys(members)) sessions.set('fixture-' + key, key);
function reply(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5178, strictPort: true },
  plugins: [{
    name: 'isolated-password-fixtures',
    transform(code, id) {
      if (id.replaceAll('\\', '/').endsWith('/src/services/api.js')) {
        return code.replace('http://localhost:3000/api', '/__fixture/api');
      }
    },
    transformIndexHtml() {
      return [{ tag: 'script', injectTo: 'head-prepend', children: `
        const fixture = new URL(location.href).searchParams.get('fixture');
        if (['admin', 'member', 'pending'].includes(fixture)) {
          sessionStorage.setItem('entre-creditos-token', 'fixture-' + fixture);
          history.replaceState(null, '', location.pathname);
        }
      ` }];
    },
    configureServer(vite) {
      vite.middlewares.use('/__fixture/api', async (req, res) => {
        let raw = '';
        for await (const chunk of req) raw += chunk;
        let body = {};
        try { if (raw) body = JSON.parse(raw); } catch { return reply(res, 400, {}); }
        const path = req.url.split('?')[0];
        const key = sessions.get(req.headers.authorization?.replace(/^Bearer /, ''));
        const user = members[key];
        if (path === '/auth/login' && req.method === 'POST') {
          const found = Object.keys(members).find((k) => members[k].email === body.email && passwords.get(k) === body.password);
          return found ? reply(res, 200, { success: true, token: issue(found), usuario: members[found] })
            : reply(res, 401, { mensaje: 'Email o contraseña incorrectos' });
        }
        if (!user) return reply(res, 401, { mensaje: 'Token inválido o expirado' });
        if (path === '/auth/me') return reply(res, 200, { success: true, usuario: user });
        if (path === '/perfil/password' && req.method === 'PATCH') {
          if ((!user.debe_cambiar_password && passwords.get(key) !== body.password_actual)
            || body.password_nueva !== body.confirm_password || body.password_nueva === passwords.get(key)) {
            return reply(res, 400, { mensaje: 'Contraseña inválida' });
          }
          passwords.set(key, body.password_nueva);
          user.debe_cambiar_password = false;
          for (const [token, owner] of sessions) if (owner === key) sessions.delete(token);
          return reply(res, 200, { success: true, token: issue(key) });
        }
        if (user.debe_cambiar_password) return reply(res, 403, { codigo: 'PASSWORD_CHANGE_REQUIRED', mensaje: 'Debés cambiar tu contraseña para continuar.' });
        if (path.startsWith('/usuarios') && !user.es_admin) return reply(res, 403, { mensaje: 'Se requieren permisos de administrador' });
        if (path === '/usuarios') return reply(res, 200, { usuarios: Object.values(members) });
        const reset = path.match(/^\/usuarios\/(\d+)\/restablecer-password$/);
        if (reset && req.method === 'POST') {
          const target = Object.keys(members).find((k) => members[k].id_usuario === Number(reset[1]));
          if (!target) return reply(res, 404, { mensaje: 'El usuario no existe' });
          if (target === key) return reply(res, 400, { mensaje: 'No podés restablecer tu propia contraseña' });
          if (Date.now() - (resetAt.get(target) || 0) < 60000) return reply(res, 429, { mensaje: 'Esperá antes de repetir el restablecimiento' });
          const temporal = 'Aa1!' + randomBytes(18).toString('base64url');
          passwords.set(target, temporal);
          members[target].debe_cambiar_password = true;
          resetAt.set(target, Date.now());
          for (const [token, owner] of sessions) if (owner === target) sessions.delete(token);
          return reply(res, 200, { success: true, password_temporal: temporal });
        }
        if (path === '/perfil') return reply(res, 200, { usuario: user, estadisticas: {} });
        return reply(res, 200, []);
      });
    }
  }]
});
await server.listen();
server.printUrls();
