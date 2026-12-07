import { describe, expect, it } from 'vitest';
import { ChessEngine } from '../../core/ChessEngine';
import type { GameStatus, MoveRecord } from '../../core/types';
import { getChapter } from '../chapters';
import { evaluateMission, huntTargetLabel, missionFromChapter } from '../objectives';
import type { MissionSpec } from '../objectives';

const HUNT_FEN = '4k3/8/8/8/4q3/3P4/8/4K3 w - - 0 1';

function status(overrides: Partial<GameStatus> = {}): GameStatus {
  return {
    turn: 'w',
    fullmove: 1,
    inCheck: false,
    isCheckmate: false,
    isStalemate: false,
    isDraw: false,
    isInsufficientMaterial: false,
    isThreefoldRepetition: false,
    isFiftyMoveRule: false,
    isGameOver: false,
    result: 'ongoing',
    winner: null,
    endReason: 'ongoing',
    materialBalance: 0,
    ...overrides,
  };
}

const HUNT_MISSION: MissionSpec = {
  chapterId: 'paso-hierro',
  kind: 'hunt',
  label: 'Caza al Comandante',
  targetPiece: 'q',
  playerColor: 'w',
};

describe('campaña · objetivos', () => {
  it('deriva la misión del capítulo', () => {
    const chapter = getChapter('paso-hierro');
    expect(chapter).not.toBeNull();
    if (!chapter) return;
    const mission = missionFromChapter(chapter);
    expect(mission.chapterId).toBe('paso-hierro');
    expect(mission.kind).toBe('hunt');
    expect(mission.targetPiece).toBe('q');
    expect(mission.playerColor).toBe('w');
  });

  it('mantiene la caza activa hasta que cae la dama', () => {
    const engine = new ChessEngine(HUNT_FEN);
    const outcome = evaluateMission(HUNT_MISSION, null, engine.status());
    expect(outcome.state).toBe('active');
    expect(outcome.detail).toContain('la dama enemiga');
  });

  it('declara la caza cumplida al capturar el objetivo', () => {
    const engine = new ChessEngine(HUNT_FEN);
    const record: MoveRecord = engine.move({ from: 'd3', to: 'e4' });
    expect(record.capturedPiece).toBe('q');
    const outcome = evaluateMission(HUNT_MISSION, record, engine.status());
    expect(outcome.state).toBe('cleared');
    expect(outcome.reason).toBe('mission');
    expect(outcome.detail).toContain('e4');
  });

  it('no acredita la caza si la dama cae del bando equivocado', () => {
    const engine = new ChessEngine(HUNT_FEN);
    const record: MoveRecord = engine.move({ from: 'd3', to: 'e4' });
    const outcome = evaluateMission({ ...HUNT_MISSION, playerColor: 'b' }, record, status());
    expect(outcome.state).toBe('active');
  });

  it('resuelve el jaque mate a favor y en contra', () => {
    const chapter = getChapter('frontera');
    expect(chapter).not.toBeNull();
    if (!chapter) return;
    const mission = missionFromChapter(chapter);
    const won = evaluateMission(mission, null, status({ isGameOver: true, isCheckmate: true, result: 'white', winner: 'w', endReason: 'checkmate' }));
    expect(won.state).toBe('cleared');
    expect(won.reason).toBe('checkmate');
    const lost = evaluateMission(mission, null, status({ isGameOver: true, isCheckmate: true, result: 'black', winner: 'b', endReason: 'checkmate' }));
    expect(lost.state).toBe('failed');
    const drawn = evaluateMission(mission, null, status({ isGameOver: true, isStalemate: true, result: 'draw', endReason: 'stalemate' }));
    expect(drawn.state).toBe('failed');
  });

  it('describe el objetivo de caza por tipo de pieza', () => {
    expect(huntTargetLabel('q')).toBe('la dama enemiga');
    expect(huntTargetLabel('r')).toBe('la torre enemiga');
    expect(huntTargetLabel(null)).toBe('el objetivo designado');
  });

  it('trata las partidas sin misión como batalla campal', () => {
    const ongoing = evaluateMission(null, null, status());
    expect(ongoing.state).toBe('active');
    expect(ongoing.headline).toBe('Batalla campal');
    const finished = evaluateMission(null, null, status({ isGameOver: true, result: 'draw', endReason: 'fiftyMoveRule' }));
    expect(finished.state).toBe('cleared');
    expect(finished.reason).toBe('draw');
  });
});
