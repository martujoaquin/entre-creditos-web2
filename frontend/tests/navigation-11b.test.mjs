import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find((path) => path && existsSync(path));
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, message) {
  for (let i = 0; i < 150; i++) {
    const result = await check();
    if (result) return result;
    await delay(100);
  }
  throw new Error(message);
}

test('11B acepta únicamente destinos privados internos registrados', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] }
  });
  try {
    const { privateLoginDestination } = await vite.ssrLoadModule('/src/components/RouteGuards.jsx');
    const destination = { pathname: '/club/peliculas/12', search: '?vista=1', hash: '#resenas' };
    assert.deepEqual(privateLoginDestination(destination), destination);
    assert.deepEqual(privateLoginDestination({ pathname: '/admin/usuarios' }),
      { pathname: '/admin/usuarios', search: '', hash: '' });
    for (const pathname of ['https://example.test', '//example.test', '/\\example.test', '/login',
      '/register', '/establecer-contrasena', '/club/desconocida', '/club/home\n', '/club/peliculas/99999999999999999999']) {
      assert.equal(privateLoginDestination({ pathname }), '/club/home');
    }
    for (const from of [null, '/club/compartidas', { pathname: '/club/home', search: '//example.test' },
      { pathname: '/club/home', hash: '#a\n' }]) {
      assert.equal(privateLoginDestination(from), '/club/home');
    }
  } finally { await vite.close(); }
});

