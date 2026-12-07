import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { createElement as h } from 'react';
import { CHAPTERS, getChapter } from '../../campaign/chapters';
import { CHARACTERS } from '../../campaign/characters';
import { ATLAS_NODES } from '../../campaign/atlas';
import { useCampaignStore } from '../../store/useCampaignStore';
import { CampaignMap } from '../CampaignMap';
import { PortraitAvatar } from '../PortraitAvatar';
import { StoryCutscene } from '../StoryCutscene';
import { PORTRAIT_SOURCES, hasRealPortrait, portraitSources } from '../portraitSources';

const CHAPTER_ONE = getChapter('frontera') ?? CHAPTERS[0];

describe('historia · retratos de comandantes', () => {
  it('declara una unica fuente jpg por personaje sin sondas 404', () => {
    expect(portraitSources('alistair')).toEqual(['/portraits/alistair.jpg']);
    expect(portraitSources('vespera')[0]).toBe('/portraits/vespera.jpg');
    expect(portraitSources('malakor')).toHaveLength(1);
    expect(hasRealPortrait('alistair')).toBe(true);
    expect(hasRealPortrait('orrin')).toBe(false);
    for (const id of ['lyra', 'aldric', 'valeria'] as const) {
      expect(portraitSources(id)).toEqual([`/portraits/${id}.jpg`]);
    }
  });

  it('monta la imagen real con marco circular', () => {
    const html = renderToString(createElement(PortraitAvatar, { character: CHARACTERS.alistair, size: 120 }));
    expect(html).toContain('src="/portraits/alistair.jpg"');
    expect(html).toContain('alt="Retrato de Lord Alistair"');
    expect(html).toContain('width="120"');
    expect(html).toContain('portrait-avatar-frame');
    expect(html).toContain('portrait-avatar-vignette');
  });

  it('todas las fuentes declaradas existen en public/portraits', () => {
    for (const id of Object.keys(PORTRAIT_SOURCES) as (keyof typeof PORTRAIT_SOURCES)[]) {
      for (const source of portraitSources(id)) {
        const file = new URL(`../../../public${source}`, import.meta.url);
        expect(existsSync(file), `falta el retrato ${source}`).toBe(true);
      }
    }
  });

  it('cae al retrato pictórico cuando no hay archivo', () => {
    const html = renderToString(createElement(PortraitAvatar, { character: CHARACTERS.orrin, size: 90 }));
    expect(html).not.toContain('<img');
    expect(html).toContain('portrait-avatar-fallback');
    expect(html).toContain(`portrait-armor-${CHARACTERS.orrin.id}`);
  });

  it('atenúa y resalta al interlocutor activo', () => {
    const idle = renderToString(
      createElement(PortraitAvatar, { character: CHARACTERS.vespera, dimmed: true }),
    );
    expect(idle).toContain('is-dimmed');
    expect(idle).not.toContain('is-speaking');
    const active = renderToString(createElement(PortraitAvatar, { character: CHARACTERS.vespera, speaking: true }));
    expect(active).toContain('is-speaking');
    expect(active).toContain('is-ash');
  });
});

