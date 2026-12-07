import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../chapters';
import { AVATAR_IDS } from '../../store/useAvatarStore';
import { dialogueVoice, usesCommanderSlot } from '../narration';

function voiceFile(path: string): URL {
  return new URL(`../../../public${path}`, import.meta.url);
}

describe('campaña · voces pregrabadas en es-ES', () => {
  it('existe un mp3 real para cada línea y cada comandante', () => {
    let checked = 0;
    for (const chapter of CHAPTERS) {
      for (const mode of ['prologue', 'epilogue'] as const) {
        const lines = mode === 'prologue' ? chapter.prologue : chapter.epilogue;
        lines.forEach((line, index) => {
          const commanders = usesCommanderSlot(line.text) ? AVATAR_IDS : [AVATAR_IDS[0]];
          for (const commander of commanders) {
            const path = dialogueVoice(chapter.id, mode, index, commander, line.text);
            const file = voiceFile(path);
            expect(existsSync(file), `falta la voz ${path}`).toBe(true);
            expect(statSync(file).size).toBeGreaterThan(4000);
            checked += 1;
          }
        });
      }
    }
    expect(checked).toBeGreaterThanOrEqual(28);
  });

  it('nombra el clip con el comandante solo cuando la línea lo interpela', () => {
    expect(usesCommanderSlot('{commander}. El Tribunal no olvida.')).toBe(true);
    expect(dialogueVoice('frontera', 'prologue', 1, 'lyra', '{commander}. Hola.')).toBe(
      '/audio/voices/frontera-prologue-1-lyra.mp3',
    );
    expect(dialogueVoice('frontera', 'prologue', 0, 'lyra', 'La niebla se levanta.')).toBe(
      '/audio/voices/frontera-prologue-0.mp3',
    );
  });
});
