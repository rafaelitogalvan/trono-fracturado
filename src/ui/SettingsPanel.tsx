import type { JSX } from 'react';
import {
  CINEMATIC_LABELS,
  GRAPHICS_LABELS,
  UI_SCALE_MAX,
  UI_SCALE_MIN,
} from '../settings/preferences';
import type { CinematicIntensity, GraphicsPreset } from '../settings/preferences';
import { useSettingsStore } from '../store/useSettingsStore';

interface SettingsPanelProps {
  onClose: () => void;
}

const GRAPHICS_ORDER: GraphicsPreset[] = ['low', 'medium', 'high'];
const CINEMATIC_ORDER: CinematicIntensity[] = ['full', 'brief', 'off'];

export function SettingsPanel({ onClose }: SettingsPanelProps): JSX.Element {
  const musicVolume = useSettingsStore((state) => state.musicVolume);
  const sfxVolume = useSettingsStore((state) => state.sfxVolume);
  const narrationVolume = useSettingsStore((state) => state.narrationVolume);
  const setNarrationVolume = useSettingsStore((state) => state.setNarrationVolume);
  const uiScale = useSettingsStore((state) => state.uiScale);
  const graphics = useSettingsStore((state) => state.graphics);
  const cinematic = useSettingsStore((state) => state.cinematic);
  const setMusicVolume = useSettingsStore((state) => state.setMusicVolume);
  const setSfxVolume = useSettingsStore((state) => state.setSfxVolume);
  const setUiScale = useSettingsStore((state) => state.setUiScale);
  const setGraphics = useSettingsStore((state) => state.setGraphics);
  const setCinematic = useSettingsStore((state) => state.setCinematic);
  const resetPreferences = useSettingsStore((state) => state.resetPreferences);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Ajustes">
      <div className="modal-panel settings-panel">
        <p className="modal-eyebrow">Sala de mandos</p>
        <h2 className="modal-title">Ajustes</h2>

        <section className="settings-block">
          <label className="settings-field" htmlFor="music-volume">
            <span>Música</span>
            <input
              id="music-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(event) => {
                setMusicVolume(Number(event.target.value) / 100);
              }}
            />
            <span className="settings-value">{Math.round(musicVolume * 100)}%</span>
          </label>
          <label className="settings-field" htmlFor="sfx-volume">
            <span>Efectos</span>
            <input
              id="sfx-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(sfxVolume * 100)}
              onChange={(event) => {
                setSfxVolume(Number(event.target.value) / 100);
              }}
            />
            <span className="settings-value">{Math.round(sfxVolume * 100)}%</span>
          </label>
          <label className="settings-field" htmlFor="narration-volume">
            <span>Narración</span>
            <input id="narration-volume" type="range" min={0} max={100}
              value={Math.round(narrationVolume * 100)}
              onChange={(event) => setNarrationVolume(Number(event.target.value) / 100)} />
            <span className="settings-value">{Math.round(narrationVolume * 100)}%</span>
          </label>
        </section>

        <section className="settings-block">
          <p className="settings-label">Escala de interfaz</p>
          <label className="settings-field" htmlFor="ui-scale">
            <input
              id="ui-scale"
              type="range"
              min={Math.round(UI_SCALE_MIN * 100)}
              max={Math.round(UI_SCALE_MAX * 100)}
              step={5}
              value={Math.round(uiScale * 100)}
              onChange={(event) => {
                setUiScale(Number(event.target.value) / 100);
              }}
            />
            <span className="settings-value">{Math.round(uiScale * 100)}%</span>
          </label>
        </section>

        <section className="settings-block">
          <p className="settings-label">Calidad gráfica</p>
          <div className="segmented">
            {GRAPHICS_ORDER.map((preset) => (
              <button
                type="button"
                key={preset}
                className={`segment ${preset === graphics ? 'is-active' : ''}`}
                aria-pressed={preset === graphics}
                onClick={() => {
                  setGraphics(preset);
                }}
              >
                {GRAPHICS_LABELS[preset]}
              </button>
            ))}
          </div>
          <p className="settings-hint">
            Sombras, Bloom, brasas y post-procesado. En móvil arranca en Bajo para cuidar los FPS.
          </p>
        </section>

        <section className="settings-block">
          <p className="settings-label">Intensidad cinemática</p>
          <div className="segmented">
            {CINEMATIC_ORDER.map((intensity) => (
              <button
                type="button"
                key={intensity}
                className={`segment ${intensity === cinematic ? 'is-active' : ''}`}
                aria-pressed={intensity === cinematic}
                onClick={() => {
                  setCinematic(intensity);
                }}
              >
                {CINEMATIC_LABELS[intensity]}
              </button>
            ))}
          </div>
          <p className="settings-hint">
            Completa para capturas decisivas, Breve para intercambios rápidos y Desactivada para jugar sin pausas.
          </p>
        </section>

        <div className="panel-actions">
          <button type="button" className="ghost-button" onClick={resetPreferences}>
            Restaurar
          </button>
          <button type="button" className="ghost-button is-primary" onClick={onClose}>
            Volver al campo
          </button>
        </div>
      </div>
    </div>
  );
}
