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
    expect(battle).toContain('overflow: hidden');
    expect(battle).toContain('grid-template-rows: auto minmax(0, 1fr)');
  });

  it('deja que el tablero y el panel se repartan el alto disponible', () => {
    const body = block('.battle-body');
    expect(body).toContain('minmax(0, 1fr)');
    expect(body).toContain('overflow: hidden');
    expect(body).toContain('min-height: 0');

    const stage = block('.board-stage');
    expect(stage).toContain('min-height: 0');
    expect(stage).toContain('overflow: hidden');

    const canvas = block('.arena-canvas');
    expect(canvas).toContain('height: 100%');
    expect(canvas).toContain('aspect-ratio: 1');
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
