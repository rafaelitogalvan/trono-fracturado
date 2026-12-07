import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { AMBIENCES } from '../ambience';
import type { AmbienceId } from '../ambience';
import { CHAPTERS, CHAPTER_COUNT, chapterByIdOrFirst, getChapter } from '../chapters';
import { CHARACTERS } from '../characters';
import { COSMETICS } from '../cosmetics';
import { BOT_PROFILES } from '../../core/BotAI';

describe('campaña · capítulos y escenarios', () => {
  it('declara cinco capítulos numerados en orden', () => {
    expect(CHAPTER_COUNT).toBe(5);
    expect(CHAPTERS.map((chapter) => chapter.index)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(CHAPTERS.map((chapter) => chapter.id)).size).toBe(5);
  });

  it('usa FEN válidos con el turno del jugador', () => {
    for (const chapter of CHAPTERS) {
      const chess = new Chess(chapter.objective.fen);
      expect(chess.turn(), `${chapter.id} turno`).toBe(chapter.objective.playerColor);
      expect(chess.moves().length, `${chapter.id} sin jugadas legales`).toBeGreaterThan(0);
      expect(chess.isGameOver(), `${chapter.id} ya terminado`).toBe(false);
    }
  });

  it('mantiene el material declarado de los desafíos tácticos', () => {
    const besieged = new Chess(getChapter('puente')?.objective.fen ?? '');
    expect(besieged.moves().length).toBeGreaterThan(10);
    const remains = getChapter('catedral');
    expect(remains).not.toBeNull();
    if (!remains) return;
    const chess = new Chess(remains.objective.fen);
    const pieces = chess.board().flat().filter((cell) => cell !== null);
    expect(pieces.map((piece) => piece.type).sort()).toEqual(['k', 'k', 'p', 'p', 'r', 'r']);
  });

  it('expone una dama enemiga cazable en el Paso de Hierro', () => {
    const chapter = getChapter('paso-hierro');
    expect(chapter).not.toBeNull();
    if (!chapter) return;
    expect(chapter.objective.kind).toBe('hunt');
    expect(chapter.objective.targetPiece).toBe('q');
    const chess = new Chess(chapter.objective.fen);
    const queens = chess
      .board()
      .flat()
      .filter((cell) => cell !== null && cell.type === 'q');
    expect(queens).toHaveLength(1);
    expect(queens[0]?.color).toBe('b');
  });

  it('referencia personajes, ambientes, recompensas y perfiles existentes', () => {
    for (const chapter of CHAPTERS) {
      expect(CHARACTERS[chapter.rival]).toBeDefined();
      expect(AMBIENCES[chapter.ambience as AmbienceId]).toBeDefined();
      expect(COSMETICS[chapter.reward]).toBeDefined();
      expect(BOT_PROFILES[chapter.difficulty]).toBeDefined();
      for (const line of [...chapter.prologue, ...chapter.epilogue]) {
        expect(CHARACTERS[line.speaker]).toBeDefined();
        expect(line.text.length).toBeGreaterThan(10);
      }
      expect(chapter.prologue.length).toBeGreaterThanOrEqual(2);
      expect(chapter.epilogue.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('resuelve capítulos por id con respaldo seguro', () => {
    expect(getChapter('trono')?.index).toBe(5);
    expect(getChapter('inexistente')).toBeNull();
    expect(getChapter(null)).toBeNull();
    expect(chapterByIdOrFirst('inexistente').id).toBe('frontera');
    expect(chapterByIdOrFirst(undefined).id).toBe('frontera');
  });
});
