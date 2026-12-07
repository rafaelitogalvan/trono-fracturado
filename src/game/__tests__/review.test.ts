import { describe, expect, it } from 'vitest';
import { STANDARD_FEN } from '../../core/ChessEngine';
import { cellsFromFen, frameLabel, fullmoveFromFen, reviewFrames } from '../review';

describe('revisión · reconstrucción del tablero', () => {
  it('lee las 32 piezas iniciales del FEN', () => {
    const cells = cellsFromFen(STANDARD_FEN);
    expect(cells).toHaveLength(32);
    expect(cells.find((cell) => cell.square === 'a1')).toEqual({ square: 'a1', type: 'r', color: 'w' });
    expect(cells.find((cell) => cell.square === 'd8')).toEqual({ square: 'd8', type: 'q', color: 'b' });
    expect(cells.find((cell) => cell.square === 'e4')).toBeUndefined();
  });

  it('ignora un FEN incompleto en lugar de romper la vista', () => {
    expect(cellsFromFen('8/8/8/8/8/8/8/8 w - - 0 1')).toEqual([]);
    expect(cellsFromFen('')).toEqual([]);
  });

  it('extrae el número de jugada del FEN', () => {
    expect(fullmoveFromFen(STANDARD_FEN)).toBe(1);
    expect(fullmoveFromFen('4k3/8/8/8/8/8/8/4K3 w - - 0 42')).toBe(42);
    expect(fullmoveFromFen('')).toBe(1);
  });

  it('genera un fotograma por posición, empezando por la inicial', () => {
    const frames = reviewFrames(STANDARD_FEN, ['e4', 'e5', 'Nf3']);
    expect(frames).toHaveLength(4);
    expect(frames[0]).toMatchObject({ index: 0, san: null, color: null, isCapture: false });
    expect(frames[0].fen).toBe(STANDARD_FEN);
    expect(frames[1]).toMatchObject({ index: 1, san: 'e4', color: 'w', fullmove: 1 });
    expect(frames[3]).toMatchObject({ index: 3, san: 'Nf3', color: 'w', fullmove: 2 });
  });

  it('marca las capturas de la crónica', () => {
    const frames = reviewFrames(STANDARD_FEN, ['e4', 'd5', 'exd5']);
    expect(frames).toHaveLength(4);
    expect(frames[2].isCapture).toBe(false);
    expect(frames[3].isCapture).toBe(true);
    expect(frames[3].san).toBe('exd5');
  });

  it('se detiene en la jugada ilegal conservando lo revisado', () => {
    const frames = reviewFrames(STANDARD_FEN, ['e4', 'e5', 'Rey a Marte', 'Nf3']);
    expect(frames).toHaveLength(3);
    expect(frames[2].san).toBe('e5');
  });

  it('devuelve la posición inicial cuando el FEN es inválido', () => {
    const frames = reviewFrames('posicion-invalida', ['e4']);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatchObject({ index: 0, san: null, color: null });
  });

  it('etiqueta cada fotograma en notación algebraica', () => {
    const frames = reviewFrames(STANDARD_FEN, ['e4', 'e5']);
    expect(frameLabel(frames[0])).toBe('Posición inicial');
    expect(frameLabel(frames[1])).toBe('1. e4');
    expect(frameLabel(frames[2])).toBe('1... e5');
  });
});
