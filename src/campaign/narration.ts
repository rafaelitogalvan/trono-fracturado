import type { CharacterId } from './characters';

type Narrator = 'alistair' | 'lyra' | 'orrin';
type LineRange = { track: Narrator; start: number; end: number };

const tracks: Record<Narrator, string> = {
  'orrin': 'https://resource2.heygen.ai/text_to_speech/8b04f3da1e5941b78c412e4f528091de/40ded5e9651a43a58b77f72699b95688/id=5a7670536e0d4b038ab76c327276a43a.mp3',
  'alistair': 'https://resource2.heygen.ai/text_to_speech/8b04f3da1e5941b78c412e4f528091de/40ded5e9651a43a58b77f72699b95688/id=a50f083e92c54b81885c1e56f38e8da9.mp3',
  'lyra': 'https://resource2.heygen.ai/text_to_speech/8b04f3da1e5941b78c412e4f528091de/1777080b7f574979875dc144b9fbf0de/id=3bbb9bf5b1254efab80a3d7ee8b1b160.mp3',
};

const recordings: Partial<Record<string, LineRange>> = {
  'puente/prologue/0': { track: 'orrin', start: 0.188, end: 4.164 },
  'catedral/prologue/0': { track: 'orrin', start: 4.316, end: 9.003 },
  'catedral/epilogue/1': { track: 'orrin', start: 9.093, end: 12.34 },
  'trono/epilogue/2': { track: 'orrin', start: 12.335, end: 16.531 },
  'frontera/prologue/0/alistair': { track: 'alistair', start: 0.224, end: 5.609 },
  'frontera/prologue/2/alistair': { track: 'alistair', start: 5.749, end: 10.475 },
  'frontera/epilogue/0/alistair': { track: 'alistair', start: 10.464, end: 15.358 },
  'puente/prologue/1/alistair': { track: 'alistair', start: 15.557, end: 19.43 },
  'puente/epilogue/1/alistair': { track: 'alistair', start: 19.509, end: 22.736 },
  'paso-hierro/prologue/1/alistair': { track: 'alistair', start: 22.87, end: 27.611 },
  'paso-hierro/epilogue/1/alistair': { track: 'alistair', start: 27.72, end: 32.042 },
  'catedral/prologue/2/alistair': { track: 'alistair', start: 32.122, end: 34.885 },
  'trono/prologue/1/alistair': { track: 'alistair', start: 34.99, end: 38.728 },
  'trono/epilogue/1/alistair': { track: 'alistair', start: 38.808, end: 41.3 },
  'frontera/prologue/0/lyra': { track: 'lyra', start: 0.177, end: 6.204 },
  'frontera/prologue/2/lyra': { track: 'lyra', start: 6.31, end: 11.271 },
  'frontera/epilogue/0/lyra': { track: 'lyra', start: 11.288, end: 16.127 },
  'puente/prologue/1/lyra': { track: 'lyra', start: 16.203, end: 20.201 },
  'puente/epilogue/1/lyra': { track: 'lyra', start: 20.336, end: 23.692 },
  'paso-hierro/prologue/1/lyra': { track: 'lyra', start: 23.786, end: 28.807 },
  'paso-hierro/epilogue/1/lyra': { track: 'lyra', start: 28.942, end: 33.133 },
  'catedral/prologue/2/lyra': { track: 'lyra', start: 33.297, end: 36.216 },
  'trono/prologue/1/lyra': { track: 'lyra', start: 36.325, end: 40.116 },
  'trono/epilogue/1/lyra': { track: 'lyra', start: 40.369, end: 43.129 },
};

export interface NarrationClip {
  url: string;
  start: number;
  end: number;
}

export function dialogueRecording(
  chapterId: string,
  mode: 'prologue' | 'epilogue',
  index: number,
  commander: CharacterId,
): NarrationClip | undefined {
  const id = `${chapterId}/${mode}/${index}`;
  const entry = recordings[`${id}/${commander}`] ?? recordings[id];
  if (!entry) return undefined;
  return { url: tracks[entry.track], start: entry.start, end: entry.end };
}
