import { CHARACTERS } from '../campaign/characters';
import { AVATAR_IDS, useAvatarStore } from '../store/useAvatarStore';
import { PortraitAvatar } from './PortraitAvatar';

export function AvatarSelector({ onClose }: { onClose: () => void }) {
  const { avatar, selectAvatar } = useAvatarStore();

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="avatar-heading">
      <div className="modal-panel avatar-selector">
        <h2 id="avatar-heading" className="modal-title">Elige comandante</h2>
        <div className="avatar-options">
          {AVATAR_IDS.map((id) => {
            const character = CHARACTERS[id];
            return (
              <button key={id} type="button" className={`ghost-button avatar-option ${id === avatar ? 'is-primary' : ''}`}
                aria-pressed={id === avatar} onClick={() => selectAvatar(id)}>
                <PortraitAvatar character={character} size={74} />
                <strong>{id === 'alistair' ? 'Comandante Alistair' : character.name}</strong>
                <span>{id === 'alistair' ? 'El Bastión de Plata' : character.title}</span>
                <small>{character.blurb}</small>
              </button>
            );
          })}
        </div>
        <button className="ghost-button is-primary" type="button" onClick={onClose}>Volver al mapa</button>
      </div>
    </div>
  );
}
