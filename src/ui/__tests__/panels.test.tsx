import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import type { GameStatus, MoveRecord } from '../../core/types';
import { useGameStore } from '../../store/useGameStore';
import { dockAction } from '../hudStatus';
import { useSettingsStore } from '../../store/useSettingsStore';
import { BattleDock } from '../BattleDock';
import { BattleLoadingOverlay } from '../BattleLoadingOverlay';
import { LastMovePill } from '../LastMovePill';
import { PauseMenu } from '../PauseMenu';
import { ResultsModal } from '../ResultsModal';
import { ReviewPanel } from '../ReviewPanel';
import { SettingsPanel } from '../SettingsPanel';
import { ThemeSetter } from '../ThemeSetter';

function status(overrides: Partial<GameStatus> = {}): GameStatus {
  return {
    turn: 'b',
    fullmove: 12,
    inCheck: false,
    isCheckmate: true,
    isStalemate: false,
    isDraw: false,
    isInsufficientMaterial: false,
    isThreefoldRepetition: false,
    isFiftyMoveRule: false,
    isGameOver: true,
    result: 'white',
    winner: 'w',
    endReason: 'checkmate',
    materialBalance: 4,
    ...overrides,
  };
}

function record(overrides: Partial<MoveRecord> = {}): MoveRecord {
  return {
    index: 0,
    fullmove: 1,
    san: 'e4',
    lan: 'e2e4',
    from: 'e2',
    to: 'e4',
    piece: 'p',
    pieceName: 'Peón',
    color: 'w',
    kind: 'doublePawnPush',
    isCapture: false,
    isEnPassant: false,
    isCastling: false,
    castlingSide: null,
    isPromotion: false,
    promotionPiece: null,
    isCheck: false,
    isCheckmate: false,
    isStalemate: false,
    isDraw: false,
    capturedPiece: null,
    capturedPieceName: null,
    capturedSquare: null,
    isDoublePawnPush: true,
    fenBefore: 'inicio',
    fenAfter: 'despues',
    materialBalanceBefore: 0,
    materialBalanceAfter: 0,
    drama: {
      total: 0,
      label: 'calm',
      capture: 0,
      check: 0,
      mate: 0,
      promotion: 0,
      castling: 0,
      enPassant: 0,
      materialSwing: 0,
    },
    ...overrides,
  };
}

function resetBattle(): void {
  useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
}

