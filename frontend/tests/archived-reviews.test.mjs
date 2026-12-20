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
