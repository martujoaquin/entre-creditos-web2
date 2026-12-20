import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

test('la card archivada permite leer y eliminar sin editar ni compartir', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] }
  });
  try {
    const { default: ReviewCard } = await vite.ssrLoadModule('/src/components/ReviewCard.jsx');
    const render = (activo) => renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(ReviewCard, {
        review: {
          id_resena: 9, id_pelicula: 7, puntuacion: 4, contenido: 'Contenido de prueba',
          frase_destacada: 'Frase de prueba', pelicula: { titulo: 'Película de prueba', activo }
        },
        variant: 'my-reviews', isOwnReview: true, onDelete() {}, onShare() {}
      })
    ));
    const archived = render(0);
    assert.match(archived, /Película inactiva/);
    assert.match(archived, /Reseña archivada/);
    assert.match(archived, /Ver mi reseña/);
    assert.match(archived, /aria-expanded="false"/);
    assert.match(archived, /aria-hidden="true"/);
    assert.match(archived, /Contenido de prueba/);
    assert.match(archived, /Frase de prueba/);
    assert.match(archived, /Eliminar/);
    assert.doesNotMatch(archived, /Editar|Compartir|href="\/club\/peliculas\/7"/);
    const active = render(1);
    assert.match(active, /Editar/);
    assert.match(active, /Compartir/);
    assert.match(active, /href="\/club\/peliculas\/7"/);
    assert.doesNotMatch(active, /Película inactiva/);
    assert.doesNotMatch(active, /review-archive|Ver mi reseña/);
  } finally {
    await vite.close();
  }
});

test('las acciones comparten separadores solo entre controles disponibles', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] }
  });
  try {
    const { default: ReviewCard } = await vite.ssrLoadModule('/src/components/ReviewCard.jsx');
    const render = (variant, props, activo = 1) => renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(ReviewCard, {
        variant, review: { id_resena: 9, id_pelicula: 7, contenido: 'Texto', pelicula: { activo } }, ...props
      })));
    const own = { isOwnReview: true, onDelete() {}, onShare() {} };
    const separators = (html) => (html.match(/class="review-action__separator"/g) || []).length;
    for (const variant of ['movie-detail', 'my-reviews']) {
      const html = render(variant, own);
      assert.equal(separators(html), 2);
      assert.match(html, /Editar[\s\S]*Eliminar[\s\S]*Compartir/);
      const archived = render(variant, own, 0);
      assert.equal(separators(archived), 0);
      assert.match(archived, /Eliminar/);
      assert.doesNotMatch(archived, /Editar|Compartir/);
      const other = render(variant, { onShare() {} });
      assert.equal(separators(other), 0);
      assert.doesNotMatch(other, /Editar|Eliminar/);
      assert.match(other, /Compartir/);
      assert.doesNotMatch(render(variant, {}), /review-actions|review-action__separator/);
    }
  } finally { await vite.close(); }
});
