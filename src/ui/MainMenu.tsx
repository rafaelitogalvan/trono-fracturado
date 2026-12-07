import { useEffect, useState } from 'react';
import type { ComponentType, JSX } from 'react';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { useEconomyStore } from '../store/useEconomyStore';
import { AvatarSelector } from './AvatarSelector';
import { Crest } from './Crest';


interface MainMenuProps {
  onClassic: () => void;
  onCampaign: () => void;
  onContinue?: () => void;
  onSettings?: () => void;
  onExit?: () => void;
  saveLabel?: string;
}

export function MainMenu({ onClassic, onCampaign, onContinue, onSettings, onExit, saveLabel }: MainMenuProps): JSX.Element {
  const [commanders, setCommanders] = useState(false);
  const [Stage, setStage] = useState<ComponentType | null>(null);
  const coins = useEconomyStore((state) => state.coins);

  useEffect(() => {
    let alive = true;
    void import('./MenuStage').then((module) => {
      if (alive) setStage(() => module.default);
    });
    return () => {
      alive = false;
    };
  }, []);

  const act = (action: () => void): void => {
    playInterfaceSound();
    action();
  };

  const entries: { id: string; label: string; detail?: string; run: () => void }[] = [];
  if (onContinue) {
    entries.push({ id: 'continue', label: 'Continuar', detail: saveLabel ?? 'Partida guardada', run: onContinue });
  }
  entries.push({ id: 'story', label: 'Modo Historia', detail: 'Crónicas del Trono Fracturado', run: onCampaign });
  entries.push({ id: 'classic', label: 'Batalla Campal', detail: 'Partida libre contra la IA', run: onClassic });
  entries.push({ id: 'commanders', label: 'Comandantes', detail: 'Elige tu avatar', run: () => setCommanders(true) });
  if (onSettings) entries.push({ id: 'settings', label: 'Ajustes', detail: 'Audio, gráficos e interfaz', run: onSettings });
  if (onExit && typeof window !== 'undefined' && navigator.userAgent.includes('Electron/')) {
    entries.push({ id: 'exit', label: 'Salir', run: onExit });
  }

  return (
    <main className="menu-shell">
      <div className="menu-stage" aria-hidden="true">
        {Stage ? <Stage /> : <div className="menu-stage-fallback" />}
      </div>
      <div className="menu-scrim" aria-hidden="true" />
      <div className="menu-embers" aria-hidden="true" />

      <section className="menu-panel" aria-label="Menú principal">
        <header className="menu-crest">
          <Crest faction="dawn" size={58} />
          <div>
            <p className="menu-eyebrow">Crónicas del</p>
            <h1 className="menu-title">
              Trono <span>Fracturado</span>
            </h1>
            <p className="menu-subtitle">Ajedrez táctico de fantasía oscura</p>
          </div>
        </header>

        <nav className="menu-options" aria-label="Opciones">
          {entries.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`menu-option ${entry.id === 'continue' ? 'is-primary' : ''}`}
              onClick={() => act(entry.run)}
            >
              <span className="menu-option-label">{entry.label}</span>
              {entry.detail ? <span className="menu-option-detail">{entry.detail}</span> : null}
            </button>
          ))}
        </nav>

        <footer className="menu-footer">
          <span className="menu-coins" aria-label={`${coins} monedas de oro`}>
            <span className="menu-coin-glyph" aria-hidden="true">
              ◉
            </span>
            {coins}
          </span>
          <span className="menu-version">v1.0 · Orden del Alba vs Legión de Ceniza</span>
        </footer>
      </section>

      {commanders ? <AvatarSelector onClose={() => setCommanders(false)} /> : null}
    </main>
  );
}
