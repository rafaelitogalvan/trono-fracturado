import { beforeEach, describe, expect, it } from 'vitest';
import { getChapter } from '../../campaign/chapters';
import { missionFromChapter } from '../../campaign/objectives';
import type { MissionSpec } from '../../campaign/objectives';
import { useGameStore } from '../useGameStore';

const HUNT_FEN = '4k3/8/8/8/4q3/3P4/8/4K3 w - - 0 1';

const HUNT_MISSION: MissionSpec = {
  chapterId: 'paso-hierro',
  kind: 'hunt',
  label: 'Caza al Comandante',
  targetPiece: 'q',
  playerColor: 'w',
};

function drain(): void {
  let guard = 0;
  while (useGameStore.getState().isResolving && guard < 50) {
    useGameStore.getState().completeActiveEvent();
    guard += 1;
  }
}

describe('useGameStore · objetivos de campaña', () => {
  beforeEach(() => {
    useGameStore.getState().newGame({
      fen: HUNT_FEN,
      playerColor: 'w',
      difficulty: 'escudero',
      mode: 'campaign',
      ambience: 'storm',
      mission: HUNT_MISSION,
      timeControl: 'unlimited',
    });
    drain();
  });

  it('propaga ambientación y misión al estado de juego', () => {
    const state = useGameStore.getState();
    expect(state.ambience).toBe('storm');
    expect(state.mission).toEqual(HUNT_MISSION);
    expect(state.missionOutcome?.state).toBe('active');
    expect(state.mode).toBe('campaign');
    expect(state.clock.control).toBe('unlimited');
  });

  it('cierra la partida al capturar la pieza objetivo', () => {
    const outcome = useGameStore.getState().attemptMove('d3', 'e4');
    expect(outcome.status).toBe('applied');
    const state = useGameStore.getState();
    expect(state.status.isGameOver).toBe(true);
    expect(state.status.endReason).toBe('mission');
    expect(state.status.result).toBe('white');
    expect(state.missionOutcome?.state).toBe('cleared');
    expect(useGameStore.getState().selectSquare('e1') ?? null).toBeNull();
    expect(useGameStore.getState().selected).toBeNull();
    drain();
  });

  it('mantiene la partida viva mientras el objetivo siga en pie', () => {
    useGameStore.getState().attemptMove('e1', 'd1');
    const state = useGameStore.getState();
    expect(state.status.isGameOver).toBe(false);
    expect(state.missionOutcome?.state).toBe('active');
    drain();
  });

  it('repite la última batalla con la misma configuración', () => {
    useGameStore.getState().attemptMove('d3', 'e4');
    drain();
    useGameStore.getState().rematch();
    const state = useGameStore.getState();
    expect(state.fen).toBe(HUNT_FEN);
    expect(state.history).toHaveLength(0);
    expect(state.ambience).toBe('storm');
    expect(state.mission?.chapterId).toBe('paso-hierro');
    expect(state.status.isGameOver).toBe(false);
    expect(state.missionOutcome?.state).toBe('active');
  });

  it('carga capítulos reales con su misión derivada', () => {
    const chapter = getChapter('frontera');
    expect(chapter).not.toBeNull();
    if (!chapter) return;
    useGameStore.getState().newGame({
      fen: chapter.objective.fen,
      playerColor: chapter.objective.playerColor,
      difficulty: chapter.difficulty,
      mode: 'campaign',
      ambience: chapter.ambience,
      mission: missionFromChapter(chapter),
      timeControl: 'unlimited',
    });
    const state = useGameStore.getState();
    expect(state.board).toHaveLength(32);
    expect(state.ambience).toBe('dawn');
    expect(state.mission?.kind).toBe('checkmate');
  });
});

describe('useGameStore · reloj de batalla', () => {
  beforeEach(() => {
    useGameStore.getState().newGame({
      playerColor: 'w',
      difficulty: 'escudero',
      timeControl: 'blitz',
      mission: null,
      ambience: 'dawn',
      mode: 'classic',
    });
    drain();
  });

  it('arranca el reloj con el control elegido', () => {
    const clock = useGameStore.getState().clock;
    expect(clock.control).toBe('blitz');
    expect(clock.running).toBe(true);
    expect(clock.whiteMs).toBe(180_000);
  });

  it('consume el tiempo del comandante humano', () => {
    useGameStore.getState().tickClock(2000);
    const clock = useGameStore.getState().clock;
    expect(clock.whiteMs).toBe(178_000);
    expect(clock.blackMs).toBe(180_000);
  });

  it('no consume tiempo durante las cinemáticas ni el turno rival', () => {
    useGameStore.setState({ isThinking: true });
    useGameStore.getState().tickClock(5000);
    expect(useGameStore.getState().clock.whiteMs).toBe(180_000);
    useGameStore.setState({ isThinking: false, turn: 'b' });
    useGameStore.getState().tickClock(5000);
    expect(useGameStore.getState().clock.whiteMs).toBe(180_000);
  });

  it('declara la derrota por tiempo agotado', () => {
    useGameStore.setState({ clock: { control: 'blitz', whiteMs: 400, blackMs: 120_000, running: true } });
    useGameStore.getState().tickClock(900);
    const state = useGameStore.getState();
    expect(state.status.isGameOver).toBe(true);
    expect(state.status.endReason).toBe('timeout');
    expect(state.status.result).toBe('black');
    expect(state.clock.running).toBe(false);
    expect(state.banner).toContain('tiempo');
  });

  it('no reanuda el reloj en modo sin límite', () => {
    useGameStore.getState().newGame({ timeControl: 'unlimited', playerColor: 'w' });
    drain();
    useGameStore.getState().tickClock(10_000);
    expect(useGameStore.getState().clock.whiteMs).toBe(0);
    expect(useGameStore.getState().status.isGameOver).toBe(false);
  });
});
