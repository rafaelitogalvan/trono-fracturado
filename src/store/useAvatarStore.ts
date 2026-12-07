import { create } from 'zustand';
import { CHARACTERS } from '../campaign/characters';

export const AVATAR_IDS = ['alistair', 'lyra', 'aldric', 'valeria'] as const;
type AvatarId = (typeof AVATAR_IDS)[number];

const STORAGE_KEY = 'trono-fracturado.commander';

function loadAvatar(): AvatarId {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    return AVATAR_IDS.find((id) => id === saved) ?? 'alistair';
  } catch {
    return 'alistair';
  }
}

export const useAvatarStore = create<{ avatar: AvatarId; selectAvatar: (id: AvatarId) => void }>()((set) => ({
  avatar: loadAvatar(),
  selectAvatar: (avatar) => {
    set({ avatar });
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, avatar);
    } catch {
      // The selection remains active for this session.
    }
  },
}));

export function useCommander() {
  return CHARACTERS[useAvatarStore((state) => state.avatar)];
}