test('11B navegación y recursos con Chrome y API simulada', { skip: !chrome, timeout: 90000 }, async () => {
  const gates = new Map();
  const released = new Set();
  const release = (id) => {
    released.add(id);
    for (const resolve of gates.get(id) || []) resolve();
  };
  const requested = new Set();
  const writes = [];
  let reviewFixtureEnabled = false;
  let homeMoviesEnabled = false;
  let failSave = false;
  const movies = [1, 2].map((id) => ({ id_pelicula: id, titulo: 'Película ' + id, director: 'Director', activo: 1 }));
  const review = (id) => ({ id_resena: id, id_usuario: 2, id_pelicula: id === 10 ? 1 : 2,
    puntuacion: 4, contenido: 'Texto ' + id, frase_destacada: 'Frase ' + id,
    pelicula: { id_pelicula: id === 10 ? 1 : 2, titulo: 'Película de prueba', activo: id === 99 ? 0 : 1 } });
  const server = await createServer({
    configFile: false, server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'navigation-fixture',
      transform(code, id) {
        if (id.replaceAll('\\', '/').endsWith('/src/services/api.js'))
          return code.replace('http://localhost:3000/api', '/__fixture');
        if (id.replaceAll('\\', '/').endsWith('/src/services/clubApi.js'))
          return code.replace('http://localhost:3000', '');
      },
      configureServer(vite) {
        vite.middlewares.use('/uploads', (_req, res) => {
          res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
          res.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
        });
        vite.middlewares.use('/__fixture', async (req, res) => {
          const path = req.url.split('?')[0];
          const reply = (status, data) => {
            res.writeHead(status, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(data));
          };
          const admin = req.headers.authorization === 'Bearer admin';
          const user = { id_usuario: 2, nombre_completo: 'Prueba', es_admin: Number(admin),
            debe_cambiar_password: req.headers.authorization === 'Bearer pending' };
          if (path === '/auth/login') {
            let raw = '';
            for await (const chunk of req) raw += chunk;
            const key = JSON.parse(raw).email.split('@')[0];
            if (key === 'limited') {
              res.setHeader('Retry-After', '2');
              return reply(429, { mensaje: 'Demasiados intentos' });
            }
            return reply(200, { token: key, usuario: { ...user, es_admin: Number(key === 'admin'), debe_cambiar_password: key === 'pending' } });
          }
          if (path === '/auth/me') return reply(200, { usuario: user });
          if (path === '/resenas/admin') return reply(200, { resenas: [{
            id_resena: 42, puntuacion: 4, contenido: 'Una reseña de prueba.',
            autor: { nombre_completo: 'Administradores de la Comunidad Demo' },
            pelicula: { titulo: 'Película de prueba', activo: 1 }
          }] });
          if (path === '/peliculas') return reply(200, homeMoviesEnabled
            ? Array.from({ length: 12 }, (_, index) => ({ ...movies[0], id_pelicula: index + 1, titulo: index === 0
              ? 'Eterno resplandor de una mente sin recuerdos' : 'Película de título largo ' + (index + 1) }))
            : movies);
          if (reviewFixtureEnabled && path === '/resenas/mias') return reply(200, { resenas: [review(10)] });
          if (reviewFixtureEnabled && path === '/peliculas/1/resenas') return reply(200, { resenas: [review(10)] });
          if (/^\/peliculas\/\d+\/resenas$/.test(path)) return reply(200, { resenas: [] });
          const match = path.match(/^\/resenas\/(\d+)$/);
          if (match && req.method === 'GET') {
            const id = Number(match[1]);
            requested.add(id);
            if ((id === 11 || id === 12) && !released.has(id)) await new Promise((resolve) => {
              gates.set(id, [...(gates.get(id) || []), resolve]);
            });
            if (id === 404) return reply(404, { mensaje: 'La reseña no existe' });
            return reply(200, { resena: id === 98
              ? { ...review(id), id_usuario: 3, pelicula: { activo: 0 } } : review(id) });
          }
          if (match && req.method === 'PATCH') {
            writes.push(path);
            return failSave ? reply(500, { mensaje: 'Error de prueba' }) : reply(200, { resena: review(Number(match[1])) });
          }
          if (req.method !== 'GET') { writes.push(path); return reply(200, {}); }
          return reply(200, { resenas: [], compartidas: [], usuario: user, estadisticas: {} });
        });
      }
    }]
  });
  const profile = await mkdtemp(join(tmpdir(), 'entre-creditos-chrome-'));
  let child, socket;
  try {
    await server.listen();
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    child = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    const debug = await until(async () => {
      const port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      return port.split('\n')[0] ? '127.0.0.1:' + port.split('\n')[0] : stderr.match(/DevTools listening on ws:\/\/([^/]+)/)?.[1];
    }, 'Chrome no inició: ' + stderr);
    const targets = await (await fetch('http://' + debug + '/json/list')).json();
    socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let sequence = 0;
    const pending = new Map();
    const errors = [];
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        const entry = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) entry.reject(new Error(message.error.message)); else entry.resolve(message.result);
      } else if (message.method === 'Runtime.exceptionThrown' ||
        (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error')) errors.push(message);
    };
    const command = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
      return result.result.value;
    };
    const wait = async (expression) => {
      try { return await until(() => evaluate(expression), expression); }
      catch (error) {
        console.error('Página:', await evaluate('location.href + " " + document.body.innerText.slice(0, 500)'), JSON.stringify(errors).slice(0, 2500));
        throw error;
      }
    };
    const go = async (path) => {
      const previous = await evaluate('performance.timeOrigin');
      await command('Page.navigate', { url: origin + path });
      await until(async () => {
        try { return await evaluate(`location.origin === ${JSON.stringify(origin)} && performance.timeOrigin !== ${previous} && document.readyState === 'complete'`); }
        catch { return false; }
      }, 'No se cargó ' + path);
    };
    const push = (path) => evaluate(`history.pushState(null, '', ${JSON.stringify(path)}); dispatchEvent(new PopStateEvent('popstate')); true`);
    await command('Runtime.enable');
    await command('Page.enable');
    async function login(key) {
      await wait("!!document.querySelector('input[type=email]')");
      await evaluate(`(() => {
        const set = (selector, value) => {
          const el = document.querySelector(selector);
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
          el.dispatchEvent(new Event('input', {bubbles:true}));
          el.dispatchEvent(new Event('change', {bubbles:true}));
        };
        set('input[type=email]', ${JSON.stringify(key + '@example.test')});
        set('input[type=password]', 'Prueba123!');
        document.querySelector('form').requestSubmit(); return true;
      })()`);
    }
    for (const [path, key, expected] of [
      ['/login', 'member', '/club/home'],
      ['/club/compartidas?x=1#lista', 'member', '/club/compartidas?x=1#lista'],
      ['/club/mis-resenas', 'member', '/club/mis-resenas'],
      ['/club/peliculas/2', 'member', '/club/peliculas/2'],
      ['/admin/usuarios', 'admin', '/admin/usuarios'],
      ['/admin/usuarios', 'member', '/club/home'],
      ['/club/compartidas', 'pending', '/establecer-contrasena']
    ]) {
      if (await evaluate(`location.origin === ${JSON.stringify(origin)} && !!sessionStorage.getItem('entre-creditos-token')`))
        await evaluate("sessionStorage.clear(); true");
      await go(path);
      await login(key);
      await wait(`location.pathname + location.search + location.hash === ${JSON.stringify(expected)}`);
    }
    await evaluate('sessionStorage.clear(); true');
    await go('/login');
    await login('member');
    await wait("location.pathname === '/club/home'");
    await push('/club/resenas/nueva/1');
    await wait("!!document.querySelector('.review-form')");
    assert.equal(await evaluate("document.querySelector('.review-form button[type=submit]').disabled"), true);
    await push('/club/resenas/editar/10');
    await wait("document.querySelector('textarea')?.value === 'Texto 10'");
    await push('/club/resenas/editar/11');
    await wait("!document.querySelector('.review-form')");
    await until(() => requested.has(11), 'No llegó solicitud 11');
    await push('/club/resenas/editar/12');
    await until(() => requested.has(12), 'No llegó solicitud 12');
    assert.equal(await evaluate("!!document.querySelector('.review-form')"), false);
    release(12);
    await wait("document.querySelector('textarea')?.value === 'Texto 12'");
    release(11);
    await delay(400);
    assert.equal(await evaluate("document.querySelector('textarea')?.value"), 'Texto 12');
    await push('/club/resenas/editar/no-valido');
    await wait("!!document.querySelector('[role=alert]')");
    assert.equal(await evaluate("!!document.querySelector('.review-form')"), false);
    await push('/club/resenas/editar/404');
    await wait("document.body.innerText.includes('La reseña no existe')");
    await push('/club/resenas/editar/99');
    await wait("document.body.innerText.includes('la película está inactiva')");
    assert.equal(await evaluate("!!document.querySelector('.review-form')"), false);
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    await go('/club/mis-resenas');
    await wait("location.pathname === '/club/mis-resenas' && !!document.querySelector('.my-reviews-page')");
    const beforeReload = await evaluate('performance.timeOrigin');
    await command('Page.reload');
    await until(async () => {
      try { return await evaluate(`performance.timeOrigin !== ${beforeReload} && location.pathname === '/club/mis-resenas' && !!document.querySelector('.my-reviews-page')`); }
      catch { return false; }
    }, 'No se restauró la sesión después de F5');
    await evaluate('history.back(); true');
    await wait("location.pathname === '/club/resenas/editar/99'");
    await evaluate('history.forward(); true');
    await wait("location.pathname === '/club/mis-resenas'");
    reviewFixtureEnabled = true;
    const clickText = (text, selector = 'a,button') => evaluate(`(() => {
      const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find((item) => item.textContent.trim() === ${JSON.stringify(text)});
      if (!element) throw new Error('Control no encontrado');
      element.click(); return true;
    })()`);
    for (const origin of ['/club/mis-resenas', '/club/peliculas/1']) {
      await go(origin);
      await wait("!![...document.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Editar')");
      for (const width of [393, 1366]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        const actions = await evaluate(`(() => {
          const bar = document.querySelector('.review-actions');
          const labels = [...bar.querySelectorAll('a,button')].map((item) => item.textContent.trim());
          const dots = [...bar.querySelectorAll('.review-action__separator')];
          const boxes = [...bar.querySelectorAll('.review-action')].map((item) => item.getBoundingClientRect());
          const bounds = bar.getBoundingClientRect();
          return { labels, dots: dots.length, gap: getComputedStyle(bar).columnGap,
            visible: boxes.every((box) => box.left >= bounds.left - 1 && box.right <= bounds.right + 1),
            overflow: document.documentElement.scrollWidth > innerWidth };
        })()`);
        assert.deepEqual(actions, { labels: ['Editar', 'Eliminar', 'Compartir'], dots: 2, gap: '9px', visible: true, overflow: false });
      }
      await command('Emulation.clearDeviceMetricsOverride');
      await clickText('Editar', 'a');
      await wait("document.querySelector('textarea')?.value === 'Texto 10'");
      assert.equal(await evaluate("document.querySelector('.review-back-link').getAttribute('href')"), origin);
      await clickText('Cancelar', 'a');
      await wait(`location.pathname === ${JSON.stringify(origin)}`);
      await wait("!![...document.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Editar')");
      await clickText('Editar', 'a');
      await wait("document.querySelector('textarea')?.value === 'Texto 10'");
      await evaluate('history.back(); true');
      await wait(`location.pathname === ${JSON.stringify(origin)}`);
      await evaluate('history.forward(); true');
      await wait("document.querySelector('textarea')?.value === 'Texto 10'");
      const before = await evaluate('performance.timeOrigin');
      await command('Page.reload');
      await until(async () => {
        try { return await evaluate(`performance.timeOrigin !== ${before} && !!document.querySelector('textarea')`); }
        catch { return false; }
      }, 'No se recuperó la edición después de F5');
      assert.equal(await evaluate("document.querySelector('.review-back-link').getAttribute('href')"), origin);
      failSave = true;
      await wait("!!document.querySelector('.review-form button[type=submit]:not(:disabled)')");
      await evaluate("document.querySelector('.review-form').requestSubmit(); true");
      await wait("document.body.innerText.includes('Error de prueba')");
      assert.equal(await evaluate("document.querySelector('textarea').value"), 'Texto 10');
      assert.equal(await evaluate("location.pathname"), '/club/resenas/editar/10');
      failSave = false;
      await evaluate("document.querySelector('.review-form').requestSubmit(); true");
      await wait(`location.pathname === ${JSON.stringify(origin)}`);
      await wait("!![...document.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Editar')");
      await clickText('Editar', 'a');
      await wait("document.querySelector('textarea')?.value === 'Texto 10'");
      await evaluate("document.querySelector('.review-back-link').click(); true");
      await wait(`location.pathname === ${JSON.stringify(origin)}`);
    }
    await go('/club/resenas/editar/10');
    await wait("document.querySelector('textarea')?.value === 'Texto 10'");
    assert.equal(await evaluate("document.querySelector('.review-back-link').getAttribute('href')"), '/club/mis-resenas');
    await clickText('Cancelar', 'a');
    await wait("location.pathname === '/club/mis-resenas'");
    for (const returnTo of ['https://example.test', '/club/peliculas/2', '/club/resenas/editar/10']) {
      await evaluate(`history.pushState({ usr: { returnTo: ${JSON.stringify(returnTo)} }, key: 'fixture', idx: (history.state?.idx ?? 0) + 1 }, '', '/club/resenas/editar/10'); dispatchEvent(new PopStateEvent('popstate')); true`);
      await wait("document.querySelector('textarea')?.value === 'Texto 10'");
      assert.equal(await evaluate("document.querySelector('.review-back-link').getAttribute('href')"), '/club/mis-resenas');
      await evaluate("document.querySelector('.review-back-link').click(); true");
      await wait("location.pathname === '/club/mis-resenas'");
    }
    homeMoviesEnabled = true;
    await go('/club/home');
    await wait("document.querySelectorAll('.club-home-page .club-movie-card').length === 8");
    for (const width of [393, 768, 1366]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
      assert.equal(await evaluate("getComputedStyle(document.querySelector('.club-home-page .club-movie-body h2')).overflow"), 'visible');
    }
    await go('/club/peliculas');
    await wait("document.querySelectorAll('.club-page .club-movie-card').length === 12");
    for (const width of [393, 768, 1366]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      const titles = await evaluate(`(() => {
        const headings = [...document.querySelectorAll('.club-page .club-movie-body h2')];
        return { first: headings[0].textContent, overflow: document.documentElement.scrollWidth > innerWidth,
          complete: headings.every((heading) => {
            const style = getComputedStyle(heading), card = heading.closest('.club-movie-card');
            return style.webkitLineClamp !== '2' && style.overflow === 'visible'
              && heading.scrollHeight <= heading.clientHeight + 1
              && heading.getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom + 1;
          }) };
      })()`);
      assert.deepEqual(titles, { first: 'Eterno resplandor de una mente sin recuerdos', overflow: false, complete: true });
    }
    await evaluate("document.querySelector('.club-page .club-movie-card').click(); true");
    await wait("location.pathname === '/club/peliculas/1' && !!document.querySelector('.movie-hero')");
    await go('/club/peliculas/404');
    await wait("document.body.innerText.includes('Esta película no está disponible actualmente en el Club.')");
    await go('/club/resenas/editar/98');
    await wait("!document.querySelector('.review-form') && document.body.innerText.includes('No se pudo cargar la reseña o película.')");
    await evaluate('sessionStorage.clear(); true');
    await go('/login');
    await login('admin');
    await wait("location.pathname === '/club/home'");
    await go('/admin/resenas');
    await wait("!!document.querySelector('.admin-reviews__media--author > span')");
    for (const width of [393, 1366]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      const author = await evaluate(`(() => {
        const text = document.querySelector('.admin-reviews__media--author > span');
        const cell = text.closest('td');
        return { wrap: getComputedStyle(text).overflowWrap, wordBreak: getComputedStyle(text).wordBreak,
          fits: text.getBoundingClientRect().right <= cell.getBoundingClientRect().right,
          overflow: document.documentElement.scrollWidth > innerWidth };
      })()`);
      assert.deepEqual(author, { wrap: 'break-word', wordBreak: 'normal', fits: true, overflow: false });
    }
    await evaluate('sessionStorage.clear(); true');
    await go('/login');
    await login('limited');
    await wait("document.body.innerText.includes('Podrás volver a intentar en 00:')");
    assert.equal(await evaluate("document.querySelector('form button[type=submit]').disabled"), true);
    await wait("!document.querySelector('form button[type=submit]').disabled");
    assert.equal(await evaluate("document.querySelector('input[type=email]').value"), 'limited@example.test');
    await evaluate("document.querySelector('.password-toggle').click(); true");
    assert.equal(await evaluate("document.querySelector('.password-input-wrapper input').type"), 'text');
    await evaluate("document.querySelector('.password-toggle').click(); true");
    assert.equal(await evaluate("document.querySelector('.password-input-wrapper input').type"), 'password');
    await command('Emulation.clearDeviceMetricsOverride');
    assert.deepEqual(errors, []);
  } finally {
    release(11);
    release(12);
    socket?.close();
    if (child) {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = new Promise((resolve) => child.once('exit', resolve));
        child.kill();
        await exited;
      }
    }
    await server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
