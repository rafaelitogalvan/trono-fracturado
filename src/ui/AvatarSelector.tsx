import { useState } from 'react';
import type { JSX } from 'react';
import { CHARACTERS } from '../campaign/characters';
import type { CharacterId } from '../campaign/characters';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { AVATAR_IDS, useAvatarStore } from '../store/useAvatarStore';
import { OrnamentDivider, OrnamentFrame } from './OrnamentFrame';
import { PortraitAvatar } from './PortraitAvatar';

type AvatarId = (typeof AVATAR_IDS)[number];

const TRIAD: Record<AvatarId, { fuerza: number; tactica: number; defensa: number }> = {
  alistair: { fuerza: 8, tactica: 7, defensa: 9 },
  lyra: { fuerza: 5, tactica: 10, defensa: 6 },
  aldric: { fuerza: 6, tactica: 9, defensa: 7 },
  valeria: { fuerza: 9, tactica: 7, defensa: 8 },
};

const SHORT_NAME: Record<AvatarId, string> = {
  alistair: 'Comandante Alistair',
  lyra: 'Dama Lyra de Valen',
  aldric: 'Maestre Aldric',
  valeria: 'Capitana Valeria',
};

export function AvatarSelector({ onClose }: { onClose: () => void }): JSX.Element {
  const { avatar, selectAvatar } = useAvatarStore();
  const [preview, setPreview] = useState<AvatarId>(avatar);
  const character = CHARACTERS[preview as CharacterId];
  const triad = TRIAD[preview];

  return (
    <div className="modal-backdrop commander-hall" role="dialog" aria-modal="true" aria-labelledby="avatar-heading">
      <div className="commander-stage">
        <OrnamentFrame tone="iron" label="Comandantes" className="commander-frame">
          <h2 id="avatar-heading" className="commander-title">
            Elegir comandante
          </h2>
          <div className="commander-layout">
            <section className="commander-detail" aria-live="polite">
              <div className="commander-portrait-arch">
                <PortraitAvatar character={character} size={208} speaking />
              </div>
              <p className="commander-name">{SHORT_NAME[preview]}</p>
              <p className="commander-role">{character.title}</p>
              <ul className="commander-stats">
                <li>
                  <span>Fuerza</span>
                  <b>{triad.fuerza}</b>
                </li>
                <li>
                  <span>Táctica</span>
                  <b>{triad.tactica}</b>
                </li>
                <li>
                  <span>Defensa</span>
                  <b>{triad.defensa}</b>
                </li>
              </ul>
              <p className="commander-blurb">{character.blurb}</p>
            </section>

            <section className="commander-roster">
              <div className="commander-grid">
                {AVATAR_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`commander-medallion ${preview === id ? 'is-active' : ''} ${
                      avatar === id ? 'is-current' : ''
                    }`}
                    aria-pressed={preview === id}
                    onClick={() => {
                      playInterfaceSound();
                      setPreview(id);
                    }}
                  >
                    <PortraitAvatar character={CHARACTERS[id]} size={82} dimmed={preview !== id} />
                    <span>{SHORT_NAME[id]}</span>
                  </button>
                ))}
              </div>
              <OrnamentDivider />
              <div className="commander-actions">
                <button
                  type="button"
                  className="gold-button"
                  onClick={() => {
                    playInterfaceSound();
                    selectAvatar(preview);
                    onClose();
                  }}
                >
                  Confirmar comandante
                </button>
                <button type="button" className="bar-button" onClick={onClose}>
                  Volver
                </button>
              </div>
            </section>
          </div>
        </OrnamentFrame>
      </div>
    </div>
  );
}