describe('interfaz · rediseño de la pantalla de batalla', () => {
  it('muestra la píldora con la última jugada ejecutada', () => {
    resetBattle();
    const empty = renderToString(createElement(LastMovePill));
    expect(empty).toContain('Última jugada');
    expect(empty).toContain('Sin jugadas');

    expect(empty).toContain('last-move-eyebrow');
    expect(empty).toContain('last-move-san');
  });

  it('expone la barra inferior con cámaras, vista 2D y pausa', () => {
    resetBattle();
    const html = renderToString(
      createElement(BattleDock, {
        view: 'diorama',
        onToggleView: () => undefined,
        onPause: () => undefined,
        onLeave: () => undefined,
      }),
    );
    expect(html).toContain('Táctica 45°');
    expect(html).toContain('Cenital');
    expect(html).toContain('Libre');
    expect(html).toContain('Vista 2D');
    expect(html).toContain('Pausa');
    expect(html).toContain('Emblemas');
    expect(html).toContain('battle-dock');
    expect(html).not.toContain('Saltar cinemática');

    const board2d = renderToString(
      createElement(BattleDock, {
        view: 'board2d',
        onToggleView: () => undefined,
        onPause: () => undefined,
        onLeave: () => undefined,
      }),
    );
    expect(board2d).toContain('Diorama 3D');
    expect(board2d).toContain('disabled');
  });

  it('reserva el salto de cinemática para el combate y la pausa para el resto', () => {
    const idle = dockAction(false);
    expect(idle.label).toBe('Pausa');
    expect(idle.kind).toBe('pause');
    expect(idle.title).toContain('Esc');
    const combat = dockAction(true);
    expect(combat.label).toBe('Saltar cinemática');
    expect(combat.kind).toBe('skip');
    expect(combat.label).not.toBe(idle.label);
  });

  it('monta los ajustes persistentes con volúmenes, escala y presets', () => {
    const html = renderToString(createElement(SettingsPanel, { onClose: () => undefined }));
    expect(html).toContain('Ajustes');
    expect(html).toContain('Música');
    expect(html).toContain('Efectos');
    expect(html).toContain('Escala de interfaz');
    expect(html).toContain('Calidad gráfica');
    expect(html).toContain('Bajo');
    expect(html).toContain('Medio');
    expect(html).toContain('Alto');
    expect(html).toContain('Completa');
    expect(html).toContain('Breve');
    expect(html).toContain('Desactivada');
    expect(html).toContain('id="music-volume"');
    expect(html).toContain('id="sfx-volume"');
    expect(html).toContain('id="ui-scale"');
  });

  it('arranca con los presets de escritorio: gráficos altos y cinemática completa', () => {
    expect(useSettingsStore.getState().graphics).toBe('high');
    expect(useSettingsStore.getState().cinematic).toBe('full');
    const html = renderToString(createElement(SettingsPanel, { onClose: () => undefined }));
    expect(html).toContain('class="segment is-active" aria-pressed="true">Alto');
    expect(html).toContain('class="segment is-active" aria-pressed="true">Completa');
    expect(html).toContain('40<!-- -->%');
    expect(html).toContain('70<!-- -->%');
  });

  it('monta el menú de pausa con reanudar, ajustes y rendición', () => {
    resetBattle();
    const html = renderToString(
      createElement(PauseMenu, {
        onResume: () => undefined,
        onSettings: () => undefined,
        onLeave: () => undefined,
      }),
    );
    expect(html).toContain('Pausa');
    expect(html).toContain('Continuar (Esc)');
    expect(html).toContain('Repetir batalla');
    expect(html).toContain('Rendirse');
    expect(html).toContain('Volver al campamento');
  });

  it('anuncia el resultado con causa, resumen y revisión', () => {
    const html = renderToString(
      createElement(ResultsModal, {
        status: status(),
        playerColor: 'w',
        history: [record({ index: 0 }), record({ index: 1, color: 'b', san: 'd5' })],
        onReview: () => undefined,
        onRematch: () => undefined,
        onLeave: () => undefined,
      }),
    );
    expect(html).toContain('La victoria es tuya');
    expect(html).toContain('Jaque mate');
    expect(html).toContain('Revisar jugadas');
    expect(html).toContain('Capturas');
    expect(html).toContain('Turnos');
  });

  it('reconoce la derrota y las tablas', () => {
    const defeat = renderToString(
      createElement(ResultsModal, {
        status: status({ result: 'black', winner: 'b' }),
        playerColor: 'w',
        history: [],
        onReview: () => undefined,
        onRematch: () => undefined,
        onLeave: () => undefined,
      }),
    );
    expect(defeat).toContain('El trono te ha sido arrebatado');

    const drawn = renderToString(
      createElement(ResultsModal, {
        status: status({ result: 'draw', winner: null, endReason: 'stalemate', isCheckmate: false }),
        playerColor: 'w',
        history: [],
        onReview: () => undefined,
        onRematch: () => undefined,
        onLeave: () => undefined,
      }),
    );
    expect(drawn).toContain('Tablas en el campo de batalla');
    expect(drawn).toContain('Rey ahogado');
    expect(drawn).toContain('sin vencedor');
  });

  it('abre la revisión en las 64 casillas de la posición inicial', () => {
    const html = renderToString(createElement(ReviewPanel, { onClose: () => undefined }));
    const text = html.replace(/<!-- -->/g, '');
    expect(text).toContain('review-board');
    expect((text.match(/class="review-square /g) ?? []).length).toBe(64);
    expect(text).toContain('<h2 class="modal-title">Posición inicial</h2>');
    expect((text.match(/class="review-glyph /g) ?? []).length).toBe(32);
    expect(text).toContain('1 / 1');
    expect(text).toContain('Cerrar revisión');
    expect(text).toContain('Revisión de la crónica');
  });

  it('despliega los ejércitos mientras cargan los modelos', () => {
    const html = renderToString(
      createElement(BattleLoadingOverlay, { progress: 0.5, ready: false, loaded: 3, total: 6 }),
    ).replace(/<!-- -->/g, '');
    expect(html).toContain('Desplegando ejércitos en el campo de batalla…');
    expect(html).toContain('width:50%');
    expect(html).toContain('3 de ');
    expect(html).toContain('battle-loading-bar');
    expect(html).toContain('aria-valuenow="50"');
    expect(renderToString(createElement(BattleLoadingOverlay, { progress: 1, ready: true, loaded: 6, total: 6 }))).toBe('');
  });

  it('no pinta nada fuera del navegador con el tema', () => {
    expect(renderToString(createElement(ThemeSetter))).toBe('');
  });
});
