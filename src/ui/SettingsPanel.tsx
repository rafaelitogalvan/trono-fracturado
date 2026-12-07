import { useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { CINEMATIC_LABELS, GRAPHICS_LABELS, UI_SCALE_MAX, UI_SCALE_MIN } from '../settings/preferences';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { BattlePanel } from './BattlePanel';
import { GameIcon } from './GameIcon';

interface SettingsPanelProps {
  onClose: () => void;
  onLeaveBattle?: () => void;
}

type Section = 'sound' | 'display' | 'match' | 'log';

function Choice<T extends string>({ label, value, choices, onChange }: {
  label: string; value: T; choices: Record<T, string>; onChange: (value: T) => void;
}): JSX.Element {
  return (
    <div className="option-row">
      <span>{label}</span>
      <div className="option-switch" role="group" aria-label={label}>
        {(Object.keys(choices) as T[]).map((choice) => (
          <button type="button" key={choice} aria-pressed={choice === value}
            className={choice === value ? 'segment is-active' : 'segment'}
            onClick={() => onChange(choice)}>{choices[choice]}</button>
        ))}
      </div>
    </div>
  );
}

function Slider({ id, label, value, min = 0, max = 100, step = 1, onChange }: {
  id: string; label: string; value: number; min?: number; max?: number; step?: number;
  onChange: (value: number) => void;
}): JSX.Element {
  return (
    <label htmlFor={id} className="option-slider">
      <span>{label}</span>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={(event) => onChange(Number(event.target.value))} />
      <output htmlFor={id}>{value}%</output>
    </label>
  );
}

export function SettingsPanel({ onClose, onLeaveBattle }: SettingsPanelProps): JSX.Element {
  const [section, setSection] = useState<Section>('display');
  const [confirming, setConfirming] = useState<'restart' | 'resign' | null>(null);
  const prefs = useSettingsStore();
  const view = useGameStore((state) => state.boardView);
  const setView = useGameStore((state) => state.setBoardView);
  const camera = useGameStore((state) => state.cameraMode);
  const setCamera = useGameStore((state) => state.setCameraMode);
  const emblems = useGameStore((state) => state.showEmblems);
  const toggleEmblems = useGameStore((state) => state.toggleEmblems);

  const runMatchAction = (): void => {
    if (confirming === 'restart') useGameStore.getState().rematch();
    if (confirming === 'resign') useGameStore.getState().resign();
    onClose();
  };

  const pages: { key: Section; label: string; content: ReactNode }[] = [
    { key: 'display', label: 'Pantalla', content: <>
      <Choice label="Tablero" value={view} choices={{ diorama: '3D', board2d: '2D' }} onChange={setView} />
      <Choice label="Cámara" value={camera} choices={{ tactical: 'Táctica', topdown: 'Cenital', orbital: 'Libre' }} onChange={setCamera} />
      <Choice label="Calidad gráfica" value={prefs.graphics} choices={GRAPHICS_LABELS} onChange={prefs.setGraphics} />
      <Choice label="Cinemáticas" value={prefs.cinematic} choices={CINEMATIC_LABELS} onChange={prefs.setCinematic} />
      <div className="option-row"><span>Emblemas de piezas</span>
        <button className="option-toggle" type="button" role="switch" aria-label="Emblemas de piezas"
          aria-checked={emblems} onClick={toggleEmblems}><span /></button>
      </div>
      <Slider id="ui-scale" label="Escala de interfaz" value={Math.round(prefs.uiScale * 100)}
        min={Math.round(UI_SCALE_MIN * 100)} max={Math.round(UI_SCALE_MAX * 100)} step={5}
        onChange={(value) => prefs.setUiScale(value / 100)} />
    </> },
    { key: 'sound', label: 'Sonido', content: <>
      <Slider id="music-volume" label="Música" value={Math.round(prefs.musicVolume * 100)} onChange={(v) => prefs.setMusicVolume(v / 100)} />
      <Slider id="sfx-volume" label="Efectos" value={Math.round(prefs.sfxVolume * 100)} onChange={(v) => prefs.setSfxVolume(v / 100)} />
      <Slider id="narration-volume" label="Narración" value={Math.round(prefs.narrationVolume * 100)}
        onChange={(v) => prefs.setNarrationVolume(v / 100)} />
    </> },
  ];

  if (onLeaveBattle) pages.push(
    { key: 'log', label: 'Crónica', content: <BattlePanel onCollapse={() => setSection('display')} /> },
    { key: 'match', label: 'Partida', content: confirming ? (
      <div className="option-confirm">
        <p>{confirming === 'restart' ? '¿Reiniciar esta partida?' : '¿Rendirse en esta partida?'}</p>
        <button type="button" onClick={() => setConfirming(null)}>Cancelar</button>
        <button type="button" className="is-danger" onClick={runMatchAction}>Confirmar</button>
      </div>
    ) : (
      <div className="option-match-actions">
        <button type="button" onClick={() => setConfirming('restart')}><GameIcon name="repeat" /> Repetir batalla</button>
        <button type="button" onClick={() => setConfirming('resign')}><GameIcon name="flag" /> Rendirse</button>
        <button type="button" onClick={onLeaveBattle}><GameIcon name="exit" /> Guardar y volver al campamento</button>
      </div>
    ) },
  );

  return (
    <div className="modal-backdrop option-backdrop" role="dialog" aria-modal="true" aria-labelledby="options-title">
      <section className="options-sheet">
        <header className="options-header">
          <h2 id="options-title">Ajustes</h2>
          <button className="field-icon" type="button" title="Cerrar" aria-label="Cerrar ajustes" onClick={onClose}>
            <GameIcon name="close" />
          </button>
        </header>
        <nav className="options-nav" aria-label="Categorías de ajustes">
          {pages.map(({ key, label }) => (
            <button type="button" key={key} aria-pressed={section === key} onClick={() => {
              setConfirming(null);
              setSection(key);
            }}>{label}</button>
          ))}
        </nav>
        <div className="options-content">
          {pages.map(({ key, label, content }) => <section key={key} aria-label={label} hidden={section !== key}>{content}</section>)}
        </div>
        <footer className="options-footer">
          <button type="button" onClick={prefs.resetPreferences}>Restaurar valores</button>
        </footer>
      </section>
    </div>
  );
}
