import type { CSSProperties, JSX } from 'react';
import type { AmbienceId } from '../campaign/ambience';
import { getAmbience } from '../campaign/ambience';

interface ScenarioArtStyle extends CSSProperties {
  '--scene-sky': string;
  '--scene-fog': string;
  '--scene-key': string;
  '--scene-rim': string;
}

export default function ScenarioPreview({ ambience }: { ambience: AmbienceId }): JSX.Element {
  const lighting = getAmbience(ambience);
  const style: ScenarioArtStyle = {
    '--scene-sky': lighting.background,
    '--scene-fog': lighting.fog.color,
    '--scene-key': lighting.key.color,
    '--scene-rim': lighting.rim.color,
  };
  return (
    <div className="scenario-art" style={style} data-ambience={ambience}>
      <div className="scenario-art-sky" aria-hidden="true" />
      <div className="scenario-art-sun" aria-hidden="true" />
      <div className="scenario-art-ridge" aria-hidden="true" />
      <div className="scenario-art-board" aria-hidden="true">
        <div className="scenario-art-tiles" />
      </div>
      <div className="scenario-art-vignette" aria-hidden="true" />
      <p className="scenario-art-label">{lighting.label}</p>
    </div>
  );
}
