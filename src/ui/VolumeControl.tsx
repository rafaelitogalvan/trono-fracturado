import type { JSX } from 'react';
import { soundEngine } from '../audio/SoundEngine';
import { useAudioState } from '../audio/useSoundBridge';

export function VolumeControl(): JSX.Element {
  const audio = useAudioState();

  return (
    <div className="volume-control">
      <button
        type="button"
        className={`icon-button ${audio.muted ? 'is-muted' : ''}`}
        aria-label={audio.muted ? 'Activar sonido' : 'Silenciar'}
        title={audio.muted ? 'Activar sonido' : 'Silenciar'}
        onClick={() => {
          soundEngine.toggleMute();
        }}
      >
        {audio.muted ? '🔇' : '🔊'}
      </button>
      <input
        className="volume-slider"
        type="range"
        min={0}
        max={100}
        value={Math.round(audio.volume * 100)}
        aria-label="Volumen"
        onChange={(event) => {
          soundEngine.setVolume(Number(event.target.value) / 100);
        }}
      />
    </div>
  );
}
