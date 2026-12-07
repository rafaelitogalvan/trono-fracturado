import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import App from '../../App';
import { CHAPTERS, getChapter } from '../../campaign/chapters';
import { useCampaignStore } from '../../store/useCampaignStore';
import { useGameStore } from '../../store/useGameStore';
import { BattlePanel } from '../BattlePanel';
import { Board2D } from '../Board2D';
import { ChapterSelect } from '../ChapterSelect';
import { CinematicScreen } from '../CinematicScreen';
import { ClassicSetup } from '../ClassicSetup';
import { GameHUD } from '../GameHUD';
import { MainMenu } from '../MainMenu';
import { Portrait } from '../Portrait';
import { PromotionDialog } from '../PromotionDialog';
import { CHARACTER_LIST } from '../../campaign/characters';

describe('interfaz · render sin errores', () => {
  it('monta el menú principal', () => {
    const html = renderToString(createElement(App));
    expect(html).toContain('Crónicas del Trono Fracturado');
    expect(html).toContain('Desenvainar');
    expect(html).toContain('Modo historia');
  });

  it('monta el tablero con 64 casillas', () => {
    const html = renderToString(createElement(Board2D));
    const squares = html.match(/class="square /g) ?? [];
    expect(squares).toHaveLength(64);
  });

  it('monta el HUD, el panel y el diálogo de coronación', () => {
    useGameStore.getState().newGame();
    const hud = renderToString(createElement(GameHUD, { onPause: () => undefined, onTogglePanel: () => undefined, panelOpen: true }));
    expect(hud).toContain('Turno de la Orden del Alba');
    expect(hud).toContain('Sin jugadas');
    expect(hud).toContain('hud-actions');
    const panel = renderToString(createElement(BattlePanel, { onCollapse: () => undefined }));
    expect(panel).toContain('Crónica de la batalla');
    expect(panel).toContain('Moral del ejército');
    expect(
      renderToString(createElement(MainMenu, { onClassic: () => undefined, onCampaign: () => undefined })),
    ).toContain('Batalla campal');
    expect(renderToString(createElement(PromotionDialog))).toBe('');
  });

  it('monta el selector de capítulos con los cinco sellos', () => {
    const html = renderToString(
      createElement(ChapterSelect, { onOpen: () => undefined, onBack: () => undefined }),
    );
    for (const chapter of CHAPTERS) {
      expect(html).toContain(chapter.title);
    }
    expect(html).toContain('Arsenal ceremonial');
    expect(html).toContain('Sellado');
  });

  it('monta la configuración de batalla campal con escenarios y reloj', () => {
    const html = renderToString(createElement(ClassicSetup, { onStart: () => undefined, onBack: () => undefined }));
    expect(html).toContain('Patio del Castillo');
    expect(html).toContain('Puente de Obsidiana');
    expect(html).toContain('Catedral en Ruinas');
    expect(html).toContain('Blitz');
    expect(html).toContain('Sin límite');
  });

  it('monta la pantalla cinemática con retratos y objetivo', () => {
    const chapter = getChapter('frontera');
    expect(chapter).not.toBeNull();
    if (!chapter) return;
    const html = renderToString(
      createElement(CinematicScreen, {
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
      createElement(ChapterSelect, { onOpen: () => undefined, onBack: () => undefined }),
    );
    const subtitle = html.match(/<p class="chapters-subtitle">(.*?)<\/p>/)?.[1] ?? '';
    expect(subtitle.replace(/<!-- -->/g, '')).toContain('0 de 5 capítulos escritos');
    expect(html).toContain('Aún no has ganado ninguna reliquia');
  });
});
