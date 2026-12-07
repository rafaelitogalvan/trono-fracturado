import { beforeEach, describe, expect, it } from 'vitest';
import { emptyProgress } from '../../campaign/progress';
import { useCampaignStore } from '../useCampaignStore';

function reset(): void {
  useCampaignStore.setState({
    progress: emptyProgress(),
    chapterId: null,
    phase: 'menu',
    report: null,
    selectedCosmetic: null,
  });
}

const CLEARED = {
  state: 'cleared' as const,
  headline: '¡Quebrar la vanguardia cumplida!',
  detail: 'El rey enemigo ha caído con las reglas de siempre.',
  reason: 'checkmate' as const,
};

const FAILED = {
  state: 'failed' as const,
  headline: 'El reino sigue en manos del usurpador',
  detail: 'Tu rey ha caído. La crónica espera otra intentona.',
  reason: 'checkmate' as const,
};

describe('useCampaignStore · campaña y progresión', () => {
  beforeEach(reset);

  it('sólo abre el primer capítulo cuando no hay progreso', () => {
    expect(useCampaignStore.getState().openChapter('puente')).toBe(false);
    expect(useCampaignStore.getState().chapterId).toBeNull();
    expect(useCampaignStore.getState().openChapter('frontera')).toBe(true);
    expect(useCampaignStore.getState().chapterId).toBe('frontera');
    expect(useCampaignStore.getState().phase).toBe('prologue');
  });

  it('rechaza capítulos inexistentes', () => {
    expect(useCampaignStore.getState().openChapter('capitulo-fantasma')).toBe(false);
  });

  it('avanza y retrocede por las fases permitidas', () => {
    useCampaignStore.getState().openChapter('frontera');
    useCampaignStore.getState().advancePhase();
    expect(useCampaignStore.getState().phase).toBe('battle');
    useCampaignStore.getState().advancePhase();
    expect(useCampaignStore.getState().phase).toBe('battle');
    useCampaignStore.setState({ phase: 'epilogue' });
    useCampaignStore.getState().advancePhase();
    expect(useCampaignStore.getState().phase).toBe('menu');
  });

  it('cierra un capítulo, entrega la recompensa y desbloquea el siguiente', () => {
    useCampaignStore.getState().openChapter('frontera');
    useCampaignStore.getState().advancePhase();
    const report = useCampaignStore.getState().finishBattle(CLEARED, 33);
    const state = useCampaignStore.getState();
    expect(report.cleared).toBe(true);
    expect(report.reward).toBe('filo-dorado');
    expect(report.rewardName).toBe('Filo Dorado');
    expect(report.plies).toBe(33);
    expect(state.phase).toBe('epilogue');
    expect(state.progress.completed).toEqual(['frontera']);
    expect(state.progress.cosmetics).toContain('filo-dorado');
    expect(state.progress.bestPlies.frontera).toBe(33);
    expect(state.isUnlocked('puente')).toBe(true);
    expect(state.completedCount()).toBe(1);
    expect(state.campaignComplete()).toBe(false);
  });

  it('no repite la recompensa ya ganada', () => {
    useCampaignStore.getState().openChapter('frontera');
    useCampaignStore.getState().advancePhase();
    useCampaignStore.getState().finishBattle(CLEARED, 20);
    useCampaignStore.getState().retryChapter();
    const second = useCampaignStore.getState().finishBattle(CLEARED, 18);
    expect(second.reward).toBeNull();
    expect(useCampaignStore.getState().progress.bestPlies.frontera).toBe(18);
  });

  it('registra la derrota sin recompensas', () => {
    useCampaignStore.getState().openChapter('frontera');
    useCampaignStore.getState().advancePhase();
    const report = useCampaignStore.getState().finishBattle(FAILED, 12);
    const state = useCampaignStore.getState();
    expect(report.cleared).toBe(false);
    expect(report.reward).toBeNull();
    expect(state.progress.completed).toEqual([]);
    expect(state.progress.cosmetics).toEqual([]);
    expect(state.phase).toBe('epilogue');
  });

  it('permite repetir el capítulo desde el prólogo', () => {
    useCampaignStore.getState().openChapter('frontera');
    useCampaignStore.getState().advancePhase();
    useCampaignStore.getState().finishBattle(FAILED, 8);
    useCampaignStore.getState().retryChapter();
    const state = useCampaignStore.getState();
    expect(state.phase).toBe('prologue');
    expect(state.report).toBeNull();
    expect(state.chapterId).toBe('frontera');
  });

  it('encadena el siguiente capítulo sólo si está desbloqueado', () => {
    useCampaignStore.getState().openChapter('frontera');
    expect(useCampaignStore.getState().nextChapter()).toBeNull();
    useCampaignStore.getState().advancePhase();
    useCampaignStore.getState().finishBattle(CLEARED, 30);
    expect(useCampaignStore.getState().nextChapter()).toBe('puente');
    expect(useCampaignStore.getState().chapterId).toBe('puente');
    expect(useCampaignStore.getState().phase).toBe('prologue');
  });

  it('sólo acepta acabados desbloqueados', () => {
    useCampaignStore.getState().selectCosmetic('filo-dorado');
    expect(useCampaignStore.getState().selectedCosmetic).toBeNull();
    useCampaignStore.setState({
      progress: { ...emptyProgress(), cosmetics: ['filo-dorado'], completed: ['frontera'] },
    });
    useCampaignStore.getState().selectCosmetic('filo-dorado');
    expect(useCampaignStore.getState().selectedCosmetic).toBe('filo-dorado');
    expect(useCampaignStore.getState().rewardPool()).toHaveLength(1);
    useCampaignStore.getState().selectCosmetic(null);
    expect(useCampaignStore.getState().selectedCosmetic).toBeNull();
  });

  it('reinicia la crónica completa', () => {
    useCampaignStore.getState().openChapter('frontera');
    useCampaignStore.getState().advancePhase();
    useCampaignStore.getState().finishBattle(CLEARED, 22);
    useCampaignStore.getState().resetCampaign();
    const state = useCampaignStore.getState();
    expect(state.progress).toEqual(emptyProgress());
    expect(state.chapterId).toBeNull();
    expect(state.phase).toBe('menu');
    expect(state.selectedCosmetic).toBeNull();
  });

  it('detecta la campaña completa al cerrar los cinco capítulos', () => {
    let progress = emptyProgress();
    for (const id of ['frontera', 'puente', 'paso-hierro', 'catedral', 'trono']) {
      useCampaignStore.setState({ progress, chapterId: id, phase: 'battle' });
      useCampaignStore.getState().finishBattle(CLEARED, 24);
      progress = useCampaignStore.getState().progress;
    }
    expect(useCampaignStore.getState().campaignComplete()).toBe(true);
    expect(useCampaignStore.getState().report?.campaignComplete).toBe(true);
  });

  it('abandona la campaña sin perder el progreso', () => {
    useCampaignStore.setState({ progress: { ...emptyProgress(), completed: ['frontera'] } });
    useCampaignStore.getState().openChapter('puente');
    useCampaignStore.getState().leaveCampaign();
    const state = useCampaignStore.getState();
    expect(state.phase).toBe('menu');
    expect(state.chapterId).toBeNull();
    expect(state.progress.completed).toEqual(['frontera']);
  });
});
