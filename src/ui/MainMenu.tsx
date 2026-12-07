import type { JSX } from 'react';
import { CHARACTERS } from '../campaign/characters';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { PortraitAvatar } from './PortraitAvatar';

interface MainMenuProps {
  onClassic: () => void;
  onCampaign: () => void;
  onContinue?: () => void;
  onSettings?: () => void;
  onExit?: () => void;
  saveLabel?: string;
}

export function MainMenu({ onClassic, onCampaign, onContinue, onSettings, onExit, saveLabel }: MainMenuProps): JSX.Element {
  const act = (action: () => void): void => {
    playInterfaceSound();
    action();
  };

  return (
    <main className="title-screen">
      <div className="title-screen-art" aria-hidden="true">
        <PortraitAvatar character={CHARACTERS.alistair} size={640} />
      </div>
      <section className="title-screen-content">
        <h1>Trono<br />Fracturado</h1>
        <nav aria-label="Menú principal" className="title-screen-actions">
          {onContinue ? (
            <button type="button" className="title-screen-primary" onClick={() => act(onContinue)}>
              Continuar <small>{saveLabel ?? 'Partida guardada'}</small>
            </button>
          ) : null}
          <button type="button" className={!onContinue ? 'title-screen-primary' : undefined} onClick={() => act(onClassic)}>
            Batalla campal
          </button>
          <button type="button" onClick={() => act(onCampaign)}>Modo historia</button>
          {onSettings ? <button type="button" onClick={() => act(onSettings)}>Ajustes</button> : null}
          {onExit && typeof window !== 'undefined' && navigator.userAgent.includes('Electron/') ? (
            <button type="button" onClick={() => act(onExit)}>Salir</button>
          ) : null}
        </nav>
      </section>
    </main>
  );
}
