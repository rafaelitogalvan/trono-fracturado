import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import App from '../../App';
import { useGameStore } from '../../store/useGameStore';
import { BattlePanel } from '../BattlePanel';
import { Board2D } from '../Board2D';
import { GameHUD } from '../GameHUD';
import { MainMenu } from '../MainMenu';
import { PromotionDialog } from '../PromotionDialog';

describe('interfaz · render sin errores', () => {
  it('monta el menú principal', () => {
    const html = renderToString(createElement(App));
    expect(html).toContain('Crónicas del Trono Fracturado');
    expect(html).toContain('Desenvainar');
  });

  it('monta el tablero con 64 casillas', () => {
    const html = renderToString(createElement(Board2D));
    const squares = html.match(/class="square /g) ?? [];
    expect(squares).toHaveLength(64);
  });

  it('monta el HUD, el panel y el diálogo de coronación', () => {
    useGameStore.getState().newGame();
    const hud = renderToString(createElement(GameHUD));
    expect(hud).toContain('Moral del ejército');
    const panel = renderToString(createElement(BattlePanel));
    expect(panel).toContain('Crónica de la batalla');
    expect(renderToString(createElement(MainMenu, { onStart: () => undefined }))).toContain('Comandante enemigo');
    expect(renderToString(createElement(PromotionDialog))).toBe('');
  });
});
