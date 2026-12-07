import { describe, expect, it } from 'vitest';
import { BOARD_HALF_EXTENT, SQUARE_STEP } from '../boardLayout';
import { LABEL_EDGE, LABEL_INSET, LABEL_Y, boardLabels } from '../boardLabels';

describe('engine3d · coordenadas diegéticas del tablero', () => {
  it('rotula las 32 etiquetas del perímetro sin duplicados', () => {
    const labels = boardLabels('w');
    expect(labels).toHaveLength(32);
    const keys = new Set(labels.map((label) => label.key));
    expect(keys.size).toBe(32);
    expect(labels.filter((label) => label.key.startsWith('file-'))).toHaveLength(16);
    expect(labels.filter((label) => label.key.startsWith('rank-'))).toHaveLength(16);
  });

  it('coloca las columnas al borde cercano y lejano', () => {
    expect(LABEL_EDGE).toBeCloseTo(BOARD_HALF_EXTENT + LABEL_INSET);
    const labels = boardLabels('w');
    const nearA = labels.find((label) => label.key === 'file-near-a');
    const farA = labels.find((label) => label.key === 'file-far-a');
    expect(nearA?.position).toEqual([-3.5 * SQUARE_STEP, LABEL_Y, LABEL_EDGE]);
    expect(farA?.position).toEqual([-3.5 * SQUARE_STEP, LABEL_Y, -LABEL_EDGE]);
    expect(nearA?.text).toBe('a');
  });

  it('orienta las columnas de izquierda a derecha para las blancas', () => {
    const labels = boardLabels('w');
    const files = labels
      .filter((label) => label.key.startsWith('file-near-'))
      .sort((a, b) => a.position[0] - b.position[0]);
    expect(files.map((label) => label.text)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    expect(files.every((label) => label.rotation[2] === 0)).toBe(true);
  });

  it('invierte columnas y filas para la Legión de Ceniza', () => {
    const labels = boardLabels('b');
    const files = labels
      .filter((label) => label.key.startsWith('file-near-'))
      .sort((a, b) => a.position[0] - b.position[0]);
    expect(files.map((label) => label.text)).toEqual(['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']);
    expect(files.every((label) => label.rotation[2] === Math.PI)).toBe(true);

    const ranks = labels
      .filter((label) => label.key.startsWith('rank-right-'))
      .sort((a, b) => a.position[2] - b.position[2]);
    expect(ranks.map((label) => label.text)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  it('sitúa las filas en los laterales a la altura del tablero', () => {
    const labels = boardLabels('w');
    const right1 = labels.find((label) => label.key === 'rank-right-1');
    const left8 = labels.find((label) => label.key === 'rank-left-8');
    expect(right1?.position).toEqual([LABEL_EDGE, LABEL_Y, 3.5 * SQUARE_STEP]);
    expect(left8?.position).toEqual([-LABEL_EDGE, LABEL_Y, -3.5 * SQUARE_STEP]);
    expect(right1?.rotation).toEqual([-Math.PI / 2, 0, 0]);
  });

  it('mantiene las etiquetas sobre el plano del tablero', () => {
    for (const color of ['w', 'b'] as const) {
      for (const label of boardLabels(color)) {
        expect(label.position[1]).toBe(LABEL_Y);
        expect(Math.abs(label.position[0])).toBeLessThanOrEqual(LABEL_EDGE);
        expect(Math.abs(label.position[2])).toBeLessThanOrEqual(LABEL_EDGE);
        expect(label.position[2]).not.toBe(0);
      }
    }
  });
});
