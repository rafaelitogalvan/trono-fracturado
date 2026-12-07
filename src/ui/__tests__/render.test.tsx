import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import App from '../../App';
import { CHAPTERS, getChapter } from '../../campaign/chapters';
import { useCampaignStore } from '../../store/useCampaignStore';
import { useGameStore } from '../../store/useGameStore';
import { BattlePanel } from '../BattlePanel';
import { Board2D } from '../Board2D';
import { CampaignMap } from '../CampaignMap';
import { StoryCutscene } from '../StoryCutscene';
import { ClassicSetup } from '../ClassicSetup';
import { GameHUD } from '../GameHUD';
import { MainMenu } from '../MainMenu';
import { Portrait } from '../Portrait';
import { PromotionDialog } from '../PromotionDialog';
import { CHARACTER_LIST } from '../../campaign/characters';

describe('interfaz · render sin errores', () => {
  it('monta el menú principal', () => {
    const html = renderToString(createElement(App));
    expect(html).toContain('Fracturado');
    expect(html).toContain('Batalla Campal');
    expect(html).toContain('Modo Historia');
  });

  it('monta el tablero con 64 casillas', () => {
    const html = renderToString(createElement(Board2D));
    const squares = html.match(/class="square /g) ?? [];
    expect(squares).toHaveLength(64);
  });

  it('monta el HUD, el panel y el diálogo de coronación', () => {
    useGameStore.getState().newGame();
    const hud = renderToString(createElement(GameHUD, { onSettings: () => undefined }));
    expect(hud).toContain('Turno de la Orden del Alba');
    expect(hud).not.toContain('Sin jugadas');
    expect(hud).toContain('field-controls');
    const panel = renderToString(createElement(BattlePanel, { onCollapse: () => undefined }));
    expect(panel).toContain('Crónica de la batalla');
    expect(panel).toContain('Moral del ejército');
    expect(
      renderToString(createElement(MainMenu, { onClassic: () => undefined, onCampaign: () => undefined })),
    ).toContain('Batalla Campal');
    expect(renderToString(createElement(PromotionDialog))).toBe('');
  });

  it('monta el selector de capítulos con los cinco sellos', () => {
    const html = renderToString(
      createElement(CampaignMap, { onOpen: () => undefined, onBack: () => undefined }),
    );
    for (const chapter of CHAPTERS) {
      expect(html).toContain(chapter.title);
    }
    expect(html).toContain('Arsenal ceremonial');
    expect(html).toContain('Sellado');
  });

  it('monta la configuración de batalla campal con escenarios y reloj', () => {
    const html = renderToString(createElement(ClassicSetup, { onStart: () => undefined, onBack: () => undefined }));
    expect(html).toContain('Pradera del Alba');
    expect(html).toContain('aria-label="Arena anterior"');
    expect(html).toContain('aria-label="Arena siguiente"');
    expect(html).toContain('Blitz');
    expect(html).toContain('Sin límite');
  });

  it('monta la pantalla cinemática con retratos y objetivo', () => {
    const chapter = getChapter('frontera');
    expect(chapter).not.toBeNull();
    if (!chapter) return;
    const html = renderToString(
      createElement(StoryCutscene, {
        chapter,
        mode: 'prologue',
        report: null,
        onComplete: () => undefined,
        onAbort: () => undefined,
      }),
    );
    expect(html).toContain(chapter.title);
    expect(html).toContain('Lord Alistair');
    expect(html).toContain('Continuar');
  });

  it('dibuja un retrato vectorial por personaje', () => {
    for (const character of CHARACTER_LIST) {
      const html = renderToString(createElement(Portrait, { character, size: 100 }));
      expect(html).toContain(`portrait-armor-${character.id}`);
      expect(html).toContain(`aria-label="${character.name}"`);
    }
  });

  it('parte de una crónica vacía antes de jugar', () => {
    useCampaignStore.setState({
      progress: { version: 1, completed: [], cosmetics: [], bestPlies: {}, updatedAt: 0 },
      chapterId: null,
      phase: 'menu',
      report: null,
      selectedCosmetic: null,
    });
    const html = renderToString(
      createElement(CampaignMap, { onOpen: () => undefined, onBack: () => undefined }),
    );
    const banner = (html.match(/<p class="bar-banner">(.*?)<\/p>/)?.[1] ?? '').replace(/<!-- -->/g, '');
    expect(banner).toContain('Crónicas del Trono');
    expect(banner).toContain('0/5');
    expect(banner).toContain('1 abiertos');
    expect(html).toContain('Aún no has ganado ninguna reliquia');
  });
});
