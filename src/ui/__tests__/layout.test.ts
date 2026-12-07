import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `no existe el bloque ${selector}`).toBeGreaterThan(-1);
  const end = css.indexOf('}', start);
  return css.slice(start, end);
}

describe('interfaz · layout sin recortes', () => {
  it('ancla la pantalla de batalla al viewport dinámico', () => {
    const battle = block('.battle');
    expect(battle).toContain('100dvh');
    expect(battle).toContain('position: fixed');
    expect(battle).toContain('inset: 0');
    expect(battle).toContain('overflow: hidden');
    expect(battle).toContain('grid-template-rows: auto minmax(0, 1fr)');
    expect(battle).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(battle).toContain('env(safe-area-inset-top)');
    expect(battle).toContain('env(safe-area-inset-bottom)');
  });

  it('no puede desbordarse en horizontal en pantallas de 1280 y 1366', () => {
    const battle = block('.battle');
    expect(battle).toContain('box-sizing: border-box');
    expect(battle).toContain('max-width: 100vw');
    expect(battle).toContain('width: 100%');
    expect(battle).not.toContain('width: 100dvw');

    expect(css).toContain('overflow-x: hidden');
    expect(css).toContain('max-width: 100%;');

    const body = block('.battle-body');
    expect(body).toContain('max-width: 100%');

    const stage = block('.board-stage');
    expect(stage).toContain('min-width: 0');
    expect(stage).toContain('max-width: 100%');
    expect(stage).toContain('container-type: size');

    const canvas = block('.arena-canvas');
    expect(canvas).toContain('min-width: 0');
    expect(canvas).toContain('min-height: 0');
    expect(canvas).toContain('flex: 1 1 auto');
    expect(canvas).toContain('aspect-ratio: auto');
    expect(css).toContain('.battle-body.has-panel');

    const panel = block('.battle-panel');
    expect(panel).toContain('min-width: 0');
    expect(panel).toContain('max-width: 100%');
  });

  it('recorta con elipsis el nombre del comandante en vez de desbordar', () => {
    const hud = block('.hud');
    expect(hud).toContain('max-width: 100%');
    expect(hud).toContain('overflow: hidden');

    const commander = block('.hud-commander > div');
    expect(commander).toContain('min-width: 0');

    const name = block('.hud-name');
    expect(name).toContain('text-overflow: ellipsis');
    expect(name).toContain('white-space: nowrap');
  });

  it('deja que el diorama ocupe todo el alto disponible', () => {
    const body = block('.battle-body');
    expect(body).toContain('minmax(0, 1fr)');
    expect(body).toContain('overflow: hidden');
    expect(body).toContain('min-height: 0');

    const stage = block('.board-stage');
    expect(stage).toContain('min-height: 0');
    expect(stage).toContain('overflow: hidden');
    expect(stage).toContain('flex: 1 1 auto');

    const canvas = block('.arena-canvas');
    expect(canvas).toContain('height: 100%');
    expect(canvas).toContain('width: 100%');
    expect(canvas).toContain('aspect-ratio: auto');

    expect(css).toContain('.last-move-pill');
    expect(css).toContain('.battle-dock');
    expect(css).toContain('@media (max-width: 1023px)');
  });

  it('permite desplazar el panel sin recortar la crónica', () => {
    const panel = block('.battle-panel');
    expect(panel).toContain('min-height: 0');
    expect(panel).toContain('overflow-y: auto');
    expect(panel).not.toContain('calc(100vh');

    const list = block('.move-list');
    expect(list).toContain('min-height: 0');
  });

  it('conserva la barra superior en dos columnas y objetivo a lo ancho', () => {
    const hud = block('.hud');
    expect(hud).toContain('minmax(0, 1fr)');
    expect(hud).toContain('minmax(0, 1.5fr)');
    expect(css).toContain('@media (max-width: 1024px)');
    expect(css).toContain('@media (max-width: 720px)');
    expect(css).toContain('@media (max-height: 700px)');
    expect(css).toContain('.hud-center {');
  });
});
