import type { CharacterId } from './characters';

export const VOICE_DIR = '/audio/voices';

export type DialogueMode = 'prologue' | 'epilogue';

export function usesCommanderSlot(text: string): boolean {
  return text.includes('{commander}');
}

export function dialogueVoice(
  chapterId: string,
  mode: DialogueMode,
  index: number,
  commander: CharacterId,
  text: string,
): string {
  const suffix = usesCommanderSlot(text) ? `-${commander}` : '';
  return `${VOICE_DIR}/${chapterId}-${mode}-${index}${suffix}.mp3`;
}

export interface NarrationClip {
  url: string;
}

export function dialogueRecording(
  chapterId: string,
  mode: DialogueMode,
  index: number,
  commander: CharacterId,
  text: string,
): NarrationClip {
  return { url: dialogueVoice(chapterId, mode, index, commander, text) };
}
