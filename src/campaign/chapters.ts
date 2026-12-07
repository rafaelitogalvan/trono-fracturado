import type { BotLevel } from '../core/BotAI';
import type { PieceColor, PieceType } from '../core/types';
import type { AmbienceId } from './ambience';
import type { CharacterId } from './characters';

export function commanderText(text: string, commanderName: string): string {
  return text.replaceAll('{commander}', commanderName);
}

export interface DialogueLine {
  speaker: CharacterId;
  text: string;
}

export type ObjectiveKind = 'checkmate' | 'hunt';

export interface ChapterObjective {
  kind: ObjectiveKind;
  label: string;
  description: string;
  fen: string;
  playerColor: PieceColor;
  targetPiece?: PieceType;
}

export interface Chapter {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  ambience: AmbienceId;
  difficulty: BotLevel;
  rival: CharacterId;
  reward: string;
  briefing: string;
  objective: ChapterObjective;
  prologue: DialogueLine[];
  epilogue: DialogueLine[];
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'frontera',
    index: 1,
    title: 'Amanecer en la Frontera',
    subtitle: 'Capítulo I',
    ambience: 'dawn',
    difficulty: 'caballero',
    rival: 'vespera',
    reward: 'filo-dorado',
    briefing:
      'La vanguardia de Ceniza sondea el paso al amanecer. {commander} ordena formar en la línea antigua: nadie cruza, nadie retrocede.',
    objective: {
      kind: 'checkmate',
      label: 'Quebrar la vanguardia',
      description: 'Da jaque mate al comandante enemigo con las reglas de siempre.',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      playerColor: 'w',
    },
    prologue: [
      { speaker: 'alistair', text: 'La niebla se levanta con el sol. Detrás de ella, la Legión afila lo que le queda de hierro.' },
      { speaker: 'vespera', text: '{commander}. El Tribunal no olvida a los que juraron a un rey que ya no respira.' },
      { speaker: 'alistair', text: 'Yo juré al trono, inquisidora. El trono sigue en pie, aunque esté partido.' },
      { speaker: 'seraphine', text: 'Danos la orden y la línea aguanta hasta el mediodía. Después, hasta donde haga falta.' },
    ],
    epilogue: [
      { speaker: 'alistair', text: 'La vanguardia retrocede. No es victoria: es tiempo comprado con sangre.' },
      { speaker: 'vespera', text: 'Has ganado un amanecer, comandante. La ceniza no necesita amaneceres.' },
    ],
  },
  {
    id: 'puente',
    index: 2,
    title: 'El Puente de Obsidiana',
    subtitle: 'Capítulo II',
    ambience: 'obsidian',
    difficulty: 'comandante',
    rival: 'vespera',
    reward: 'manto-de-bruma',
    briefing:
      'El paso se estrecha sobre el Puente de Obsidiana. La Legión llega con un alfil de más y la orden es resistir: cada peón cuenta doble.',
    objective: {
      kind: 'checkmate',
      label: 'Resiste el Asedio',
      description: 'Empiezas con desventaja material: aun así, el rey enemigo debe caer.',
      fen: 'r2q1rk1/pp2bppp/2n1pn2/2pp4/3P4/2P1PN2/PP3PPP/RN1Q1RK1 w - - 0 10',
      playerColor: 'w',
    },
    prologue: [
      { speaker: 'orrin', text: 'Nos falta un alfil. Y aun así me pides que bendiga la formación.' },
      { speaker: 'alistair', text: 'Bendice el puente, hermano. La formación la sostienen quienes quedan.' },
      { speaker: 'vespera', text: 'Os veo desde la otra orilla. Contad vuestras piezas, comandante: os sobra valor y os falta juicio.' },
    ],
    epilogue: [
      { speaker: 'vespera', text: 'Imposible. Con un alfil menos.' },
      { speaker: 'alistair', text: 'Con un alfil menos y un puente que conozco mejor que tú.' },
    ],
  },
  {
    id: 'paso-hierro',
    index: 3,
    title: 'Tormenta en el Paso de Hierro',
    subtitle: 'Capítulo III',
    ambience: 'storm',
    difficulty: 'comandante',
    rival: 'malakor',
    reward: 'yunque-de-ceniza',
    briefing:
      'La lluvia borra el tablero. El Rey Usurrador avanza a su dama por delante de la escolta: cázala y la tormenta será tuya.',
    objective: {
      kind: 'hunt',
      label: 'Caza al Comandante',
      description: 'Captura a la dama enemiga. La partida termina en el instante en que cae.',
      fen: '4k3/8/8/8/4q3/8/4N3/4K2R w - - 0 1',
      playerColor: 'w',
      targetPiece: 'q',
    },
    prologue: [
      { speaker: 'malakor', text: 'Llueve, {commander}. Mi dama se moja y aun así te mira desde el centro del tablero.' },
      { speaker: 'alistair', text: 'Una dama sola en campo abierto es una provocación, majestad. O una trampa.' },
      { speaker: 'seraphine', text: 'Da igual cuál de las dos: si cae, la tormenta pelea por nosotros.' },
    ],
    epilogue: [
      { speaker: 'malakor', text: 'Has cazado a mi dama bajo la lluvia. Disfruta del barro: el trono no se moja.' },
      { speaker: 'alistair', text: 'El trono ya está ardiendo, majestad. Solo falta que alguien lo confiese.' },
    ],
  },
  {
    id: 'catedral',
    index: 4,
    title: 'La Catedral en Ruinas',
    subtitle: 'Capítulo IV',
    ambience: 'ruins',
    difficulty: 'granMaestre',
    rival: 'vespera',
    reward: 'salmo-de-cristal',
    briefing:
      'Quedan dos torres y un peón. La Inquisidora te espera entre columnas caídas, donde cada jugada es una sentencia.',
    objective: {
      kind: 'checkmate',
      label: 'El último salmo',
      description: 'Final de torres: sin damas, sin excusas, sin segunda oportunidad.',
      fen: '8/5pk1/8/6P1/2K5/8/6r1/7R w - - 0 1',
      playerColor: 'w',
    },
    prologue: [
      { speaker: 'orrin', text: 'Esta catedral juzgaba reyes. Ahora solo juzga a quien se atreve a entrar.' },
      { speaker: 'vespera', text: 'Dos torres, un peón y un rey asustado. Es todo lo que te queda de reino.' },
      { speaker: 'alistair', text: 'Es todo lo que necesito para dictar sentencia.' },
    ],
    epilogue: [
      { speaker: 'vespera', text: 'El Tribunal... se equivocó con vos.' },
      { speaker: 'orrin', text: 'No se equivocó, inquisidora. Solo llegó tarde.' },
    ],
  },
  {
    id: 'trono',
    index: 5,
    title: 'El Salón del Trono en Llamas',
    subtitle: 'Capítulo V',
    ambience: 'inferno',
    difficulty: 'granMaestre',
    rival: 'malakor',
    reward: 'corona-fracturada',
    briefing:
      'El trono arde y Malakor lo defiende con lo último que le queda. No hay retirada: la crónica se cierra aquí.',
    objective: {
      kind: 'checkmate',
      label: 'El trono fracturado',
      description: 'Derrota al Rey Usurrador. Es la última batalla de la crónica.',
      fen: 'r1bq1rk1/pp2nppp/2n1p3/2ppP3/3P1P2/2P2N2/PP1N2PP/R1BQ1RK1 w - - 0 8',
      playerColor: 'w',
    },
    prologue: [
      { speaker: 'malakor', text: 'Mira lo que has hecho, {commander}. El salón arde y tú sigues obedeciendo a un muerto.' },
      { speaker: 'alistair', text: 'Obedezco al reino. El rey era solo su primer habitante.' },
      { speaker: 'seraphine', text: 'Las brasas nos llegan a las rodillas. Diga la orden de una vez.' },
      { speaker: 'malakor', text: 'Adelante. Que la última pieza que caiga sea la tuya.' },
    ],
    epilogue: [
      { speaker: 'malakor', text: 'La corona... se rompe con el que la lleva. Ya lo sabías.' },
      { speaker: 'alistair', text: 'Lo sabía. Por eso vine sin corona.' },
      { speaker: 'orrin', text: 'Escribidlo: aquí terminó la crónica del trono fracturado.' },
    ],
  },
];

export const CHAPTER_COUNT = CHAPTERS.length;

export function getChapter(id: string | null | undefined): Chapter | null {
  if (!id) return null;
  return CHAPTERS.find((chapter) => chapter.id === id) ?? null;
}

export function chapterByIdOrFirst(id: string | null | undefined): Chapter {
  return getChapter(id) ?? CHAPTERS[0];
}
