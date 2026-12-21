import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium']
  .find((path) => path && existsSync(path));
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, message) {
  for (let i = 0; i < 150; i++) {
    const result = await check();
    if (result) return result;
    await delay(100);
  }
  throw new Error(message);
}

test('12C.1 detalle muestra reseñas propias y ajenas en todos los anchos', { skip: !chrome, timeout: 90000 }, async () => {
  const movie = { id_pelicula: 1, titulo: 'Película de prueba', director: 'Dirección de prueba', anio: 2000,
    activo: 1, sinopsis: 'Sinopsis de prueba.', imagen: 'uploads/peliculas/default-poster.png' };
  const reviews = [2, 3, 4, 5].map((id) => ({
    id_resena: id, id_usuario: id, id_pelicula: 1, puntuacion: 4,
    contenido: 'Contenido de prueba ' + id, autor: { id_usuario: id, nombre_completo: 'Miembro ' + id }
  }));
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false,
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'detail-responsive-fixture',
      transform(code, id) {
        const path = id.replaceAll('\\', '/');
        if (path.endsWith('/src/services/api.js')) return code.replace('http://localhost:3000/api', '/__fixture');
        if (path.endsWith('/src/services/clubApi.js')) return code.replace('http://localhost:3000', '');
      },
      configureServer(vite) {
        vite.middlewares.use('/uploads', (_req, res) => {
          res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
          res.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
        });
        vite.middlewares.use('/__fixture', (req, res) => {
          const path = req.url.split('?')[0];
          const data = path === '/auth/me' ? { usuario: { id_usuario: 2, nombre_completo: 'Miembro 2', es_admin: 0 } }
            : path === '/peliculas' ? [movie] : path === '/peliculas/1/resenas' ? { resenas: reviews } : [];
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(data));
        });
      }
    }]
  });
  const profile = await mkdtemp(join(tmpdir(), 'entre-creditos-detail-'));
  let child, socket;
  try {
    await server.listen();
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    child = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
    const port = await until(async () => {
      const value = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      return value.split('\n')[0];
    }, 'Chrome no inició');
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let sequence = 0;
    const pending = new Map(), errors = [];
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
      const result = await command('Runtime.evaluate', { expression, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
      return result.result.value;
    };
    await command('Page.enable');
    await command('Runtime.enable');
    await command('Page.navigate', { url: origin + '/login' });
    await until(async () => { try { return await evaluate('location.origin === ' + JSON.stringify(origin) + ' && !!document.querySelector("input[type=email]")'); } catch { return false; } }, 'Login no cargó');
    await evaluate('sessionStorage.setItem("entre-creditos-token", "fixture"); true');
    await command('Page.navigate', { url: origin + '/club/peliculas/1' });
    await until(async () => {
      try { return await evaluate('document.querySelectorAll(".club-detail-page .club-review-card").length === 4'); }
      catch { return false; }
    }, 'No cargaron las reseñas');
    for (const width of [393, 768, 860, 1366]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await delay(150);
      const state = await evaluate(`(() => {
        const cards = [...document.querySelectorAll('.club-detail-page .club-review-card')];
        const rect = (el) => { const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height }; };
        return { scroll:document.documentElement.scrollWidth, cards:cards.map(rect),
          visible:cards.every(el => getComputedStyle(el).visibility === 'visible' && rect(el).height > 0),
          ownActions:!!document.querySelector('.own-review-block .review-actions a'),
          shareActions:document.querySelectorAll('.reviews-columns .review-actions button').length };
      })()`);
      assert.ok(state.scroll <= width, 'Desborde a ' + width);
      assert.ok(state.visible, 'Reseñas ocultas a ' + width);
      assert.equal(state.ownActions, true);
      assert.equal(state.shareActions, 3);
      const others = state.cards.slice(1);
      if (width <= 860) {
        for (let i = 1; i < others.length; i++) {
          assert.ok(Math.abs(others[i].x - others[0].x) < 2, 'Columnas no alineadas');
          assert.ok(others[i].y >= others[i - 1].y + others[i - 1].height, 'Cards superpuestas');
        }
      } else {
        assert.ok(Math.abs(others[0].x - others[2].x) > 10, 'Se perdió la distribución de escritorio');
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    socket?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