describe('historia · mapa de campaña', () => {
  it('dibuja el pergamino con los cinco nodos y su sendero', () => {
    useCampaignStore.setState({
      progress: { version: 1, completed: [], cosmetics: [], bestPlies: {}, updatedAt: 0 },
      chapterId: null,
      phase: 'menu',
      report: null,
      selectedCosmetic: null,
    });
    const html = renderToString(createElement(CampaignMap, { onOpen: () => undefined, onBack: () => undefined }));
    expect(html).toContain('campaign-map-art');
    expect(html).toContain('atlas-parchment');
    expect(html).toContain('stroke-dasharray');
    expect((html.match(/class="map-node /g) ?? []).length).toBe(5);
    for (const node of ATLAS_NODES) {
      expect(html).toContain(`left:${node.x}%`);
      expect(html).toContain(`top:${node.y}%`);
    }
    expect(html).toContain('Amanecer en la Frontera');
    expect(html).toContain('Disponible');
    expect(html).toContain('Sellado');
  });

  it('abre la tarjeta de misión del primer capítulo disponible', () => {
    const html = renderToString(createElement(CampaignMap, { onOpen: () => undefined, onBack: () => undefined }));
    expect(html).toContain('mission-card');
    expect(html).toContain('Marcha hacia la batalla');
    expect(html).toContain(CHARACTERS.vespera.name);
    expect(html).toContain('Mate');
    expect(html).toContain('ELO');
    expect(html).toContain('Recompensa');
    expect(html).toContain('src="/portraits/vespera.jpg"');
    expect(html).toContain('Arsenal ceremonial');
  });

  it('arranca la crónica vacía con un solo capítulo disponible', () => {
    const html = renderToString(
      createElement(CampaignMap, { onOpen: () => undefined, onBack: () => undefined }),
    ).replace(/<!-- -->/g, '');
    expect(html).toContain('Crónicas del Trono');
    expect(html).toContain('0/5');
    expect(html).toContain('1 abiertos');
    expect((html.match(/map-node is-available/g) ?? []).length).toBe(1);
    expect((html.match(/map-node is-sealed/g) ?? []).length).toBe(4);
    expect(html).toContain('map-node-army');
    expect(html).toContain('map-node-lock');
    expect(html).not.toContain('map-node-banner');
  });
});

describe('historia · cinemática de diálogo', () => {
  it('presenta el prólogo con retratos, nombre y título del hablante', () => {
    const html = renderToString(
      createElement(StoryCutscene, {
        chapter: CHAPTER_ONE,
        mode: 'prologue',
        report: null,
        onComplete: () => undefined,
        onAbort: () => undefined,
      }),
    ).replace(/<!-- -->/g, '');
    expect(html).toContain('cutscene');
    expect(html).toContain('is-prologue');
    expect(html).toContain('cutscene-backdrop');
    expect(html).toContain(CHAPTER_ONE.title);
    expect(html).toContain('Prólogo');
    expect(html).toContain('cutscene-figure');
    expect(html).toContain('is-speaking');
    expect(html).toContain('is-idle');
    expect(html).toContain('Continuar');
    expect(html).toContain('Saltar cinemática');
    expect(html).toContain('src="/portraits/vespera.jpg"');
    expect(html).toContain(`1 / ${CHAPTER_ONE.prologue.length}`);
    expect(html).toContain(CHARACTERS.alistair.name);
    expect(html).toContain(CHARACTERS.alistair.title);
    expect(html).not.toContain('cutscene-report');
  });

  it('cierra el capítulo con el informe de batalla y la reliquia', () => {
    const chapter = getChapter('trono') ?? CHAPTERS[CHAPTERS.length - 1];
    const html = renderToString(
      createElement(StoryCutscene, {
        chapter,
        mode: 'epilogue',
        report: {
          chapterId: chapter.id,
          cleared: true,
          plies: 42,
          headline: 'La ceniza se rinde',
          detail: 'Malakor cae y el trono vuelve a estar entero.',
          reward: chapter.reward,
          rewardName: 'Corona partida',
          coins: 60,
          campaignComplete: true,
        },
        onComplete: () => undefined,
        onAbort: () => undefined,
      }),
    );
    expect(html).toContain('is-epilogue');
    expect(html).toContain('Epílogo');
    expect(html).toContain('La ceniza se rinde');
    expect(html).toContain('Malakor cae y el trono vuelve a estar entero.');
    expect(html).toContain('Reliquia obtenida');
    expect(html).toContain('Continuar');
    expect(html).toContain('cutscene-progress');
  });

  it('prepara un fondo distinto por región', () => {
    for (const chapter of CHAPTERS) {
      const html = renderToString(
        h(StoryCutscene, {
          chapter,
          mode: 'prologue',
          report: null,
          onComplete: () => undefined,
          onAbort: () => undefined,
        }),
      );
      expect(html).toContain('cutscene-backdrop');
      expect(html).toContain(chapter.title);
    }
  });
});
